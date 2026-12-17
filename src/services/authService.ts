/**
 * Server-Side Authentication & Authorization Service
 * 
 * Enforces:
 * 1. Cryptographic token verification (Firebase Auth ID Token with revocation check).
 * 2. Multi-layer RBAC (Custom claims + Firestore server record verification).
 * 3. Prevention of privilege escalation (Only verified Admins can provision roles).
 * 4. Prevention of cross-team access (Team Managers restricted strictly to assigned teamId).
 * 5. Scope-restricted judging authorization (Judges restricted to assigned competitionId).
 * 6. Secure initial Admin bootstrap procedure (Single-use bootstrap lock).
 */

import * as fs from 'fs';
import { randomUUID } from 'crypto';
import { getAdminAuth, getAdminDb } from '@/lib/firebase/admin';
import {
  getFestivalDocPath,
  resolveFestivalScope,
  type FestivalScopeTarget,
} from '@/lib/firebase/festivalScope';
import { FirestoreUser, UserRole, FirestoreJudgeAssignment } from '@/types/firestore';
import { verifyJudgeAssignment } from '@/domain/judgeAuth';

export interface VerifiedUserContext {
  uid: string;
  email: string;
  role: UserRole;
  isChiefAdmin?: boolean;
  festivalId?: string;
  festivalSlug?: string;
  teamId?: string;
  assignmentId?: string;
}

export class AuthService {
  /**
   * Cryptographically verifies a client Firebase ID Token and checks role in Firestore.
   * Double-checks custom claims against authoritative Firestore users collection.
   */
  static async verifySession(idToken: string): Promise<VerifiedUserContext> {
    if (!idToken || typeof idToken !== 'string') {
      throw new Error('Unauthorized: Missing or invalid authentication token.');
    }

    const auth = getAdminAuth();
    const db = getAdminDb();

    if (!auth) {
      throw new Error('Authentication Service Unavailable: Firebase Admin Auth not initialized.');
    }

    // Fail closed if the authoritative Firestore database is unavailable
    if (!db) {
      throw new Error('Database Unavailable: Authoritative Firestore database connection is required to verify session.');
    }

    // 1. Verify token signature and check for revocation
    let decoded;
    try {
      decoded = await auth.verifyIdToken(idToken, true);
    } catch (tokenErr: unknown) {
      const code = typeof tokenErr === 'object' && tokenErr !== null && 'code' in tokenErr ? String((tokenErr as { code: unknown }).code) : '';
      const message = tokenErr instanceof Error ? tokenErr.message : String(tokenErr);
      if (
        code === 'auth/id-token-revoked' ||
        code === 'auth/id-token-expired' ||
        code === 'auth/user-token-expired'
      ) {
        throw new Error(`Unauthorized: Authentication token has expired or been revoked (${code}).`);
      }
      throw new Error(`Unauthorized: Invalid or malformed authentication token (${code || message}).`);
    }

    const tokenRole = (decoded.role as UserRole) || 'PUBLIC';
    const tokenTeamId = (decoded.teamId as string) || undefined;
    const tokenAssignmentId = (decoded.assignmentId as string) || undefined;
    const tokenFestivalId = (decoded.festivalId as string) || undefined;

    // 2. Cross-verify with authoritative Firestore user document
    const userDoc = await db.collection('users').doc(decoded.uid).get();
    if (!userDoc.exists) {
      throw new Error(`Unauthorized: User "${decoded.uid}" does not have an authoritative record in Firestore.`);
    }
    const userData = userDoc.data() as FirestoreUser;

    // 3. Account status & disabled enforcement
    if (userData.disabled === true || userData.status === 'DISABLED') {
      throw new Error(`Unauthorized: User account "${decoded.uid}" has been disabled by fest administration.`);
    }

    if (userData.status === 'PENDING') {
      throw new Error(`Unauthorized: User account "${decoded.uid}" is pending activation.`);
    }

    // 4. Exact role agreement enforcement: Token claims and Firestore record must agree
    if (userData.role !== tokenRole) {
      throw new Error(
        `Security Violation: Token role "${tokenRole}" does not match authoritative record "${userData.role}". Exact agreement required.`
      );
    }

    // Enforce festivalId claim agreement whenever the authoritative record is festival-scoped
    if (userData.festivalId && tokenFestivalId !== userData.festivalId) {
      throw new Error(
        `Security Violation: Token festival scope "${tokenFestivalId || 'NONE'}" does not match authoritative record "${userData.festivalId}".`
      );
    }

    // 5. Privileged operations: SUPER_ADMIN
    if (tokenRole === 'SUPER_ADMIN' || userData.role === 'SUPER_ADMIN') {
      if (tokenRole !== 'SUPER_ADMIN' || userData.role !== 'SUPER_ADMIN') {
        throw new Error(
          `Security Violation: Role mismatch for Super Admin authorization (token: "${tokenRole}", firestore: "${userData.role}").`
        );
      }
      if (userData.status !== 'ACTIVE' || userData.disabled) {
        throw new Error(`Unauthorized: Super Administrator account "${decoded.uid}" is not active or disabled.`);
      }
    }

    // 5b. Privileged operations: ADMIN
    if (tokenRole === 'ADMIN' || userData.role === 'ADMIN') {
      if (tokenRole !== 'ADMIN' || userData.role !== 'ADMIN') {
        throw new Error(
          `Security Violation: Role mismatch for Admin authorization (token: "${tokenRole}", firestore: "${userData.role}"). Exact agreement required.`
        );
      }
      if (userData.status !== 'ACTIVE' || userData.disabled) {
        throw new Error(`Unauthorized: Administrator account "${decoded.uid}" is not active or disabled.`);
      }
    }

    // 6. Privileged operations: TEAM_MANAGER
    if (tokenRole === 'TEAM_MANAGER' || userData.role === 'TEAM_MANAGER') {
      if (tokenRole !== 'TEAM_MANAGER' || userData.role !== 'TEAM_MANAGER') {
        throw new Error(
          `Security Violation: Role mismatch for Team Manager authorization (token: "${tokenRole}", firestore: "${userData.role}"). Exact agreement required.`
        );
      }
      if (userData.status !== 'ACTIVE' || userData.disabled) {
        throw new Error(`Unauthorized: Team Manager account "${decoded.uid}" is not active or disabled.`);
      }
      if (!userData.teamId) {
        throw new Error(
          `Security Violation: Team Manager account "${decoded.uid}" is missing mandatory team assignment.`
        );
      }
      if (!tokenTeamId || tokenTeamId !== userData.teamId) {
        throw new Error(
          `Security Violation: Team Manager account "${decoded.uid}" requires identical team assignment in token ("${tokenTeamId || 'NONE'}") and authoritative record ("${userData.teamId || 'NONE'}").`
        );
      }
    }

    // 7. Privileged operations: GREEN_ROOM_STAFF
    if (tokenRole === 'GREEN_ROOM_STAFF' || userData.role === 'GREEN_ROOM_STAFF') {
      if (tokenRole !== 'GREEN_ROOM_STAFF' || userData.role !== 'GREEN_ROOM_STAFF') {
        throw new Error(
          `Security Violation: Role mismatch for Green Room Staff authorization (token: "${tokenRole}", firestore: "${userData.role}"). Exact agreement required.`
        );
      }
      if (userData.status !== 'ACTIVE' || userData.disabled) {
        throw new Error(`Unauthorized: Green Room Staff account "${decoded.uid}" is not active or disabled.`);
      }
    }

    return {
      uid: decoded.uid,
      email: decoded.email || userData.email || '',
      role: userData.role,
      isChiefAdmin: userData.isChiefAdmin === true || userData.role === 'SUPER_ADMIN',
      festivalId: userData.festivalId,
      festivalSlug: userData.festivalSlug,
      teamId: userData.teamId,
      assignmentId: userData.assignmentId || tokenAssignmentId
    };
  }

  /**
   * Asserts caller is platform Super Admin.
   * Festival Admins (role === 'ADMIN') are strictly rejected.
   */
  static async assertSuperAdmin(idToken: string): Promise<VerifiedUserContext> {
    const user = await this.verifySession(idToken);
    if (user.role !== 'SUPER_ADMIN') {
      throw new Error(`Unauthorized: Operation requires SUPER_ADMIN privileges. Current role: ${user.role}`);
    }
    return user;
  }

  /**
   * One-time guarded Super Admin bootstrap.
   * Can ONLY succeed when zero SUPER_ADMIN users exist and settings/superAdminLock is not COMMITTED.
   */
  static async bootstrapSuperAdmin(params: {
    email: string;
    password: string;
    displayName: string;
    bootstrapSecret?: string;
  }): Promise<{ uid: string; email: string }> {
    const auth = getAdminAuth();
    const db = getAdminDb();
    if (!auth || !db) {
      throw new Error('Service Unavailable: Firebase Admin SDK not initialized.');
    }

    const isProduction = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
    const isEmulator = !isProduction && Boolean(
      process.env.FIRESTORE_EMULATOR_HOST ||
      process.env.FIREBASE_AUTH_EMULATOR_HOST ||
      process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true'
    );

    const configuredSecret = process.env.SUPER_ADMIN_BOOTSTRAP_SECRET?.trim();
    if (isProduction || !isEmulator) {
      if (!configuredSecret || configuredSecret.length < 24) {
        throw new Error('Configuration Error: SUPER_ADMIN_BOOTSTRAP_SECRET (min 24 chars) is required outside local emulator mode.');
      }
      if (params.bootstrapSecret !== configuredSecret) {
        throw new Error('Unauthorized: Invalid Super Admin bootstrap secret.');
      }
    } else if (configuredSecret && params.bootstrapSecret !== configuredSecret) {
      throw new Error('Unauthorized: Invalid Super Admin bootstrap secret.');
    }

    const email = params.email.trim().toLowerCase();
    const displayName = params.displayName.trim() || 'Platform Super Admin';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Validation Error: Enter a valid Super Admin email address.');
    }
    if (!params.password || params.password.length < 8) {
      throw new Error('Validation Error: Super Admin password must be at least 8 characters.');
    }

    const existingSuperAdmins = await db.collection('users').where('role', '==', 'SUPER_ADMIN').limit(1).get();
    if (!existingSuperAdmins.empty) {
      throw new Error('Security Lock: Super Administrator already provisioned. Setup is locked.');
    }

    const existingAuth = await auth.getUserByEmail(email).catch(() => null);
    if (existingAuth) {
      throw new Error(`Conflict Error: An account with email "${email}" already exists. Use a dedicated Super Admin email.`);
    }

    const lockRef = db.collection('settings').doc('superAdminLock');
    const lockToken = randomUUID();
    let lockAcquired = false;
    let uid = '';

    try {
      await db.runTransaction(async (tx) => {
        const lockDoc = await tx.get(lockRef);
        if (lockDoc.exists && lockDoc.data()?.isLocked && lockDoc.data()?.status === 'COMMITTED') {
          throw new Error('Security Lock: Super Administrator already provisioned. Setup is locked.');
        }
        if (lockDoc.exists && lockDoc.data()?.status === 'PENDING') {
          const lockedAt = new Date(lockDoc.data()?.lockedAt || 0).getTime();
          if (Date.now() - lockedAt < 60000) {
            throw new Error('Security Lock: Another Super Admin setup is currently in progress.');
          }
        }
        tx.set(lockRef, {
          isLocked: true,
          lockToken,
          status: 'PENDING',
          lockedAt: new Date().toISOString(),
          initiatedBy: email,
        });
      });
      lockAcquired = true;

      const userRecord = await auth.createUser({
        email,
        password: params.password,
        displayName,
      });
      uid = userRecord.uid;

      await auth.setCustomUserClaims(uid, { role: 'SUPER_ADMIN' });

      const now = new Date().toISOString();
      const userDoc: FirestoreUser = {
        id: uid,
        email,
        displayName,
        role: 'SUPER_ADMIN',
        isChiefAdmin: true,
        status: 'ACTIVE',
        disabled: false,
        createdAt: now,
        updatedAt: now,
      };
      await db.collection('users').doc(uid).set(userDoc);

      await db.runTransaction(async (tx) => {
        const currentLock = await tx.get(lockRef);
        if (currentLock.exists && currentLock.data()?.lockToken === lockToken) {
          tx.update(lockRef, {
            status: 'COMMITTED',
            superAdminUid: uid,
            committedAt: new Date().toISOString(),
          });
        }
      });

      return { uid, email };
    } catch (err) {
      if (lockAcquired) {
        if (uid) {
          await auth.deleteUser(uid).catch(() => {});
        }
        await db.runTransaction(async (tx) => {
          const currentLock = await tx.get(lockRef);
          if (currentLock.exists && currentLock.data()?.lockToken === lockToken && currentLock.data()?.status === 'PENDING') {
            tx.delete(lockRef);
          }
        }).catch(() => {});
      }
      throw err;
    }
  }

  /**
   * Asserts caller is Super Admin or an ADMIN assigned to the target festivalId.
   */
  static async assertFestivalAdmin(idToken: string, targetFestivalId: string): Promise<VerifiedUserContext> {
    const user = await this.verifySession(idToken);
    if (user.role === 'SUPER_ADMIN') return user;
    if (user.role === 'ADMIN') {
      if (!user.festivalId || user.festivalId === targetFestivalId) {
        return user;
      }
      throw new Error(
        `Unauthorized: Cross-festival access denied. Assigned to "${user.festivalId}", requested "${targetFestivalId}".`
      );
    }
    throw new Error(`Unauthorized: Operation requires Festival Admin privileges. Current role: ${user.role}`);
  }

  /**
   * Asserts caller possesses verified ADMIN role (or SUPER_ADMIN). Throws Unauthorized if not.
   */
  static async assertAdmin(idToken: string): Promise<VerifiedUserContext> {
    const user = await this.verifySession(idToken);
    if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
      throw new Error(`Unauthorized: Operation requires ADMIN role. Current role: ${user.role}`);
    }
    return user;
  }

  /**
   * Asserts caller possesses verified ADMIN, SUPER_ADMIN, or GREEN_ROOM_STAFF role.
   */
  static async assertAdminOrGreenRoom(idToken: string): Promise<VerifiedUserContext> {
    const user = await this.verifySession(idToken);
    if (user.role !== 'ADMIN' && user.role !== 'GREEN_ROOM_STAFF' && user.role !== 'SUPER_ADMIN') {
      throw new Error(`Unauthorized: Operation requires ADMIN, SUPER_ADMIN, or GREEN_ROOM_STAFF role. Current role: ${user.role}`);
    }
    return user;
  }

  /**
   * Asserts caller possesses verified GREEN_ROOM_STAFF role.
   */
  static async assertGreenRoomStaff(idToken: string): Promise<VerifiedUserContext> {
    const user = await this.verifySession(idToken);
    if (user.role !== 'GREEN_ROOM_STAFF') {
      throw new Error(`Unauthorized: Operation requires GREEN_ROOM_STAFF role. Current role: ${user.role}`);
    }
    return user;
  }

  /**
   * Asserts caller is ADMIN, SUPER_ADMIN, or a TEAM_MANAGER assigned to targetTeamId.
   * Prevents cross-team tampering.
   */
  static async assertTeamManager(
    idToken: string,
    targetTeamId: string,
    scope?: FestivalScopeTarget
  ): Promise<VerifiedUserContext> {
    const user = await this.verifySession(idToken);

    if (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') {
      return user; // Admins and Super Admins have supervisory access to all teams in scope
    }

    if (user.role === 'TEAM_MANAGER') {
      if (!user.teamId || user.teamId !== targetTeamId) {
        throw new Error(
          `Unauthorized: Cross-team access denied. You are assigned to team "${user.teamId || 'NONE'}", but requested access to team "${targetTeamId}".`
        );
      }
      const db = getAdminDb();
      if (db) {
        const effectiveScope = scope ?? (user.festivalId
          ? resolveFestivalScope({ id: user.festivalId, slug: user.festivalSlug, isLegacyRoot: false })
          : resolveFestivalScope(null));
        const teamDoc = await db.doc(getFestivalDocPath(effectiveScope, 'teams', targetTeamId)).get();
        if (teamDoc.exists && teamDoc.data()?.status === 'DISABLED') {
          throw new Error('Unauthorized: Team contingent is currently disabled by fest administration.');
        }
      }
      return user;
    }

    throw new Error(`Unauthorized: Insufficient permissions for team management. Role: ${user.role}`);
  }

  /**
   * Asserts Judge assignment is valid, active, and assigned to the specified competition.
   * Prevents evaluating unassigned competitions.
   */
  static async assertJudgeAssignment(params: {
    assignmentId: string;
    targetCompetitionId: string;
    secret?: string;
    scope?: FestivalScopeTarget;
  }): Promise<{ valid: boolean; assignmentId: string; competitionId: string }> {
    const db = getAdminDb();
    if (!db) {
      throw new Error('Database Unavailable: Cannot verify judge assignment.');
    }

    const effectiveScope = params.scope ?? resolveFestivalScope(null);
    const docSnap = await db.doc(getFestivalDocPath(effectiveScope, 'judgeAssignments', params.assignmentId)).get();
    if (!docSnap.exists) {
      throw new Error('Unauthorized: Judge assignment not found.');
    }

    const assignment: FirestoreJudgeAssignment = {
      ...(docSnap.data() as FirestoreJudgeAssignment),
      id: docSnap.id
    };

    // Check revocation and expiration
    if (assignment.revoked || assignment.status === 'REVOKED') {
      throw new Error('Unauthorized: This judge assignment has been revoked by fest administration.');
    }

    if (assignment.expiresAt && new Date(assignment.expiresAt) < new Date()) {
      throw new Error('Unauthorized: This judge assignment link has expired.');
    }

    // Strict scope enforcement: Judge cannot access or score competitions outside their assignment
    if (assignment.competitionId !== params.targetCompetitionId) {
      throw new Error(
        `Unauthorized: Scope violation. This jury credential is valid for competition "${assignment.competitionId}", not "${params.targetCompetitionId}".`
      );
    }

    // Verify secret if provided
    if (params.secret) {
      const verifyResult = await verifyJudgeAssignment(assignment, params.secret);
      if (!verifyResult.valid) {
        throw new Error(`Unauthorized: Invalid judge authentication secret. Reason: ${verifyResult.reason}`);
      }
    }

    return {
      valid: true,
      assignmentId: assignment.id,
      competitionId: assignment.competitionId
    };
  }

  /**
   * Issues a Firebase-signed custom token for an authenticated Judge after validating their PIN/secret.
   * Enables the client-side Judge portal to sign in with Firebase Auth and securely interact
   * with Firestore markEntries according to Firestore Security Rules.
   */
  static async createJudgeSessionToken(params: {
    assignmentId: string;
    secret: string;
    targetCompetitionId: string;
    scope?: FestivalScopeTarget;
  }): Promise<{ customToken: string; assignmentId: string; competitionId: string }> {
    // 1. Assert judge assignment is valid, unexpired, unrevoked, matching scope, and secret matches scrypt KDF
    await this.assertJudgeAssignment({
      assignmentId: params.assignmentId,
      targetCompetitionId: params.targetCompetitionId,
      secret: params.secret,
      scope: params.scope
    });

    const auth = getAdminAuth();
    if (!auth) {
      throw new Error('Service Unavailable: Firebase Admin Auth not initialized.');
    }

    // 2. Issue a Firebase-signed custom token with JUDGE role and bound assignmentId
    const judgeUid = `judge-${params.assignmentId}`;
    const customToken = await auth.createCustomToken(judgeUid, {
      role: 'JUDGE',
      assignmentId: params.assignmentId,
      competitionId: params.targetCompetitionId
    });

    return {
      customToken,
      assignmentId: params.assignmentId,
      competitionId: params.targetCompetitionId
    };
  }

  /**
   * Secure Admin Bootstrap Procedure
   * Can ONLY be run when zero administrators exist in the database.
   * Protected by atomic Firestore transaction to prevent race conditions during concurrent bootstrap attempts.
   * Features lock ownership verification, partial Auth-account rollback, and permanent lock commitment.
   */
  static async bootstrapInitialAdmin(params: {
    email: string;
    password: string;
    displayName: string;
    bootstrapSecret: string;
  }): Promise<{ uid: string; email: string }> {
    const auth = getAdminAuth();
    const db = getAdminDb();

    if (!auth || !db) {
      throw new Error('Service Unavailable: Firebase Admin SDK not initialized.');
    }

    let expectedSecret = process.env.ADMIN_BOOTSTRAP_SECRET;
    if (!expectedSecret || expectedSecret.trim() === '') {
      // Secure local credentials location outside repository and cloud sync
      const secureSecretPath = 'C:/Users/Admin/.credentials/admin_bootstrap_secret.key';
      if (fs.existsSync(secureSecretPath)) {
        expectedSecret = fs.readFileSync(secureSecretPath, 'utf8').trim();
      }
    }

    if (!expectedSecret || expectedSecret.trim() === '') {
      throw new Error(
        'Security Error: ADMIN_BOOTSTRAP_SECRET is not configured and secure key file was not found in C:/Users/Admin/.credentials/admin_bootstrap_secret.key.'
      );
    }
    if (params.bootstrapSecret !== expectedSecret) {
      throw new Error('Unauthorized: Invalid bootstrap secret key.');
    }

    // 1. Check if any admin already exists in the users collection
    const existingAdmins = await db.collection('users').where('role', '==', 'ADMIN').limit(1).get();
    if (!existingAdmins.empty) {
      throw new Error('Security Lock: Initial administrator already provisioned. Bootstrap is locked.');
    }

    // 2. Atomic transaction ensures mutual exclusion against concurrent bootstrap executions
    const lockRef = db.collection('settings').doc('bootstrapLock');
    const lockToken = randomUUID();
    let lockAcquired = false;
    let authUserCreated = false;
    let uid = '';

    try {
      await db.runTransaction(async (transaction) => {
        const lockDoc = await transaction.get(lockRef);
        if (lockDoc.exists && lockDoc.data()?.isLocked && lockDoc.data()?.status === 'COMMITTED') {
          throw new Error('Security Lock: Initial administrator already provisioned. Bootstrap is locked.');
        }

        // If another process has a PENDING lock acquired recently, prevent concurrent race
        if (lockDoc.exists && lockDoc.data()?.status === 'PENDING') {
          const lockedAt = new Date(lockDoc.data()?.lockedAt || 0).getTime();
          const elapsed = Date.now() - lockedAt;
          if (elapsed < 60000) {
            throw new Error('Security Lock: Another administrative bootstrap process is currently in progress.');
          }
        }

        transaction.set(lockRef, {
          isLocked: true,
          lockToken,
          status: 'PENDING',
          lockedAt: new Date().toISOString(),
          initiatedBy: params.email
        });
      });
      lockAcquired = true;

      try {
        const userRecord = await auth.createUser({
          email: params.email,
          password: params.password,
          displayName: params.displayName
        });
        uid = userRecord.uid;
        authUserCreated = true;
      } catch (err: unknown) {
        const errCode = typeof err === 'object' && err !== null && 'code' in err ? (err as { code: unknown }).code : '';
        if (errCode === 'auth/email-already-exists') {
          const existing = await auth.getUserByEmail(params.email);
          uid = existing.uid;
        } else {
          throw err;
        }
      }

      // Set custom role claim
      await auth.setCustomUserClaims(uid, { role: 'ADMIN' });

      // Store in users collection
      const now = new Date().toISOString();
      const userDoc: FirestoreUser = {
        id: uid,
        email: params.email,
        displayName: params.displayName,
        role: 'ADMIN',
        status: 'ACTIVE',
        disabled: false,
        createdAt: now,
        updatedAt: now
      };

      await db.collection('users').doc(uid).set(userDoc);

      // Permanently commit the lock with ownership verification
      await db.runTransaction(async (transaction) => {
        const currentLock = await transaction.get(lockRef);
        if (currentLock.exists && currentLock.data()?.lockToken === lockToken) {
          transaction.update(lockRef, {
            status: 'COMMITTED',
            adminUid: uid,
            committedAt: new Date().toISOString()
          });
        }
      });

      console.log(`[AuthService] Successfully bootstrapped initial Chief Admin: ${params.email} (${uid})`);
      return { uid, email: params.email };
    } catch (err: unknown) {
      // Failure Recovery with Ownership Verification:
      if (lockAcquired) {
        // Rollback partial Auth user if created in this failed run
        if (authUserCreated && uid) {
          try {
            await auth.deleteUser(uid);
            console.warn(`[AuthService] Rolled back partial Auth user (${uid}) due to provisioning failure.`);
          } catch (deleteAuthErr) {
            console.error('[AuthService] Failed to rollback partial Auth user:', deleteAuthErr);
          }
        }

        // Release lock ONLY if this process owns the lockToken and status is still PENDING
        try {
          await db.runTransaction(async (transaction) => {
            const currentLock = await transaction.get(lockRef);
            if (currentLock.exists && currentLock.data()?.lockToken === lockToken && currentLock.data()?.status === 'PENDING') {
              transaction.delete(lockRef);
              console.warn('[AuthService] Released pending bootstrap lock owned by this process.');
            }
          });
        } catch (releaseErr) {
          console.error('[AuthService] Failed to release bootstrap lock:', releaseErr);
        }
      }
      throw err;
    }
  }

  /**
   * Provision a new Team Manager account.
   * Can ONLY be called by a verified administrator.
   */
  static async provisionTeamManager(
    adminIdToken: string,
    params: {
      email: string;
      password: string;
      displayName: string;
      teamId: string;
      scope?: FestivalScopeTarget;
    }
  ): Promise<{ uid: string; email: string; teamId: string }> {
    // 1. Strict authorization: Caller MUST be verified ADMIN or SUPER_ADMIN
    const caller = await this.assertAdmin(adminIdToken);

    const auth = getAdminAuth();
    const db = getAdminDb();

    if (!auth || !db) {
      throw new Error('Service Unavailable: Firebase Admin SDK not initialized.');
    }

    if (!params.teamId) {
      throw new Error('Validation Error: teamId is mandatory for Team Manager accounts.');
    }

    const effectiveScope = params.scope ?? (caller.festivalId
      ? resolveFestivalScope({ id: caller.festivalId, slug: caller.festivalSlug, isLegacyRoot: false })
      : resolveFestivalScope(null));

    // Verify team exists in festival-scoped teams collection
    const teamDoc = await db.doc(getFestivalDocPath(effectiveScope, 'teams', params.teamId)).get();
    if (!teamDoc.exists) {
      throw new Error(`Validation Error: Team "${params.teamId}" does not exist.`);
    }

    // Create or retrieve auth user
    let uid = '';
    try {
      const userRecord = await auth.createUser({
        email: params.email,
        password: params.password,
        displayName: params.displayName
      });
      uid = userRecord.uid;
    } catch (err: unknown) {
      const errCode = typeof err === 'object' && err !== null && 'code' in err ? (err as { code: unknown }).code : '';
      if (errCode === 'auth/email-already-exists') {
        const existing = await auth.getUserByEmail(params.email);
        uid = existing.uid;
      } else {
        throw err;
      }
    }

    const claims: Record<string, string> = {
      role: 'TEAM_MANAGER',
      teamId: params.teamId
    };
    if (!effectiveScope.isLegacyRoot) {
      claims.festivalId = effectiveScope.festivalId;
      if (effectiveScope.slug) claims.festivalSlug = effectiveScope.slug;
    }

    // Set custom role claim strictly binding user to their teamId (and festivalId if isolated)
    await auth.setCustomUserClaims(uid, claims);

    // Write to Firestore users collection
    const now = new Date().toISOString();
    const userDoc: FirestoreUser = {
      id: uid,
      email: params.email,
      displayName: params.displayName,
      role: 'TEAM_MANAGER',
      teamId: params.teamId,
      ...(!effectiveScope.isLegacyRoot
        ? {
            festivalId: effectiveScope.festivalId,
            ...(effectiveScope.slug ? { festivalSlug: effectiveScope.slug } : {})
          }
        : {}),
      createdAt: now,
      updatedAt: now
    };

    await db.collection('users').doc(uid).set(userDoc);
    console.log(`[AuthService] Provisioned Team Manager for ${params.teamId}: ${params.email} (${uid})`);

    return { uid, email: params.email, teamId: params.teamId };
  }

  /**
   * Updates an existing user's role.
   * Can ONLY be called by a verified administrator.
   * Prevents self-escalation or unauthorized privilege grants.
   */
  static async updateUserRole(
    adminIdToken: string,
    params: {
      targetUid: string;
      newRole: UserRole;
      newTeamId?: string;
    }
  ): Promise<boolean> {
    const adminUser = await this.assertAdmin(adminIdToken);

    // Prevent Admin from accidentally demoting themselves if they are the only admin
    if (adminUser.uid === params.targetUid && params.newRole !== 'ADMIN') {
      throw new Error('Security Violation: Administrators cannot demote their own account.');
    }

    const auth = getAdminAuth();
    const db = getAdminDb();

    if (!auth || !db) {
      throw new Error('Service Unavailable: Firebase Admin SDK not initialized.');
    }

    // Set custom claims
    await auth.setCustomUserClaims(params.targetUid, {
      role: params.newRole,
      teamId: params.newRole === 'TEAM_MANAGER' ? params.newTeamId : null
    });

    // Update Firestore users document
    await db.collection('users').doc(params.targetUid).set(
      {
        role: params.newRole,
        teamId: params.newRole === 'TEAM_MANAGER' ? params.newTeamId : null,
        updatedAt: new Date().toISOString()
      },
      { merge: true }
    );

    return true;
  }

  /**
   * Provision a new Green Room Staff account.
   * Can ONLY be called by a verified administrator.
   */
  static async provisionGreenRoomStaff(
    adminIdToken: string,
    params: {
      email: string;
      password: string;
      displayName: string;
      scope?: FestivalScopeTarget;
    }
  ): Promise<{ uid: string; email: string }> {
    const caller = await this.assertAdmin(adminIdToken);
    const effectiveScope = params.scope ?? (caller.festivalId
      ? resolveFestivalScope({ id: caller.festivalId, slug: caller.festivalSlug, isLegacyRoot: false })
      : resolveFestivalScope(null));

    const auth = getAdminAuth();
    const db = getAdminDb();

    if (!auth || !db) {
      throw new Error('Service Unavailable: Firebase Admin SDK not initialized.');
    }

    // Reject provisioning if email already belongs to an existing account (never overwrite roles)
    const existingAuthUser = await auth.getUserByEmail(params.email).catch(() => null);
    if (existingAuthUser) {
      throw new Error(`Conflict Error: An account with email "${params.email}" already exists. Overwriting existing user accounts or roles is strictly prohibited.`);
    }

    const existingUserDoc = await db.collection('users').where('email', '==', params.email).limit(1).get();
    if (!existingUserDoc.empty) {
      throw new Error(`Conflict Error: An account with email "${params.email}" already exists. Overwriting existing user accounts or roles is strictly prohibited.`);
    }

    const userRecord = await auth.createUser({
      email: params.email,
      password: params.password,
      displayName: params.displayName
    });
    const uid = userRecord.uid;

    const claims: Record<string, string> = {
      role: 'GREEN_ROOM_STAFF'
    };
    if (!effectiveScope.isLegacyRoot) {
      claims.festivalId = effectiveScope.festivalId;
      if (effectiveScope.slug) claims.festivalSlug = effectiveScope.slug;
    }

    await auth.setCustomUserClaims(uid, claims);

    const now = new Date().toISOString();
    const userDoc: FirestoreUser = {
      id: uid,
      email: params.email,
      displayName: params.displayName,
      role: 'GREEN_ROOM_STAFF',
      status: 'ACTIVE',
      disabled: false,
      ...(!effectiveScope.isLegacyRoot
        ? {
            festivalId: effectiveScope.festivalId,
            ...(effectiveScope.slug ? { festivalSlug: effectiveScope.slug } : {})
          }
        : {}),
      createdAt: now,
      updatedAt: now
    };

    await db.collection('users').doc(uid).set(userDoc);
    console.log(`[AuthService] Provisioned Green Room Staff: ${params.email} (${uid})`);

    return { uid, email: params.email };
  }
}
