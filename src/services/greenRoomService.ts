/**
 * Green Room Management Service
 * 
 * Features:
 * 1. Transactional Code Letter Assignment (A..Z, AA..ZZ) per competition.
 * 2. Idempotent check-ins: repeated scans return existing code assignment.
 * 3. Group competition support: one code letter per group registration.
 * 4. Safe reassignment rules with mandatory reasoning and audit trail.
 * 5. Contestant status transitions (CHECKED_IN, ON_STAGE, COMPLETED, ABSENT).
 * 6. Strict RBAC (Admin & Green Room Staff only).
 */

import { randomUUID } from 'crypto';
import {
  allocateBatchRandomCodeLetters,
  getNextContiguousCodeLetter,
  getRandomAvailableCodeLetter
} from './greenRoomCodeAllocator';
import { getAdminDb } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc } from '@/lib/firebase/festivalApiScope';
import { resolveFestivalScope, type FestivalScopeTarget } from '@/lib/firebase/festivalScope';
import { AuthService, type VerifiedUserContext } from './authService';
import {
  codeLetterToIndex,
  indexToCodeLetter,
  isValidCodeLetter,
  parseParticipantQrPayload
} from '@/domain/greenRoom';
import { QrSignerService } from './qrSignerService';
import { GreenRoomContestantStatus, GreenRoomReportingStatus } from '@/types/fest';
import {
  FirestoreGreenRoomAssignment,
  FirestoreGreenRoomCounter,
  FirestoreGreenRoomReport,
  FirestoreAuditLog
} from '@/types/firestore';
import {
  buildGreenRoomRosterSnapshot,
  assertGreenRoomEntryMatchesRegistration
} from '@/domain/greenRoomRoster';

export interface CheckInContestantParams {
  competitionId: string;
  participantIdentifier: string; // QR raw string, participantId, bib, chestNumber, or registrationId/code
  checkInMethod?: 'QR_SCAN' | 'MANUAL_LOOKUP';
  manualCodeLetter?: string;
  notes?: string;
  operatorIdToken: string;
  scope?: FestivalScopeTarget;
}

export interface CheckInResult {
  success: boolean;
  assignment: FirestoreGreenRoomAssignment;
  isExisting: boolean;
  checkInMethod: 'QR_SCAN' | 'MANUAL_LOOKUP';
  qrVerified: boolean;
  message: string;
}

export interface ReassignCodeParams {
  competitionId: string;
  registrationId: string;
  newCodeLetter: string;
  reason: string;
  operatorIdToken: string;
  scope?: FestivalScopeTarget;
}

export interface UpdateStatusParams {
  competitionId: string;
  registrationId: string;
  status: GreenRoomContestantStatus;
  operatorIdToken: string;
  scope?: FestivalScopeTarget;
}

export interface TwoStageDeskState {
  competitionId: string;
  reportingStatus: GreenRoomReportingStatus;
  reportedCount: number;
  poolLetters: string[];
  reports: FirestoreGreenRoomReport[];
  assignments: FirestoreGreenRoomAssignment[];
  judgeMarkingStarted: boolean;
  judgeLockReason?: string;
}

export interface ToggleParticipantReportParams {
  competitionId: string;
  participantIdentifier: string;
  action?: 'REPORT' | 'UNDO' | 'TOGGLE';
  method?: 'QR_SCAN' | 'CHECKLIST';
  operatorIdToken: string;
  scope?: FestivalScopeTarget;
}

export interface ToggleParticipantReportResult {
  success: boolean;
  reported: boolean;
  isExisting: boolean;
  registrationId: string;
  report: FirestoreGreenRoomReport | null;
  reportingStatus: GreenRoomReportingStatus;
  reportedCount: number;
  message: string;
}

export interface FinishReportingResult {
  success: boolean;
  competitionId: string;
  reportingStatus: GreenRoomReportingStatus;
  reportedCount: number;
  poolRangeLabel: string;
  message: string;
}

export interface BatchAllocateResult {
  success: boolean;
  competitionId: string;
  reportingStatus: GreenRoomReportingStatus;
  reportedCount: number;
  assignedCount: number;
  newlyAssignedCount: number;
  assignments: FirestoreGreenRoomAssignment[];
  message: string;
}

export interface SingleAllocateResult {
  success: boolean;
  assignment: FirestoreGreenRoomAssignment;
  isExisting: boolean;
  reportingStatus: GreenRoomReportingStatus;
  reportedCount: number;
  message: string;
}

export interface LateArrivalResult {
  success: boolean;
  assignment: FirestoreGreenRoomAssignment;
  report: FirestoreGreenRoomReport;
  isExisting: boolean;
  reportingStatus: GreenRoomReportingStatus;
  reportedCount: number;
  message: string;
}

export interface ReopenReportingResult {
  success: boolean;
  competitionId: string;
  reportingStatus: 'OPEN';
  reportedCount: number;
  clearedAssignmentsCount: number;
  message: string;
}

function normalizeGroupMemberSnapshots(
  rawSnapshots: unknown
): Array<{ id: string; name: string; bib: string }> | undefined {
  if (!Array.isArray(rawSnapshots)) return undefined;
  return rawSnapshots
    .map((member: unknown) => {
      if (!member || typeof member !== 'object') return null;
      const record = member as Record<string, unknown>;
      const id = String(record.id || '').trim();
      const name = String(record.name || '').trim();
      const bib = String(record.bib || '').trim();
      return id && name ? { id, name, bib } : null;
    })
    .filter((member): member is { id: string; name: string; bib: string } => member !== null);
}

function parseGroupSize(raw: unknown): number | undefined {
  return raw !== '' &&
    raw !== null &&
    raw !== undefined &&
    Number.isInteger(Number(raw)) &&
    Number(raw) >= 0
    ? Number(raw)
    : undefined;
}

function buildAssignmentFromRegistration(params: {
  competitionId: string;
  compData: Record<string, unknown>;
  registrationId: string;
  regData: Record<string, unknown>;
  assignedCode: string;
  operator: VerifiedUserContext;
  checkInMethod: 'QR_SCAN' | 'MANUAL_LOOKUP';
  qrVerified: boolean;
  notes?: string;
  now: string;
}): FirestoreGreenRoomAssignment {
  const {
    competitionId,
    compData,
    registrationId,
    regData,
    assignedCode,
    operator,
    checkInMethod,
    qrVerified,
    notes,
    now,
  } = params;
  const assignmentDocId = `${competitionId}_${registrationId}`;
  const codeIndex = codeLetterToIndex(assignedCode);
  const resolvedType = (compData.type || regData.type || 'SOLO') as 'SOLO' | 'GROUP';
  const normalizedGroupMemberIds = Array.isArray(regData.groupMemberIds)
    ? regData.groupMemberIds.map((value: unknown) => String(value).trim()).filter(Boolean)
    : (resolvedType === 'GROUP' ? [] : undefined);

  const assignment: FirestoreGreenRoomAssignment = {
    id: assignmentDocId,
    competitionId,
    competitionCode: String(compData.code || ''),
    competitionName: String(compData.name || ''),
    categoryId: String(compData.categoryId || ''),
    categoryName: String(compData.categoryName || ''),
    stageId: String(compData.stageId || ''),
    stageName: String(compData.stageName || ''),
    registrationId,
    registrationCode: regData.code ? String(regData.code) : '',
    participantId: regData.participantId ? String(regData.participantId) : undefined,
    participantName: regData.participantName ? String(regData.participantName) : 'Contestant',
    participantNameSnapshot: regData.participantName ? String(regData.participantName) : '',
    teamId: regData.teamId ? String(regData.teamId) : '',
    teamCode: regData.teamCode ? String(regData.teamCode) : '',
    teamName: regData.teamName ? String(regData.teamName) : '',
    chestNumber: regData.chestNumber ? String(regData.chestNumber) : '',
    type: resolvedType,
    groupMembers: Array.isArray(regData.groupMembers)
      ? regData.groupMembers.map((value: unknown) => String(value))
      : undefined,
    groupMemberIds: normalizedGroupMemberIds,
    groupMemberSnapshots: normalizeGroupMemberSnapshots(regData.groupMemberSnapshots),
    groupLeaderId: regData.groupLeaderId ? String(regData.groupLeaderId) : undefined,
    groupSize: parseGroupSize(regData.groupSize),
    codeLetter: assignedCode,
    codeIndex,
    status: 'CHECKED_IN',
    checkedInAt: now,
    checkedInBy: operator.uid,
    checkedInByRole: operator.role as 'ADMIN' | 'GREEN_ROOM_STAFF',
    notes: notes || '',
    checkInMethod,
    qrVerified,
    createdAt: now,
    updatedAt: now,
  };

  // Verify the captured snapshot against the current registration immediately so
  // malformed group/identity metadata cannot silently enter the Judge roster.
  const previewRoster = buildGreenRoomRosterSnapshot(competitionId, [{
    id: assignmentDocId,
    data: assignment as unknown as Record<string, unknown>,
  }]);
  assertGreenRoomEntryMatchesRegistration(previewRoster.entries[0], {
    ...regData,
    id: registrationId,
    competitionId,
  });

  return assignment;
}

function buildReportFromRegistration(params: {
  competitionId: string;
  compData: Record<string, unknown>;
  registrationId: string;
  regData: Record<string, unknown>;
  operator: VerifiedUserContext;
  reportMethod: 'QR_SCAN' | 'CHECKLIST' | 'LATE_ARRIVAL';
  qrVerified: boolean;
  lateArrival?: boolean;
  now: string;
}): FirestoreGreenRoomReport {
  const {
    competitionId,
    compData,
    registrationId,
    regData,
    operator,
    reportMethod,
    qrVerified,
    lateArrival,
    now,
  } = params;
  const resolvedType = (compData.type || regData.type || 'SOLO') as 'SOLO' | 'GROUP';
  const normalizedGroupMemberIds = Array.isArray(regData.groupMemberIds)
    ? regData.groupMemberIds.map((value: unknown) => String(value).trim()).filter(Boolean)
    : (resolvedType === 'GROUP' ? [] : undefined);

  return {
    id: `${competitionId}_${registrationId}`,
    competitionId,
    competitionCode: String(compData.code || ''),
    competitionName: String(compData.name || ''),
    categoryId: String(compData.categoryId || ''),
    categoryName: String(compData.categoryName || ''),
    stageId: String(compData.stageId || ''),
    stageName: String(compData.stageName || ''),
    registrationId,
    registrationCode: regData.code ? String(regData.code) : '',
    participantId: regData.participantId ? String(regData.participantId) : undefined,
    participantName: regData.participantName ? String(regData.participantName) : 'Contestant',
    teamId: regData.teamId ? String(regData.teamId) : '',
    teamCode: regData.teamCode ? String(regData.teamCode) : '',
    teamName: regData.teamName ? String(regData.teamName) : '',
    chestNumber: regData.chestNumber ? String(regData.chestNumber) : '',
    type: resolvedType,
    groupMembers: Array.isArray(regData.groupMembers)
      ? regData.groupMembers.map((value: unknown) => String(value))
      : undefined,
    groupMemberIds: normalizedGroupMemberIds,
    groupMemberSnapshots: normalizeGroupMemberSnapshots(regData.groupMemberSnapshots),
    groupLeaderId: regData.groupLeaderId ? String(regData.groupLeaderId) : undefined,
    groupSize: parseGroupSize(regData.groupSize),
    reportedAt: now,
    reportedBy: operator.uid,
    reportedByRole: operator.role as 'ADMIN' | 'GREEN_ROOM_STAFF',
    reportMethod,
    qrVerified,
    ...(lateArrival ? { lateArrival: true } : {}),
    createdAt: now,
    updatedAt: now,
  };
}

function resolveParticipantLookup(
  participantIdentifier: string,
  requestedMethod?: 'QR_SCAN' | 'MANUAL_LOOKUP'
): {
  resolvedMethod: 'QR_SCAN' | 'MANUAL_LOOKUP';
  qrVerified: boolean;
  candidateIdentifiers: string[];
} {
  const parsedQr = parseParticipantQrPayload(participantIdentifier);
  const isSignedQrFormat =
    (parsedQr.format === 'JSON_PAYLOAD' || parsedQr.format === 'COMPACT_V4') && Boolean(parsedQr.token);

  let resolvedMethod: 'QR_SCAN' | 'MANUAL_LOOKUP';
  let qrVerified = false;

  if (requestedMethod === 'QR_SCAN') {
    if (!isSignedQrFormat || !parsedQr.token) {
      throw new Error(
        'Validation Error: QR_SCAN requires an authentic server-signed QR payload. Plain identifiers and manual searches must use MANUAL_LOOKUP.'
      );
    }
    if (!QrSignerService.verifyParticipantQrToken(parsedQr.participantId || '', parsedQr.bib || '', parsedQr.token)) {
      throw new Error('Validation Error: Invalid or tampered QR verification token. Participant credentials could not be authenticated.');
    }
    resolvedMethod = 'QR_SCAN';
    qrVerified = true;
  } else if (requestedMethod === 'MANUAL_LOOKUP') {
    resolvedMethod = 'MANUAL_LOOKUP';
    qrVerified = false;
  } else if (isSignedQrFormat && parsedQr.token) {
    if (!QrSignerService.verifyParticipantQrToken(parsedQr.participantId || '', parsedQr.bib || '', parsedQr.token)) {
      throw new Error('Validation Error: Invalid or tampered QR verification token. Participant credentials could not be authenticated.');
    }
    resolvedMethod = 'QR_SCAN';
    qrVerified = true;
  } else {
    resolvedMethod = 'MANUAL_LOOKUP';
    qrVerified = false;
  }

  const candidateIdentifiers = Array.from(new Set([
    parsedQr.participantId,
    parsedQr.bib,
    participantIdentifier.trim(),
    participantIdentifier.trim().toUpperCase(),
  ].filter((value): value is string => typeof value === 'string' && value.trim().length > 0)));

  return { resolvedMethod, qrVerified, candidateIdentifiers };
}

function matchesRegistrationIdentifiers(
  docId: string,
  data: Record<string, unknown>,
  candidateIdentifiers: string[]
): boolean {
  const cleanChest = String(data.chestNumber || '').trim().toUpperCase();
  const cleanBib = String(data.bib || '').trim().toUpperCase();
  const cleanPartId = String(data.participantId || '').trim();
  const cleanLeaderId = String(data.groupLeaderId || '').trim();
  const cleanCode = String(data.code || '').trim().toUpperCase();
  const cleanDocId = docId.trim();

  const groupMembers = Array.isArray(data.groupMembers)
    ? data.groupMembers.map((member: unknown) => String(member).trim())
    : [];
  const groupMemberIds = Array.isArray(data.groupMemberIds)
    ? data.groupMemberIds.map((member: unknown) => String(member).trim())
    : [];
  const groupSnapshotKeys = Array.isArray(data.groupMemberSnapshots)
    ? data.groupMemberSnapshots.flatMap((member: unknown) => {
        if (!member || typeof member !== 'object') return [];
        const item = member as Record<string, unknown>;
        return [
          String(item.id || '').trim(),
          String(item.bib || '').trim().toUpperCase(),
        ].filter(Boolean);
      })
    : [];
  const inGroup = candidateIdentifiers.some(cid =>
    groupMembers.includes(cid) ||
    groupMemberIds.includes(cid) ||
    groupSnapshotKeys.includes(cid)
  );

  return (
    candidateIdentifiers.includes(cleanDocId) ||
    candidateIdentifiers.includes(cleanPartId) ||
    candidateIdentifiers.includes(cleanLeaderId) ||
    candidateIdentifiers.includes(cleanBib) ||
    candidateIdentifiers.includes(cleanChest) ||
    candidateIdentifiers.includes(cleanCode) ||
    inGroup
  );
}

async function resolveApprovedRegistrationForCompetition(params: {
  db: FirebaseFirestore.Firestore;
  scope: FestivalScopeTarget;
  competitionId: string;
  compName: string;
  participantIdentifier: string;
  candidateIdentifiers: string[];
}): Promise<{ registrationId: string; regData: Record<string, unknown> }> {
  const { db, scope, competitionId, compName, participantIdentifier, candidateIdentifiers } = params;
  const regsSnap = await getAdminFestivalCollection(db, scope, 'registrations')
    .where('competitionId', '==', competitionId)
    .get();

  if (regsSnap.empty) {
    throw new Error(`Validation Error: No registrations found for competition "${compName}".`);
  }

  const matchingRegDocs = regsSnap.docs.filter(doc =>
    matchesRegistrationIdentifiers(doc.id, doc.data(), candidateIdentifiers)
  );

  if (matchingRegDocs.length > 1) {
    throw new Error(
      `Validation Error: Identifier "${participantIdentifier}" matches more than one registration in this competition. Operation blocked to prevent misidentifying the contestant.`
    );
  }

  const matchingRegDoc = matchingRegDocs[0];
  if (!matchingRegDoc) {
    const allRegsSnap = await getAdminFestivalCollection(db, scope, 'registrations').limit(100).get();
    const otherReg = allRegsSnap.docs.find(doc =>
      matchesRegistrationIdentifiers(doc.id, doc.data(), candidateIdentifiers)
    );

    if (otherReg) {
      throw new Error(
        `Eligibility Error: Contestant is registered for "${otherReg.data().competitionName || 'another competition'}", not "${compName}".`
      );
    }

    throw new Error(
      `Eligibility Error: Contestant identifier "${participantIdentifier}" is not registered for competition "${compName}".`
    );
  }

  const regData = matchingRegDoc.data();
  const regStatus = (regData.status || '').toString().trim().toUpperCase();
  if (regStatus !== 'APPROVED') {
    throw new Error(
      `Eligibility Error: Registration "${regData.code || matchingRegDoc.id}" has status "${regStatus || 'PENDING'}". Only APPROVED registrations are eligible in the Green Room.`
    );
  }

  return { registrationId: matchingRegDoc.id, regData };
}

async function inspectCompetitionJudgeLock(
  db: FirebaseFirestore.Firestore,
  scope: FestivalScopeTarget,
  competitionId: string
): Promise<{ started: boolean; reason?: string }> {
  const [resDoc, markEntriesSnap, judgeAssignSnap, compDoc, lockDoc] = await Promise.all([
    getAdminFestivalDoc(db, scope, 'results', `res-${competitionId}`).get(),
    getAdminFestivalCollection(db, scope, 'markEntries').where('competitionId', '==', competitionId).get(),
    getAdminFestivalCollection(db, scope, 'judgeAssignments')
      .where('competitionId', '==', competitionId)
      .where('status', '==', 'SUBMITTED')
      .limit(1)
      .get(),
    getAdminFestivalDoc(db, scope, 'competitions', competitionId).get(),
    getAdminFestivalDoc(db, scope, 'competitionMarkingLocks', competitionId).get(),
  ]);

  if (resDoc.exists) {
    const resData = resDoc.data();
    if (['PUBLISHED', 'READY_TO_PUBLISH', 'SEALED'].includes(resData?.resultStatus) || resData?.published === true) {
      return { started: true, reason: 'Official results have already been finalized or published for this competition.' };
    }
  }

  const hasActiveMarks = markEntriesSnap.docs.some(doc => {
    const data = doc.data();
    return (
      data.status === 'SUBMITTED' ||
      data.submitted === true ||
      (data.scores && Object.keys(data.scores).length > 0)
    );
  });
  if (hasActiveMarks) {
    return {
      started: true,
      reason: 'Judge draft marking has begun or scorecards have been submitted for this competition.'
    };
  }

  if (!judgeAssignSnap.empty) {
    return { started: true, reason: 'A juror has already submitted official marks for this competition.' };
  }

  if (compDoc.exists && compDoc.data()?.status === 'COMPLETED') {
    return { started: true, reason: 'Competition status is marked as COMPLETED.' };
  }

  if (lockDoc.exists) {
    const lockData = lockDoc.data() || {};
    if (lockData.locked || lockData.markingStarted || lockData.finalized) {
      return { started: true, reason: 'Judge marking has started or the Green Room roster has been frozen.' };
    }
  }

  return { started: false };
}

async function assertNoJudgeMarkingStarted(
  db: FirebaseFirestore.Firestore,
  scope: FestivalScopeTarget,
  competitionId: string,
  actionLabel: string
): Promise<void> {
  const status = await inspectCompetitionJudgeLock(db, scope, competitionId);
  if (status.started) {
    throw new Error(`Lock Error: ${actionLabel} is locked. ${status.reason || 'Judge marking has started.'}`);
  }
}

function buildEffectiveDeskStatus(
  counterData: Partial<FirestoreGreenRoomCounter> | undefined,
  liveReportedCount: number,
  liveAssignedCount: number
): { reportingStatus: GreenRoomReportingStatus; reportedCount: number } {
  const rawStatus = counterData?.reportingStatus;
  if (rawStatus === 'REPORTING_CLOSED' || rawStatus === 'CODES_ALLOCATED') {
    const lockedCount = Math.max(
      Number(counterData?.reportedCount || 0),
      liveReportedCount,
      liveAssignedCount
    );
    const effectiveStatus: GreenRoomReportingStatus =
      rawStatus === 'CODES_ALLOCATED' || (lockedCount > 0 && liveAssignedCount >= lockedCount)
        ? 'CODES_ALLOCATED'
        : 'REPORTING_CLOSED';
    return { reportingStatus: effectiveStatus, reportedCount: lockedCount };
  }

  // Legacy/pre-migration competitions that already hold Green Room Code Letters
  // without a two-stage counter status belong in Stage 2 rather than reverting to Stage 1.
  if (!rawStatus && liveAssignedCount > 0) {
    const lockedCount = Math.max(liveReportedCount, liveAssignedCount);
    return { reportingStatus: 'CODES_ALLOCATED', reportedCount: lockedCount };
  }

  return {
    reportingStatus: 'OPEN',
    reportedCount: Math.max(liveReportedCount, liveAssignedCount),
  };
}

export class GreenRoomService {
  /**
   * Checks in a contestant or group into the Green Room for a given competition.
   * Atomic, idempotent, and enforces strict eligibility.
   */
  static async checkInContestant(params: CheckInContestantParams): Promise<CheckInResult> {
    const operator = await AuthService.assertAdminOrGreenRoom(params.operatorIdToken);
    const scope = params.scope ?? resolveFestivalScope(
      operator.festivalId ? { id: operator.festivalId, slug: operator.festivalSlug, isLegacyRoot: false } : null
    );
    const db = getAdminDb();
    if (!db) {
      throw new Error('Database Unavailable: Cannot process Green Room check-in.');
    }

    const { competitionId, participantIdentifier, manualCodeLetter, notes } = params;
    if (!competitionId || !participantIdentifier) {
      throw new Error('Validation Error: competitionId and participantIdentifier are required.');
    }

    // 1. Fetch competition document
    const compDoc = await getAdminFestivalDoc(db, scope, 'competitions', competitionId).get();
    if (!compDoc.exists) {
      throw new Error(`Validation Error: Competition "${competitionId}" not found.`);
    }
    const compData = compDoc.data()!;

    const { resolvedMethod, qrVerified, candidateIdentifiers } = resolveParticipantLookup(
      participantIdentifier,
      params.checkInMethod
    );

    const { registrationId } = await resolveApprovedRegistrationForCompetition({
      db,
      scope,
      competitionId,
      compName: String(compData.name || ''),
      participantIdentifier,
      candidateIdentifiers
    });

    // 5. Transactional Code Letter Assignment
    const assignmentDocId = `${competitionId}_${registrationId}`;
    const assignmentRef = getAdminFestivalDoc(db, scope, 'greenRoomAssignments', assignmentDocId);
    const counterRef = getAdminFestivalDoc(db, scope, 'greenRoomCounters', competitionId);
    const lockRef = getAdminFestivalDoc(db, scope, 'competitionMarkingLocks', competitionId);
    const assignmentQuery = getAdminFestivalCollection(db, scope, 'greenRoomAssignments')
      .where('competitionId', '==', competitionId);
    const registrationQuery = getAdminFestivalCollection(db, scope, 'registrations')
      .where('competitionId', '==', competitionId);
    const auditLogRef = getAdminFestivalDoc(db, scope, 'auditLogs', `audit-${randomUUID()}`);

    let assignedCode = '';
    let isExisting = false;
    let finalAssignment: FirestoreGreenRoomAssignment | null = null;

    await db.runTransaction(async (transaction) => {
      // All roster/counter/lock reads occur before writes so Firestore can
      // serialize check-in against judge marking and Code Letter reassignment.
      const existingDoc = await transaction.get(assignmentRef);
      const lockDoc = await transaction.get(lockRef);
      const counterDoc = await transaction.get(counterRef);
      const assignmentSnapshot = await transaction.get(assignmentQuery);
      const registrationSnapshot = await transaction.get(registrationQuery);
      const resultsSnapshot = await transaction.get(
        getAdminFestivalCollection(db, scope, 'results').where('competitionId', '==', competitionId)
      );

      const lockData = lockDoc.exists ? lockDoc.data() || {} : {};
      const approvedRegistrationIds = new Set(
        registrationSnapshot.docs
          .filter(doc => String(doc.data().status || '').trim().toUpperCase() === 'APPROVED')
          .map(doc => doc.id)
      );

      const registrationById = new Map(
        registrationSnapshot.docs.map(doc => [doc.id, { ...doc.data(), id: doc.id } as Record<string, unknown>])
      );
      const resultReferencedRegIds = new Set<string>();
      resultsSnapshot.docs.forEach(doc => {
        const ranks = doc.data()?.ranks;
        if (Array.isArray(ranks)) {
          ranks.forEach((rank: unknown) => {
            if (rank && typeof rank === 'object') {
              const id = String((rank as Record<string, unknown>).registrationId || '').trim();
              if (id) resultReferencedRegIds.add(id);
            }
          });
        }
      });

      const canPruneOrphans = !(lockData.locked || lockData.markingStarted || lockData.finalized);
      const orphanAssignmentDocs = canPruneOrphans
        ? assignmentSnapshot.docs.filter(doc => {
            const regId = String(doc.data().registrationId || '').trim();
            return regId && !registrationById.has(regId) && !resultReferencedRegIds.has(regId);
          })
        : [];
      const orphanDocIds = new Set(orphanAssignmentDocs.map(doc => doc.id));
      const activeAssignmentDocs = assignmentSnapshot.docs.filter(doc => !orphanDocIds.has(doc.id));

      const roster = buildGreenRoomRosterSnapshot(
        competitionId,
        activeAssignmentDocs.map(doc => ({ id: doc.id, data: doc.data() as Record<string, unknown> }))
      );
      for (const entry of roster.entries) {
        if (!approvedRegistrationIds.has(entry.registrationId)) {
          throw new Error(
            `Roster Integrity Error: Code Letter "${entry.codeLetter}" points to a registration that is no longer approved.`
          );
        }
        const liveRegistration = registrationById.get(entry.registrationId);
        if (!liveRegistration) {
          throw new Error('Roster Integrity Error: A Green Room Code Letter has no live registration record.');
        }
        assertGreenRoomEntryMatchesRegistration(entry, liveRegistration);
      }

      const currentRegistration = registrationSnapshot.docs.find(doc => doc.id === registrationId);
      if (
        !currentRegistration ||
        String(currentRegistration.data().status || '').trim().toUpperCase() !== 'APPROVED'
      ) {
        throw new Error('Eligibility Error: Registration is no longer approved for this competition. Refresh the Green Room roster.');
      }

      const transactionRegData = currentRegistration.data() as Record<string, unknown>;
      const assignedCodes = roster.entries.map(entry => entry.codeLetter);
      const eligibleCount = approvedRegistrationIds.size;

      // Remove unreferenced Green Room orphans whose registrations were previously deleted
      // so stale entries never reappear or block active check-ins.
      orphanAssignmentDocs.forEach(orphanDoc => {
        transaction.delete(orphanDoc.ref);
      });

      if (existingDoc.exists) {
        const existing = existingDoc.data() as FirestoreGreenRoomAssignment;
        const mapped = roster.registrationToCode.get(registrationId);
        if (!mapped || mapped.codeLetter !== String(existing.codeLetter || '').trim().toUpperCase()) {
          throw new Error('Roster Integrity Error: Existing check-in record does not match the canonical Green Room roster.');
        }

        isExisting = true;
        finalAssignment = existing;
        assignedCode = mapped.codeLetter;

        // Repair a stale counter from the authoritative assignment documents.
        const sortedCodes = [...assignedCodes].sort((a, b) => codeLetterToIndex(a) - codeLetterToIndex(b));
        const counterCodes = Array.isArray(counterDoc.data()?.assignedCodes)
          ? (counterDoc.data()!.assignedCodes as string[]).map(code => String(code).trim().toUpperCase())
          : [];
        if (JSON.stringify(counterCodes) !== JSON.stringify(sortedCodes)) {
          transaction.set(counterRef, {
            competitionId,
            assignedCodes: sortedCodes,
            totalCheckedIn: sortedCodes.length,
            lastAssignedCode: sortedCodes[sortedCodes.length - 1] || '',
            updatedAt: new Date().toISOString()
          }, { merge: true });
        }
        return;
      }

      if (lockData.locked || lockData.markingStarted || lockData.finalized || lockData.reassignmentInProgress) {
        throw new Error(
          'Lock Error: Green Room check-in is locked because judge marking has started. New contestants cannot be added after the judging roster is frozen.'
        );
      }

      if (roster.entries.length >= eligibleCount) {
        throw new Error('Conflict Error: Every approved registration already has a Green Room Code Letter.');
      }

      // Determine Code Letter from the authoritative assignment documents, not
      // the denormalized counter, which may be stale or incomplete.
      if (manualCodeLetter) {
        const cleanManual = manualCodeLetter.trim().toUpperCase();
        if (!isValidCodeLetter(cleanManual)) {
          throw new Error(`Validation Error: Invalid manual Code Letter "${manualCodeLetter}". Must be A-Z or AA-ZZ.`);
        }
        if (codeLetterToIndex(cleanManual) >= eligibleCount) {
          throw new Error(`Validation Error: Code Letter "${cleanManual}" is outside the A..N range for ${eligibleCount} approved entries.`);
        }
        if (roster.codeToRegistration.has(cleanManual)) {
          throw new Error(
            `Conflict Error: Code Letter "${cleanManual}" has already been assigned in competition "${compData.name}". Choose another code or use automatic assignment.`
          );
        }
        assignedCode = cleanManual;
      } else {
        assignedCode = getRandomAvailableCodeLetter(assignedCodes, eligibleCount);
      }

      const codeIndex = codeLetterToIndex(assignedCode);
      const now = new Date().toISOString();

      finalAssignment = buildAssignmentFromRegistration({
        competitionId,
        compData,
        registrationId,
        regData: transactionRegData,
        assignedCode,
        operator,
        checkInMethod: resolvedMethod,
        qrVerified,
        notes,
        now
      });

      // Write 1: Green Room Assignment
      transaction.set(assignmentRef, finalAssignment);

      // Write 2: Reconcile the counter from the authoritative roster.
      const updatedCodes = [...assignedCodes, assignedCode]
        .sort((a, b) => codeLetterToIndex(a) - codeLetterToIndex(b));
      transaction.set(counterRef, {
        competitionId,
        assignedCodes: updatedCodes,
        totalCheckedIn: updatedCodes.length,
        lastAssignedCode: assignedCode,
        updatedAt: now
      }, { merge: true });

      // Update the same lock document used by judge saves and reassignments.
      // This makes roster changes serialize against the first mark save.
      transaction.set(lockRef, {
        competitionId,
        rosterRevision: Number(lockData.rosterRevision || 0) + 1,
        rosterUpdatedAt: now,
        updatedAt: now
      }, { merge: true });

      // Write 3: Append Audit Log with distinct action and method metadata
      const auditAction = resolvedMethod === 'QR_SCAN' ? 'GREEN_ROOM_QR_CHECK_IN' : 'GREEN_ROOM_MANUAL_CHECK_IN';
      const auditEntry: FirestoreAuditLog = {
        id: auditLogRef.id,
        action: auditAction,
        actorId: operator.uid,
        actorEmail: operator.email,
        actorRole: operator.role,
        targetCollection: 'greenRoomAssignments',
        targetDocId: assignmentDocId,
        details: {
          competitionId,
          registrationId,
          codeLetter: assignedCode,
          codeIndex,
          type: finalAssignment.type,
          isManual: Boolean(manualCodeLetter),
          checkInMethod: resolvedMethod,
          qrVerified
        },
        timestamp: now
      };
      transaction.set(auditLogRef, auditEntry);
    });

    const isQrVerified = (finalAssignment as FirestoreGreenRoomAssignment | null)?.qrVerified ?? qrVerified;
    const resolvedCheckInMethod = (finalAssignment as FirestoreGreenRoomAssignment | null)?.checkInMethod ?? resolvedMethod;

    return {
      success: true,
      assignment: finalAssignment!,
      isExisting,
      checkInMethod: resolvedCheckInMethod,
      qrVerified: isQrVerified,
      message: isExisting
        ? `Contestant already checked in. Existing Code Letter: ${assignedCode}`
        : `Successfully assigned Code Letter ${assignedCode} to contestant.`
    };
  }

  /**
   * Safely reassigns a Code Letter to a contestant with mandatory reason and audit trail.
   */
  static async reassignCodeLetter(params: ReassignCodeParams): Promise<FirestoreGreenRoomAssignment> {
    const operator = await AuthService.assertAdminOrGreenRoom(params.operatorIdToken);
    const scope = params.scope ?? resolveFestivalScope(
      operator.festivalId ? { id: operator.festivalId, slug: operator.festivalSlug, isLegacyRoot: false } : null
    );
    const db = getAdminDb();
    if (!db) {
      throw new Error('Database Unavailable: Cannot reassign Code Letter.');
    }

    const { competitionId, registrationId, newCodeLetter, reason } = params;
    if (!competitionId || !registrationId || !newCodeLetter || !reason || reason.trim().length < 5) {
      throw new Error('Validation Error: competitionId, registrationId, newCodeLetter, and reason (min 5 chars) are required.');
    }

    const cleanNewCode = newCodeLetter.trim().toUpperCase();
    if (!isValidCodeLetter(cleanNewCode)) {
      throw new Error(`Validation Error: Invalid Code Letter "${newCodeLetter}". Must be A-Z or AA-ZZ.`);
    }

    await assertNoJudgeMarkingStarted(db, scope, competitionId, 'Code Letter reassignment');

    const assignmentDocId = `${competitionId}_${registrationId}`;
    const assignmentRef = getAdminFestivalDoc(db, scope, 'greenRoomAssignments', assignmentDocId);
    const counterRef = getAdminFestivalDoc(db, scope, 'greenRoomCounters', competitionId);
    const auditLogRef = getAdminFestivalDoc(db, scope, 'auditLogs', `audit-${randomUUID()}`);
    const lockRef = getAdminFestivalDoc(db, scope, 'competitionMarkingLocks', competitionId);
    const assignmentQuery = getAdminFestivalCollection(db, scope, 'greenRoomAssignments')
      .where('competitionId', '==', competitionId);
    const registrationQuery = getAdminFestivalCollection(db, scope, 'registrations')
      .where('competitionId', '==', competitionId);

    let updatedAssignment: FirestoreGreenRoomAssignment | null = null;

    await db.runTransaction(async (transaction) => {
      // All reads happen before writes. The shared lock serializes this update
      // with judge score saves and new Green Room check-ins.
      const lockDoc = await transaction.get(lockRef);
      const counterDoc = await transaction.get(counterRef);
      const assignmentDoc = await transaction.get(assignmentRef);
      const assignmentSnapshot = await transaction.get(assignmentQuery);
      const registrationSnapshot = await transaction.get(registrationQuery);

      const lockData = lockDoc.exists ? lockDoc.data() || {} : {};
      if (lockData.locked || lockData.markingStarted || lockData.finalized || lockData.reassignmentInProgress) {
        throw new Error(
          'Lock Error: Code Letter reassignment is locked. Judge marking has started or the Green Room roster has been frozen.'
        );
      }

      if (!assignmentDoc.exists) {
        throw new Error(`Not Found: No Green Room assignment found for registration "${registrationId}".`);
      }

      const roster = buildGreenRoomRosterSnapshot(
        competitionId,
        assignmentSnapshot.docs.map(doc => ({ id: doc.id, data: doc.data() as Record<string, unknown> }))
      );
      const currentData = assignmentDoc.data() as FirestoreGreenRoomAssignment;
      const currentEntry = roster.registrationToCode.get(registrationId);
      if (
        !currentEntry ||
        currentEntry.codeLetter !== String(currentData.codeLetter || '').trim().toUpperCase()
      ) {
        throw new Error('Roster Integrity Error: Target registration does not match its canonical Green Room assignment.');
      }

      const approvedRegistrationIds = new Set(
        registrationSnapshot.docs
          .filter(doc => String(doc.data().status || '').trim().toUpperCase() === 'APPROVED')
          .map(doc => doc.id)
      );
      if (!approvedRegistrationIds.has(registrationId)) {
        throw new Error('Eligibility Error: Only an approved registration can keep a Green Room Code Letter.');
      }
      const registrationById = new Map(
        registrationSnapshot.docs.map(doc => [doc.id, { ...doc.data(), id: doc.id } as Record<string, unknown>])
      );
      for (const entry of roster.entries) {
        if (!approvedRegistrationIds.has(entry.registrationId)) {
          throw new Error(
            `Roster Integrity Error: Code Letter "${entry.codeLetter}" points to a registration that is no longer approved.`
          );
        }
        const liveRegistration = registrationById.get(entry.registrationId);
        if (!liveRegistration) {
          throw new Error('Roster Integrity Error: A Green Room Code Letter has no live registration record.');
        }
        assertGreenRoomEntryMatchesRegistration(entry, liveRegistration);
      }

      const counterData = counterDoc.exists ? (counterDoc.data() as Partial<FirestoreGreenRoomCounter>) : undefined;
      const isClosedPool =
        counterData?.reportingStatus === 'REPORTING_CLOSED' ||
        counterData?.reportingStatus === 'CODES_ALLOCATED';
      const activePoolLimit = isClosedPool
        ? Math.max(Number(counterData?.reportedCount || 0), roster.entries.length)
        : approvedRegistrationIds.size;
      if (codeLetterToIndex(cleanNewCode) >= activePoolLimit) {
        throw new Error(
          `Validation Error: Code Letter "${cleanNewCode}" is outside the active A..${indexToCodeLetter(Math.max(0, activePoolLimit - 1))} pool for ${activePoolLimit} ${isClosedPool ? 'reported' : 'approved'} entries.`
        );
      }

      const oldCode = currentEntry.codeLetter;
      if (oldCode === cleanNewCode) {
        throw new Error(`Validation Error: Contestant is already assigned Code Letter "${cleanNewCode}".`);
      }

      const occupiedByOther = roster.codeToRegistration.get(cleanNewCode);
      if (occupiedByOther && occupiedByOther !== registrationId) {
        throw new Error(`Conflict Error: Code Letter "${cleanNewCode}" is already in use by another contestant.`);
      }

      const now = new Date().toISOString();
      const newIndex = codeLetterToIndex(cleanNewCode);

      updatedAssignment = {
        ...currentData,
        codeLetter: cleanNewCode,
        codeIndex: newIndex,
        reassignedFrom: oldCode,
        reassignedAt: now,
        reassignmentReason: reason.trim(),
        updatedAt: now
      };

      transaction.set(assignmentRef, updatedAssignment);

      const updatedCodes = roster.entries
        .filter(entry => entry.registrationId !== registrationId)
        .map(entry => entry.codeLetter)
        .concat(cleanNewCode)
        .sort((a, b) => codeLetterToIndex(a) - codeLetterToIndex(b));

      transaction.set(counterRef, {
        competitionId,
        assignedCodes: updatedCodes,
        totalCheckedIn: updatedCodes.length,
        lastAssignedCode: cleanNewCode,
        updatedAt: now
      }, { merge: true });

      // Increment the same versioned lock read by the Judge save transaction.
      transaction.set(lockRef, {
        competitionId,
        rosterRevision: Number(lockData.rosterRevision || 0) + 1,
        rosterUpdatedAt: now,
        updatedAt: now
      }, { merge: true });

      // Append Audit Log
      const auditEntry: FirestoreAuditLog = {
        id: auditLogRef.id,
        action: 'GREEN_ROOM_CODE_REASSIGNED',
        actorId: operator.uid,
        actorEmail: operator.email,
        actorRole: operator.role,
        targetCollection: 'greenRoomAssignments',
        targetDocId: assignmentDocId,
        details: {
          competitionId,
          registrationId,
          oldCode,
          newCode: cleanNewCode,
          reason: reason.trim()
        },
        timestamp: now
      };
      transaction.set(auditLogRef, auditEntry);

    });

    return updatedAssignment!;
  }

  /**
   * Updates stage appearance status of a checked-in contestant.
   */
  static async updateContestantStatus(params: UpdateStatusParams): Promise<FirestoreGreenRoomAssignment> {
    const operator = await AuthService.assertAdminOrGreenRoom(params.operatorIdToken);
    const scope = params.scope ?? resolveFestivalScope(
      operator.festivalId ? { id: operator.festivalId, slug: operator.festivalSlug, isLegacyRoot: false } : null
    );
    const db = getAdminDb();
    if (!db) {
      throw new Error('Database Unavailable: Cannot update contestant status.');
    }

    const { competitionId, registrationId, status } = params;
    const assignmentDocId = `${competitionId}_${registrationId}`;
    const assignmentRef = getAdminFestivalDoc(db, scope, 'greenRoomAssignments', assignmentDocId);

    const docSnap = await assignmentRef.get();
    if (!docSnap.exists) {
      throw new Error(`Not Found: Green Room assignment for registration "${registrationId}" does not exist.`);
    }

    const now = new Date().toISOString();
    await assignmentRef.update({
      status,
      updatedAt: now
    });

    const updated = (await assignmentRef.get()).data() as FirestoreGreenRoomAssignment;

    // Log status change
    await getAdminFestivalCollection(db, scope, 'auditLogs').add({
      action: 'GREEN_ROOM_STATUS_CHANGED',
      actorId: operator.uid,
      actorEmail: operator.email,
      actorRole: operator.role,
      targetCollection: 'greenRoomAssignments',
      targetDocId: assignmentDocId,
      details: {
        competitionId,
        registrationId,
        newStatus: status
      },
      timestamp: now
    });

    return updated;
  }

  /**
   * Fetches all Green Room assignments for a competition, ordered by Code Letter.
   * Access restricted to Admin & Green Room Staff.
   */
  static async getCompetitionRoster(
    competitionId: string,
    operatorIdToken: string,
    scopeOverride?: FestivalScopeTarget
  ): Promise<FirestoreGreenRoomAssignment[]> {
    const operator = await AuthService.assertAdminOrGreenRoom(operatorIdToken);
    const scope = scopeOverride ?? resolveFestivalScope(
      operator.festivalId ? { id: operator.festivalId, slug: operator.festivalSlug, isLegacyRoot: false } : null
    );
    const db = getAdminDb();
    if (!db) return [];

    const [snap, registrationsSnapshot] = await Promise.all([
      getAdminFestivalCollection(db, scope, 'greenRoomAssignments')
        .where('competitionId', '==', competitionId)
        .get(),
      getAdminFestivalCollection(db, scope, 'registrations')
        .where('competitionId', '==', competitionId)
        .get()
    ]);

    const liveApprovedRegIds = new Set(
      registrationsSnapshot.docs
        .filter(doc => String(doc.data().status || '').trim().toUpperCase() === 'APPROVED')
        .map(doc => doc.id)
    );

    // Never surface orphaned assignments whose registration was deleted or revoked.
    const assignments = snap.docs
      .map(doc => doc.data() as FirestoreGreenRoomAssignment)
      .filter(assignment => liveApprovedRegIds.has(assignment.registrationId));
    assignments.sort((a, b) => (a.codeIndex ?? 0) - (b.codeIndex ?? 0));
    return assignments;
  }

  /**
   * Server helper for Judge scoring resolution:
   * Resolves anonymous Code Letters for a competition to actual registration IDs.
   * Does NOT return participant names or teams to maintain server-side isolation.
   */
  static async resolveCodeLettersToRegistrations(
    competitionId: string,
    scope: FestivalScopeTarget = resolveFestivalScope(null)
  ): Promise<Map<string, string>> {
    const db = getAdminDb();
    if (!db) return new Map();

    const [snap, registrationsSnapshot] = await Promise.all([
      getAdminFestivalCollection(db, scope, 'greenRoomAssignments')
        .where('competitionId', '==', competitionId)
        .get(),
      getAdminFestivalCollection(db, scope, 'registrations')
        .where('competitionId', '==', competitionId)
        .get()
    ]);

    const roster = buildGreenRoomRosterSnapshot(
      competitionId,
      snap.docs.map(doc => ({ id: doc.id, data: doc.data() as Record<string, unknown> }))
    );
    const registrationById = new Map(
      registrationsSnapshot.docs.map(doc => [doc.id, { ...doc.data(), id: doc.id } as Record<string, unknown>])
    );
    for (const entry of roster.entries) {
      const liveRegistration = registrationById.get(entry.registrationId);
      if (!liveRegistration || String(liveRegistration.status || '').trim().toUpperCase() !== 'APPROVED') {
        throw new Error('Roster Integrity Error: Code Letter does not resolve to a current approved registration.');
      }
      assertGreenRoomEntryMatchesRegistration(entry, liveRegistration);
    }
    return roster.codeToRegistration;
  }

  /**
   * Loads the Two-Stage Green Room desk state for a competition (phase, locked pool count,
   * Stage 1 attendance reports, Stage 2 assigned code letters, and judge lock status).
   */
  static async getTwoStageDeskState(params: {
    competitionId: string;
    operatorIdToken: string;
    scope?: FestivalScopeTarget;
  }): Promise<TwoStageDeskState> {
    const operator = await AuthService.assertAdminOrGreenRoom(params.operatorIdToken);
    const scope = params.scope ?? resolveFestivalScope(
      operator.festivalId ? { id: operator.festivalId, slug: operator.festivalSlug, isLegacyRoot: false } : null
    );
    const db = getAdminDb();
    if (!db) {
      return {
        competitionId: params.competitionId,
        reportingStatus: 'OPEN',
        reportedCount: 0,
        poolLetters: [],
        reports: [],
        assignments: [],
        judgeMarkingStarted: false,
      };
    }

    const { competitionId } = params;
    const [counterDoc, reportsSnap, assignmentsSnap, registrationsSnap, judgeLock] = await Promise.all([
      getAdminFestivalDoc(db, scope, 'greenRoomCounters', competitionId).get(),
      getAdminFestivalCollection(db, scope, 'greenRoomReports').where('competitionId', '==', competitionId).get(),
      getAdminFestivalCollection(db, scope, 'greenRoomAssignments').where('competitionId', '==', competitionId).get(),
      getAdminFestivalCollection(db, scope, 'registrations').where('competitionId', '==', competitionId).get(),
      inspectCompetitionJudgeLock(db, scope, competitionId),
    ]);

    const liveApprovedRegIds = new Set(
      registrationsSnap.docs
        .filter(doc => String(doc.data().status || '').trim().toUpperCase() === 'APPROVED')
        .map(doc => doc.id)
    );

    const reports = reportsSnap.docs
      .map(doc => doc.data() as FirestoreGreenRoomReport)
      .filter(report => liveApprovedRegIds.has(report.registrationId))
      .sort((a, b) => a.reportedAt.localeCompare(b.reportedAt));

    const assignments = assignmentsSnap.docs
      .map(doc => doc.data() as FirestoreGreenRoomAssignment)
      .filter(assignment => liveApprovedRegIds.has(assignment.registrationId))
      .sort((a, b) => (a.codeIndex ?? 0) - (b.codeIndex ?? 0));

    const counterData = counterDoc.exists ? (counterDoc.data() as Partial<FirestoreGreenRoomCounter>) : undefined;
    const { reportingStatus, reportedCount } = buildEffectiveDeskStatus(counterData, reports.length, assignments.length);
    const poolLetters = reportedCount > 0
      ? Array.from({ length: reportedCount }, (_, idx) => indexToCodeLetter(idx))
      : [];

    return {
      competitionId,
      reportingStatus,
      reportedCount,
      poolLetters,
      reports,
      assignments,
      judgeMarkingStarted: judgeLock.started,
      judgeLockReason: judgeLock.reason,
    };
  }

  /**
   * Stage 1: Record or undo a contestant's Green Room attendance report (NO Code Letter assigned yet).
   * Supports Camera QR verification or checklist toggle.
   */
  static async toggleParticipantReport(params: ToggleParticipantReportParams): Promise<ToggleParticipantReportResult> {
    const operator = await AuthService.assertAdminOrGreenRoom(params.operatorIdToken);
    const scope = params.scope ?? resolveFestivalScope(
      operator.festivalId ? { id: operator.festivalId, slug: operator.festivalSlug, isLegacyRoot: false } : null
    );
    const db = getAdminDb();
    if (!db) {
      throw new Error('Database Unavailable: Cannot update Green Room reporting attendance.');
    }

    const { competitionId, participantIdentifier } = params;
    if (!competitionId || !participantIdentifier) {
      throw new Error('Validation Error: competitionId and participantIdentifier are required.');
    }

    const compDoc = await getAdminFestivalDoc(db, scope, 'competitions', competitionId).get();
    if (!compDoc.exists) {
      throw new Error(`Validation Error: Competition "${competitionId}" not found.`);
    }
    const compData = compDoc.data()!;

    const { resolvedMethod, qrVerified, candidateIdentifiers } = resolveParticipantLookup(
      participantIdentifier,
      params.method === 'QR_SCAN' ? 'QR_SCAN' : 'MANUAL_LOOKUP'
    );
    const reportMethod: 'QR_SCAN' | 'CHECKLIST' = resolvedMethod === 'QR_SCAN' ? 'QR_SCAN' : 'CHECKLIST';

    const { registrationId, regData } = await resolveApprovedRegistrationForCompetition({
      db,
      scope,
      competitionId,
      compName: String(compData.name || ''),
      participantIdentifier,
      candidateIdentifiers,
    });

    const docId = `${competitionId}_${registrationId}`;
    const reportRef = getAdminFestivalDoc(db, scope, 'greenRoomReports', docId);
    const assignmentRef = getAdminFestivalDoc(db, scope, 'greenRoomAssignments', docId);
    const counterRef = getAdminFestivalDoc(db, scope, 'greenRoomCounters', competitionId);
    const lockRef = getAdminFestivalDoc(db, scope, 'competitionMarkingLocks', competitionId);
    const reportsQuery = getAdminFestivalCollection(db, scope, 'greenRoomReports')
      .where('competitionId', '==', competitionId);
    const registrationsQuery = getAdminFestivalCollection(db, scope, 'registrations')
      .where('competitionId', '==', competitionId);
    const auditLogRef = getAdminFestivalDoc(db, scope, 'auditLogs', `audit-${randomUUID()}`);

    let reported = false;
    let isExisting = false;
    let savedReport: FirestoreGreenRoomReport | null = null;
    let nextReportedCount = 0;

    await db.runTransaction(async (transaction) => {
      const [lockDoc, counterDoc, reportDoc, assignmentDoc, reportsSnap, regsSnap] = await Promise.all([
        transaction.get(lockRef),
        transaction.get(counterRef),
        transaction.get(reportRef),
        transaction.get(assignmentRef),
        transaction.get(reportsQuery),
        transaction.get(registrationsQuery),
      ]);

      const lockData = lockDoc.exists ? lockDoc.data() || {} : {};
      if (lockData.locked || lockData.markingStarted || lockData.finalized) {
        throw new Error('Lock Error: Stage 1 reporting is locked because judge marking has started.');
      }

      const counterData = counterDoc.exists ? (counterDoc.data() as Partial<FirestoreGreenRoomCounter>) : undefined;
      if (counterData?.reportingStatus === 'REPORTING_CLOSED' || counterData?.reportingStatus === 'CODES_ALLOCATED') {
        throw new Error(
          'Conflict Error: Stage 1 reporting is closed for this competition. Use Late Arrival (Option A) or Reopen Reporting.'
        );
      }

      const currentRegDoc = regsSnap.docs.find(doc => doc.id === registrationId);
      if (!currentRegDoc || String(currentRegDoc.data().status || '').trim().toUpperCase() !== 'APPROVED') {
        throw new Error('Eligibility Error: Registration is no longer approved for this competition.');
      }
      const liveRegData = currentRegDoc.data();

      const approvedIds = new Set(
        regsSnap.docs
          .filter(doc => String(doc.data().status || '').trim().toUpperCase() === 'APPROVED')
          .map(doc => doc.id)
      );
      const liveReportedIds = new Set(
        reportsSnap.docs
          .map(doc => String(doc.data().registrationId || '').trim())
          .filter(regId => approvedIds.has(regId))
      );

      const requestedAction = params.action ?? (reportMethod === 'QR_SCAN' ? 'REPORT' : 'TOGGLE');
      const shouldMarkReported =
        requestedAction === 'REPORT'
          ? true
          : requestedAction === 'UNDO'
            ? false
            : !reportDoc.exists;

      if (!shouldMarkReported && assignmentDoc.exists) {
        throw new Error('Conflict Error: Cannot undo reporting because this contestant already has an assigned Code Letter.');
      }

      const now = new Date().toISOString();

      if (shouldMarkReported) {
        if (reportDoc.exists) {
          isExisting = true;
          reported = true;
          savedReport = reportDoc.data() as FirestoreGreenRoomReport;
          nextReportedCount = liveReportedIds.size;
          return;
        }

        savedReport = buildReportFromRegistration({
          competitionId,
          compData,
          registrationId,
          regData: liveRegData || regData,
          operator,
          reportMethod,
          qrVerified,
          now,
        });
        reported = true;
        liveReportedIds.add(registrationId);
        nextReportedCount = liveReportedIds.size;

        transaction.set(reportRef, savedReport);
        transaction.set(counterRef, {
          competitionId,
          reportingStatus: 'OPEN',
          reportedCount: nextReportedCount,
          updatedAt: now,
        }, { merge: true });
        transaction.set(auditLogRef, {
          id: auditLogRef.id,
          action: reportMethod === 'QR_SCAN' ? 'GREEN_ROOM_QR_REPORTED' : 'GREEN_ROOM_MANUAL_REPORTED',
          actorId: operator.uid,
          actorEmail: operator.email,
          actorRole: operator.role,
          targetCollection: 'greenRoomReports',
          targetDocId: docId,
          details: { competitionId, registrationId, reportMethod, qrVerified, reportedCount: nextReportedCount },
          timestamp: now,
        } satisfies FirestoreAuditLog);
      } else {
        reported = false;
        savedReport = null;
        liveReportedIds.delete(registrationId);
        nextReportedCount = liveReportedIds.size;

        if (reportDoc.exists) {
          transaction.delete(reportRef);
        }
        transaction.set(counterRef, {
          competitionId,
          reportingStatus: 'OPEN',
          reportedCount: nextReportedCount,
          updatedAt: now,
        }, { merge: true });
        transaction.set(auditLogRef, {
          id: auditLogRef.id,
          action: 'GREEN_ROOM_REPORT_UNDONE',
          actorId: operator.uid,
          actorEmail: operator.email,
          actorRole: operator.role,
          targetCollection: 'greenRoomReports',
          targetDocId: docId,
          details: { competitionId, registrationId, reportedCount: nextReportedCount },
          timestamp: now,
        } satisfies FirestoreAuditLog);
      }
    });

    return {
      success: true,
      reported,
      isExisting,
      registrationId,
      report: savedReport,
      reportingStatus: 'OPEN',
      reportedCount: nextReportedCount,
      message: reported
        ? (isExisting ? 'Contestant is already marked Reported.' : 'Contestant marked Reported in Stage 1.')
        : 'Contestant reporting mark removed.',
    };
  }

  /**
   * Stage 1 -> Stage 2 transition: Finishes reporting and locks the Code Letter pool
   * strictly to A..indexToCodeLetter(reportedCount - 1) so zero letters are skipped.
   */
  static async finishReportingAndLockPool(params: {
    competitionId: string;
    operatorIdToken: string;
    scope?: FestivalScopeTarget;
  }): Promise<FinishReportingResult> {
    const operator = await AuthService.assertAdminOrGreenRoom(params.operatorIdToken);
    const scope = params.scope ?? resolveFestivalScope(
      operator.festivalId ? { id: operator.festivalId, slug: operator.festivalSlug, isLegacyRoot: false } : null
    );
    const db = getAdminDb();
    if (!db) {
      throw new Error('Database Unavailable: Cannot lock Stage 1 reporting pool.');
    }

    const { competitionId } = params;
    await assertNoJudgeMarkingStarted(db, scope, competitionId, 'Finishing Green Room reporting');

    const counterRef = getAdminFestivalDoc(db, scope, 'greenRoomCounters', competitionId);
    const lockRef = getAdminFestivalDoc(db, scope, 'competitionMarkingLocks', competitionId);
    const reportsQuery = getAdminFestivalCollection(db, scope, 'greenRoomReports')
      .where('competitionId', '==', competitionId);
    const assignmentsQuery = getAdminFestivalCollection(db, scope, 'greenRoomAssignments')
      .where('competitionId', '==', competitionId);
    const regsQuery = getAdminFestivalCollection(db, scope, 'registrations')
      .where('competitionId', '==', competitionId);
    const auditLogRef = getAdminFestivalDoc(db, scope, 'auditLogs', `audit-${randomUUID()}`);

    let finalStatus: GreenRoomReportingStatus = 'REPORTING_CLOSED';
    let finalReportedCount = 0;

    await db.runTransaction(async (transaction) => {
      const [lockDoc, counterDoc, reportsSnap, assignmentsSnap, regsSnap] = await Promise.all([
        transaction.get(lockRef),
        transaction.get(counterRef),
        transaction.get(reportsQuery),
        transaction.get(assignmentsQuery),
        transaction.get(regsQuery),
      ]);

      const lockData = lockDoc.exists ? lockDoc.data() || {} : {};
      if (lockData.locked || lockData.markingStarted || lockData.finalized) {
        throw new Error('Lock Error: Reporting cannot be locked after judge marking has started.');
      }

      const approvedIds = new Set(
        regsSnap.docs
          .filter(doc => String(doc.data().status || '').trim().toUpperCase() === 'APPROVED')
          .map(doc => doc.id)
      );
      const liveReports = reportsSnap.docs.filter(doc => approvedIds.has(String(doc.data().registrationId || '').trim()));
      const liveAssignments = assignmentsSnap.docs.filter(doc => approvedIds.has(String(doc.data().registrationId || '').trim()));

      const counterData = counterDoc.exists ? (counterDoc.data() as Partial<FirestoreGreenRoomCounter>) : undefined;
      if (counterData?.reportingStatus === 'REPORTING_CLOSED' || counterData?.reportingStatus === 'CODES_ALLOCATED') {
        const effective = buildEffectiveDeskStatus(counterData, liveReports.length, liveAssignments.length);
        finalStatus = effective.reportingStatus;
        finalReportedCount = effective.reportedCount;
        return;
      }

      const reportedRegIds = new Set<string>([
        ...liveReports.map(doc => String(doc.data().registrationId || '').trim()),
        ...liveAssignments.map(doc => String(doc.data().registrationId || '').trim()),
      ]);
      if (reportedRegIds.size < 1) {
        throw new Error('Validation Error: Mark at least one contestant as Reported before finishing Stage 1 reporting.');
      }

      finalReportedCount = reportedRegIds.size;
      finalStatus = liveAssignments.length >= finalReportedCount ? 'CODES_ALLOCATED' : 'REPORTING_CLOSED';
      const now = new Date().toISOString();

      transaction.set(counterRef, {
        competitionId,
        reportingStatus: finalStatus,
        reportedCount: finalReportedCount,
        reportingClosedAt: now,
        reportingClosedBy: operator.uid,
        updatedAt: now,
      }, { merge: true });

      transaction.set(auditLogRef, {
        id: auditLogRef.id,
        action: 'GREEN_ROOM_REPORTING_FINISHED',
        actorId: operator.uid,
        actorEmail: operator.email,
        actorRole: operator.role,
        targetCollection: 'greenRoomCounters',
        targetDocId: competitionId,
        details: {
          competitionId,
          reportedCount: finalReportedCount,
          poolRange: `A..${indexToCodeLetter(finalReportedCount - 1)}`,
        },
        timestamp: now,
      } satisfies FirestoreAuditLog);
    });

    const poolRangeLabel = finalReportedCount > 0 ? `A..${indexToCodeLetter(finalReportedCount - 1)}` : '—';
    return {
      success: true,
      competitionId,
      reportingStatus: finalStatus,
      reportedCount: finalReportedCount,
      poolRangeLabel,
      message: `Reporting locked for ${finalReportedCount} contestant(s). Active Code Letter pool: ${poolRangeLabel}.`,
    };
  }

  /**
   * Stage 2 (Mode A): Batch Fisher-Yates random shuffle assigning zero-gap Code Letters A..N
   * to all remaining reported contestants atomically.
   */
  static async allocateAllReportedCodeLetters(params: {
    competitionId: string;
    operatorIdToken: string;
    scope?: FestivalScopeTarget;
  }): Promise<BatchAllocateResult> {
    const operator = await AuthService.assertAdminOrGreenRoom(params.operatorIdToken);
    const scope = params.scope ?? resolveFestivalScope(
      operator.festivalId ? { id: operator.festivalId, slug: operator.festivalSlug, isLegacyRoot: false } : null
    );
    const db = getAdminDb();
    if (!db) {
      throw new Error('Database Unavailable: Cannot allocate Code Letters.');
    }

    const { competitionId } = params;
    const compDoc = await getAdminFestivalDoc(db, scope, 'competitions', competitionId).get();
    if (!compDoc.exists) {
      throw new Error(`Validation Error: Competition "${competitionId}" not found.`);
    }
    const compData = compDoc.data()!;

    await assertNoJudgeMarkingStarted(db, scope, competitionId, 'Batch Code Letter allocation');

    const counterRef = getAdminFestivalDoc(db, scope, 'greenRoomCounters', competitionId);
    const lockRef = getAdminFestivalDoc(db, scope, 'competitionMarkingLocks', competitionId);
    const reportsQuery = getAdminFestivalCollection(db, scope, 'greenRoomReports')
      .where('competitionId', '==', competitionId);
    const assignmentsQuery = getAdminFestivalCollection(db, scope, 'greenRoomAssignments')
      .where('competitionId', '==', competitionId);
    const regsQuery = getAdminFestivalCollection(db, scope, 'registrations')
      .where('competitionId', '==', competitionId);
    const auditLogRef = getAdminFestivalDoc(db, scope, 'auditLogs', `audit-${randomUUID()}`);

    let finalAssignments: FirestoreGreenRoomAssignment[] = [];
    let finalReportedCount = 0;
    let newlyAssignedCount = 0;

    await db.runTransaction(async (transaction) => {
      const [lockDoc, counterDoc, reportsSnap, assignmentsSnap, regsSnap] = await Promise.all([
        transaction.get(lockRef),
        transaction.get(counterRef),
        transaction.get(reportsQuery),
        transaction.get(assignmentsQuery),
        transaction.get(regsQuery),
      ]);

      const lockData = lockDoc.exists ? lockDoc.data() || {} : {};
      if (lockData.locked || lockData.markingStarted || lockData.finalized || lockData.reassignmentInProgress) {
        throw new Error('Lock Error: Batch Code Letter allocation is locked because judge marking has started.');
      }

      const counterData = counterDoc.exists ? (counterDoc.data() as Partial<FirestoreGreenRoomCounter>) : undefined;
      if (counterData?.reportingStatus !== 'REPORTING_CLOSED' && counterData?.reportingStatus !== 'CODES_ALLOCATED') {
        throw new Error('Validation Error: Click "Finish Reporting & Lock Pool" before assigning Stage 2 Code Letters.');
      }

      const registrationById = new Map(
        regsSnap.docs.map(doc => [doc.id, { ...doc.data(), id: doc.id } as Record<string, unknown>])
      );
      const approvedIds = new Set(
        regsSnap.docs
          .filter(doc => String(doc.data().status || '').trim().toUpperCase() === 'APPROVED')
          .map(doc => doc.id)
      );

      const liveAssignmentDocs = assignmentsSnap.docs.filter(doc =>
        approvedIds.has(String(doc.data().registrationId || '').trim())
      );
      const roster = buildGreenRoomRosterSnapshot(
        competitionId,
        liveAssignmentDocs.map(doc => ({ id: doc.id, data: doc.data() as Record<string, unknown> }))
      );
      for (const entry of roster.entries) {
        const liveRegistration = registrationById.get(entry.registrationId);
        if (!liveRegistration || !approvedIds.has(entry.registrationId)) {
          throw new Error(`Roster Integrity Error: Code Letter "${entry.codeLetter}" points to a non-approved registration.`);
        }
        assertGreenRoomEntryMatchesRegistration(entry, liveRegistration);
      }

      const liveReports = reportsSnap.docs
        .map(doc => doc.data() as FirestoreGreenRoomReport)
        .filter(report => approvedIds.has(report.registrationId))
        .sort((a, b) => a.reportedAt.localeCompare(b.reportedAt) || a.registrationId.localeCompare(b.registrationId));

      if (liveReports.length === 0) {
        throw new Error('Validation Error: No reported contestants are available for Code Letter allocation.');
      }

      const existingAssignments = liveAssignmentDocs.map(doc => doc.data() as FirestoreGreenRoomAssignment);
      const assignedRegIds = new Set(existingAssignments.map(item => item.registrationId));
      const pendingReports = liveReports.filter(report => !assignedRegIds.has(report.registrationId));
      const existingCodes = roster.entries.map(entry => entry.codeLetter);

      finalReportedCount = Math.max(
        Number(counterData?.reportedCount || 0),
        liveReports.length,
        existingAssignments.length
      );

      const now = new Date().toISOString();
      if (pendingReports.length === 0) {
        finalAssignments = [...existingAssignments].sort((a, b) => (a.codeIndex ?? 0) - (b.codeIndex ?? 0));
        if (counterData?.reportingStatus !== 'CODES_ALLOCATED') {
          transaction.set(counterRef, {
            competitionId,
            reportingStatus: 'CODES_ALLOCATED',
            reportedCount: finalReportedCount,
            codesAllocatedAt: now,
            updatedAt: now,
          }, { merge: true });
        }
        return;
      }

      const shuffledCodes = allocateBatchRandomCodeLetters(pendingReports.length, existingCodes, finalReportedCount);
      const createdAssignments: FirestoreGreenRoomAssignment[] = [];

      pendingReports.forEach((report, idx) => {
        const regData = registrationById.get(report.registrationId);
        if (!regData) {
          throw new Error(`Eligibility Error: Reported registration "${report.registrationId}" was not found.`);
        }
        const assignedCode = shuffledCodes[idx];
        const assignment = buildAssignmentFromRegistration({
          competitionId,
          compData,
          registrationId: report.registrationId,
          regData,
          assignedCode,
          operator,
          checkInMethod: report.reportMethod === 'QR_SCAN' ? 'QR_SCAN' : 'MANUAL_LOOKUP',
          qrVerified: Boolean(report.qrVerified),
          now,
        });
        const assignmentRef = getAdminFestivalDoc(db, scope, 'greenRoomAssignments', assignment.id);
        transaction.set(assignmentRef, assignment);
        createdAssignments.push(assignment);
      });

      newlyAssignedCount = createdAssignments.length;
      finalAssignments = [...existingAssignments, ...createdAssignments].sort((a, b) => (a.codeIndex ?? 0) - (b.codeIndex ?? 0));
      const allCodesSorted = finalAssignments.map(item => item.codeLetter);

      transaction.set(counterRef, {
        competitionId,
        reportingStatus: 'CODES_ALLOCATED',
        reportedCount: finalReportedCount,
        assignedCodes: allCodesSorted,
        totalCheckedIn: allCodesSorted.length,
        lastAssignedCode: allCodesSorted[allCodesSorted.length - 1] || '',
        codesAllocatedAt: now,
        updatedAt: now,
      }, { merge: true });

      transaction.set(lockRef, {
        competitionId,
        rosterRevision: Number(lockData.rosterRevision || 0) + 1,
        rosterUpdatedAt: now,
        updatedAt: now,
      }, { merge: true });

      transaction.set(auditLogRef, {
        id: auditLogRef.id,
        action: 'GREEN_ROOM_BATCH_CODES_ALLOCATED',
        actorId: operator.uid,
        actorEmail: operator.email,
        actorRole: operator.role,
        targetCollection: 'greenRoomAssignments',
        targetDocId: competitionId,
        details: {
          competitionId,
          reportedCount: finalReportedCount,
          newlyAssignedCount,
          poolRange: `A..${indexToCodeLetter(finalReportedCount - 1)}`,
        },
        timestamp: now,
      } satisfies FirestoreAuditLog);
    });

    return {
      success: true,
      competitionId,
      reportingStatus: 'CODES_ALLOCATED',
      reportedCount: finalReportedCount,
      assignedCount: finalAssignments.length,
      newlyAssignedCount,
      assignments: finalAssignments,
      message: newlyAssignedCount > 0
        ? `Randomly allocated ${newlyAssignedCount} Code Letter(s) across A..${indexToCodeLetter(Math.max(0, finalReportedCount - 1))}.`
        : `All ${finalAssignments.length} reported contestant(s) already have Code Letters.`,
    };
  }

  /**
   * Stage 2 (Mode B): Individual Spin Wheel allocation drawing randomly from the exact
   * locked 0..reportedCount-1 pool for one reported contestant.
   */
  static async allocateSingleReportedCodeLetter(params: {
    competitionId: string;
    registrationId: string;
    operatorIdToken: string;
    scope?: FestivalScopeTarget;
  }): Promise<SingleAllocateResult> {
    const operator = await AuthService.assertAdminOrGreenRoom(params.operatorIdToken);
    const scope = params.scope ?? resolveFestivalScope(
      operator.festivalId ? { id: operator.festivalId, slug: operator.festivalSlug, isLegacyRoot: false } : null
    );
    const db = getAdminDb();
    if (!db) {
      throw new Error('Database Unavailable: Cannot allocate Spin Wheel Code Letter.');
    }

    const { competitionId, registrationId } = params;
    if (!competitionId || !registrationId) {
      throw new Error('Validation Error: competitionId and registrationId are required.');
    }

    const compDoc = await getAdminFestivalDoc(db, scope, 'competitions', competitionId).get();
    if (!compDoc.exists) {
      throw new Error(`Validation Error: Competition "${competitionId}" not found.`);
    }
    const compData = compDoc.data()!;

    await assertNoJudgeMarkingStarted(db, scope, competitionId, 'Stage 2 Code Letter allocation');

    const docId = `${competitionId}_${registrationId}`;
    const reportRef = getAdminFestivalDoc(db, scope, 'greenRoomReports', docId);
    const assignmentRef = getAdminFestivalDoc(db, scope, 'greenRoomAssignments', docId);
    const counterRef = getAdminFestivalDoc(db, scope, 'greenRoomCounters', competitionId);
    const lockRef = getAdminFestivalDoc(db, scope, 'competitionMarkingLocks', competitionId);
    const reportsQuery = getAdminFestivalCollection(db, scope, 'greenRoomReports')
      .where('competitionId', '==', competitionId);
    const assignmentsQuery = getAdminFestivalCollection(db, scope, 'greenRoomAssignments')
      .where('competitionId', '==', competitionId);
    const regsQuery = getAdminFestivalCollection(db, scope, 'registrations')
      .where('competitionId', '==', competitionId);
    const auditLogRef = getAdminFestivalDoc(db, scope, 'auditLogs', `audit-${randomUUID()}`);

    let finalAssignment: FirestoreGreenRoomAssignment | null = null;
    let isExisting = false;
    let finalStatus: GreenRoomReportingStatus = 'REPORTING_CLOSED';
    let finalReportedCount = 0;

    await db.runTransaction(async (transaction) => {
      const [lockDoc, counterDoc, reportDoc, assignmentDoc, reportsSnap, assignmentsSnap, regsSnap] = await Promise.all([
        transaction.get(lockRef),
        transaction.get(counterRef),
        transaction.get(reportRef),
        transaction.get(assignmentRef),
        transaction.get(reportsQuery),
        transaction.get(assignmentsQuery),
        transaction.get(regsQuery),
      ]);

      const lockData = lockDoc.exists ? lockDoc.data() || {} : {};
      if (lockData.locked || lockData.markingStarted || lockData.finalized || lockData.reassignmentInProgress) {
        throw new Error('Lock Error: Code Letter allocation is locked because judge marking has started.');
      }

      const counterData = counterDoc.exists ? (counterDoc.data() as Partial<FirestoreGreenRoomCounter>) : undefined;
      if (counterData?.reportingStatus !== 'REPORTING_CLOSED' && counterData?.reportingStatus !== 'CODES_ALLOCATED') {
        throw new Error('Validation Error: Finish Stage 1 Reporting & Lock Pool before spinning for Code Letters.');
      }

      const registrationById = new Map(
        regsSnap.docs.map(doc => [doc.id, { ...doc.data(), id: doc.id } as Record<string, unknown>])
      );
      const approvedIds = new Set(
        regsSnap.docs
          .filter(doc => String(doc.data().status || '').trim().toUpperCase() === 'APPROVED')
          .map(doc => doc.id)
      );

      if (!approvedIds.has(registrationId)) {
        throw new Error('Eligibility Error: Registration is not approved for this competition.');
      }
      const liveRegData = registrationById.get(registrationId)!;

      const liveAssignmentDocs = assignmentsSnap.docs.filter(doc =>
        approvedIds.has(String(doc.data().registrationId || '').trim())
      );
      const roster = buildGreenRoomRosterSnapshot(
        competitionId,
        liveAssignmentDocs.map(doc => ({ id: doc.id, data: doc.data() as Record<string, unknown> }))
      );
      for (const entry of roster.entries) {
        const reg = registrationById.get(entry.registrationId);
        if (!reg || !approvedIds.has(entry.registrationId)) {
          throw new Error(`Roster Integrity Error: Code Letter "${entry.codeLetter}" points to a non-approved registration.`);
        }
        assertGreenRoomEntryMatchesRegistration(entry, reg);
      }

      const liveReports = reportsSnap.docs
        .map(doc => doc.data() as FirestoreGreenRoomReport)
        .filter(report => approvedIds.has(report.registrationId));

      finalReportedCount = Math.max(
        Number(counterData?.reportedCount || 0),
        liveReports.length,
        roster.entries.length
      );

      if (assignmentDoc.exists) {
        isExisting = true;
        finalAssignment = assignmentDoc.data() as FirestoreGreenRoomAssignment;
        finalStatus = buildEffectiveDeskStatus(counterData, liveReports.length, roster.entries.length).reportingStatus;
        return;
      }

      if (!reportDoc.exists) {
        throw new Error('Eligibility Error: Contestant was not marked Reported in Stage 1. Use Admit Late Arrival (Option A) instead.');
      }

      const reportData = reportDoc.data() as FirestoreGreenRoomReport;
      const assignedCodes = roster.entries.map(entry => entry.codeLetter);
      const assignedCode = getRandomAvailableCodeLetter(assignedCodes, finalReportedCount);
      const now = new Date().toISOString();

      finalAssignment = buildAssignmentFromRegistration({
        competitionId,
        compData,
        registrationId,
        regData: liveRegData,
        assignedCode,
        operator,
        checkInMethod: reportData.reportMethod === 'QR_SCAN' ? 'QR_SCAN' : 'MANUAL_LOOKUP',
        qrVerified: Boolean(reportData.qrVerified),
        now,
      });

      const updatedCodes = [...assignedCodes, assignedCode].sort((a, b) => codeLetterToIndex(a) - codeLetterToIndex(b));
      finalStatus = updatedCodes.length >= finalReportedCount ? 'CODES_ALLOCATED' : 'REPORTING_CLOSED';

      transaction.set(assignmentRef, finalAssignment);
      transaction.set(counterRef, {
        competitionId,
        reportingStatus: finalStatus,
        reportedCount: finalReportedCount,
        assignedCodes: updatedCodes,
        totalCheckedIn: updatedCodes.length,
        lastAssignedCode: assignedCode,
        ...(finalStatus === 'CODES_ALLOCATED' ? { codesAllocatedAt: now } : {}),
        updatedAt: now,
      }, { merge: true });

      transaction.set(lockRef, {
        competitionId,
        rosterRevision: Number(lockData.rosterRevision || 0) + 1,
        rosterUpdatedAt: now,
        updatedAt: now,
      }, { merge: true });

      transaction.set(auditLogRef, {
        id: auditLogRef.id,
        action: 'GREEN_ROOM_SPIN_WHEEL_CODE_ALLOCATED',
        actorId: operator.uid,
        actorEmail: operator.email,
        actorRole: operator.role,
        targetCollection: 'greenRoomAssignments',
        targetDocId: docId,
        details: {
          competitionId,
          registrationId,
          codeLetter: assignedCode,
          poolSize: finalReportedCount,
        },
        timestamp: now,
      } satisfies FirestoreAuditLog);
    });

    return {
      success: true,
      assignment: finalAssignment!,
      isExisting,
      reportingStatus: finalStatus,
      reportedCount: finalReportedCount,
      message: isExisting
        ? `Original Code Letter ${finalAssignment!.codeLetter} retained.`
        : `Assigned Code Letter ${finalAssignment!.codeLetter} from the A..${indexToCodeLetter(Math.max(0, finalReportedCount - 1))} pool.`,
    };
  }

  /**
   * Stage 2 (Option A Late Arrival): Admits an unreported contestant after reporting closes
   * (strictly before Judge draft/final marking begins), records their Stage 1 report,
   * and assigns the exact next contiguous Code Letter (N+1, e.g. I after A..H) without
   * altering existing slips.
   */
  static async admitLateArrivalAndAssignNextCode(params: {
    competitionId: string;
    participantIdentifier: string;
    operatorIdToken: string;
    scope?: FestivalScopeTarget;
  }): Promise<LateArrivalResult> {
    const operator = await AuthService.assertAdminOrGreenRoom(params.operatorIdToken);
    const scope = params.scope ?? resolveFestivalScope(
      operator.festivalId ? { id: operator.festivalId, slug: operator.festivalSlug, isLegacyRoot: false } : null
    );
    const db = getAdminDb();
    if (!db) {
      throw new Error('Database Unavailable: Cannot process late arrival admission.');
    }

    const { competitionId, participantIdentifier } = params;
    if (!competitionId || !participantIdentifier) {
      throw new Error('Validation Error: competitionId and participantIdentifier are required.');
    }

    const compDoc = await getAdminFestivalDoc(db, scope, 'competitions', competitionId).get();
    if (!compDoc.exists) {
      throw new Error(`Validation Error: Competition "${competitionId}" not found.`);
    }
    const compData = compDoc.data()!;

    await assertNoJudgeMarkingStarted(db, scope, competitionId, 'Late arrival admission');

    const { resolvedMethod, qrVerified, candidateIdentifiers } = resolveParticipantLookup(participantIdentifier);
    const { registrationId } = await resolveApprovedRegistrationForCompetition({
      db,
      scope,
      competitionId,
      compName: String(compData.name || ''),
      participantIdentifier,
      candidateIdentifiers,
    });

    const docId = `${competitionId}_${registrationId}`;
    const reportRef = getAdminFestivalDoc(db, scope, 'greenRoomReports', docId);
    const assignmentRef = getAdminFestivalDoc(db, scope, 'greenRoomAssignments', docId);
    const counterRef = getAdminFestivalDoc(db, scope, 'greenRoomCounters', competitionId);
    const lockRef = getAdminFestivalDoc(db, scope, 'competitionMarkingLocks', competitionId);
    const reportsQuery = getAdminFestivalCollection(db, scope, 'greenRoomReports')
      .where('competitionId', '==', competitionId);
    const assignmentsQuery = getAdminFestivalCollection(db, scope, 'greenRoomAssignments')
      .where('competitionId', '==', competitionId);
    const regsQuery = getAdminFestivalCollection(db, scope, 'registrations')
      .where('competitionId', '==', competitionId);
    const auditLogRef = getAdminFestivalDoc(db, scope, 'auditLogs', `audit-${randomUUID()}`);

    let finalAssignment: FirestoreGreenRoomAssignment | null = null;
    let finalReport: FirestoreGreenRoomReport | null = null;
    let isExisting = false;
    let finalStatus: GreenRoomReportingStatus = 'CODES_ALLOCATED';
    let finalReportedCount = 0;

    await db.runTransaction(async (transaction) => {
      const [lockDoc, counterDoc, reportDoc, assignmentDoc, reportsSnap, assignmentsSnap, regsSnap] = await Promise.all([
        transaction.get(lockRef),
        transaction.get(counterRef),
        transaction.get(reportRef),
        transaction.get(assignmentRef),
        transaction.get(reportsQuery),
        transaction.get(assignmentsQuery),
        transaction.get(regsQuery),
      ]);

      const lockData = lockDoc.exists ? lockDoc.data() || {} : {};
      if (lockData.locked || lockData.markingStarted || lockData.finalized || lockData.reassignmentInProgress) {
        throw new Error(
          'Lock Error: Late arrival admission is locked because judge marking has started for this competition.'
        );
      }

      const counterData = counterDoc.exists ? (counterDoc.data() as Partial<FirestoreGreenRoomCounter>) : undefined;
      const isStage2Active =
        counterData?.reportingStatus === 'REPORTING_CLOSED' ||
        counterData?.reportingStatus === 'CODES_ALLOCATED' ||
        (!counterData?.reportingStatus && assignmentsSnap.docs.length > 0);
      if (!isStage2Active) {
        throw new Error('Conflict Error: Stage 1 reporting is still OPEN. Mark this contestant Reported on the checklist directly.');
      }

      const registrationById = new Map(
        regsSnap.docs.map(doc => [doc.id, { ...doc.data(), id: doc.id } as Record<string, unknown>])
      );
      const approvedIds = new Set(
        regsSnap.docs
          .filter(doc => String(doc.data().status || '').trim().toUpperCase() === 'APPROVED')
          .map(doc => doc.id)
      );
      if (!approvedIds.has(registrationId)) {
        throw new Error('Eligibility Error: Registration is not approved for this competition.');
      }
      const liveRegData = registrationById.get(registrationId)!;

      const liveAssignmentDocs = assignmentsSnap.docs.filter(doc =>
        approvedIds.has(String(doc.data().registrationId || '').trim())
      );
      const roster = buildGreenRoomRosterSnapshot(
        competitionId,
        liveAssignmentDocs.map(doc => ({ id: doc.id, data: doc.data() as Record<string, unknown> }))
      );
      for (const entry of roster.entries) {
        const reg = registrationById.get(entry.registrationId);
        if (!reg || !approvedIds.has(entry.registrationId)) {
          throw new Error(`Roster Integrity Error: Code Letter "${entry.codeLetter}" points to a non-approved registration.`);
        }
        assertGreenRoomEntryMatchesRegistration(entry, reg);
      }

      const liveReports = reportsSnap.docs
        .map(doc => doc.data() as FirestoreGreenRoomReport)
        .filter(report => approvedIds.has(report.registrationId));

      const currentPoolSize = Math.max(
        Number(counterData?.reportedCount || 0),
        liveReports.length,
        roster.entries.length
      );

      if (assignmentDoc.exists) {
        isExisting = true;
        finalAssignment = assignmentDoc.data() as FirestoreGreenRoomAssignment;
        finalReport = reportDoc.exists
          ? (reportDoc.data() as FirestoreGreenRoomReport)
          : buildReportFromRegistration({
              competitionId,
              compData,
              registrationId,
              regData: liveRegData,
              operator,
              reportMethod: 'LATE_ARRIVAL',
              qrVerified,
              lateArrival: true,
              now: finalAssignment.createdAt,
            });
        finalReportedCount = currentPoolSize;
        finalStatus = buildEffectiveDeskStatus(counterData, liveReports.length, roster.entries.length).reportingStatus;
        return;
      }

      if (reportDoc.exists) {
        throw new Error('Conflict Error: This contestant is already marked Reported. Allocate their Code Letter from the Stage 2 queue.');
      }

      const assignedCodes = roster.entries.map(entry => entry.codeLetter);
      const nextContiguous = getNextContiguousCodeLetter(assignedCodes, currentPoolSize);
      const now = new Date().toISOString();

      finalReport = buildReportFromRegistration({
        competitionId,
        compData,
        registrationId,
        regData: liveRegData,
        operator,
        reportMethod: 'LATE_ARRIVAL',
        qrVerified,
        lateArrival: true,
        now,
      });

      finalAssignment = buildAssignmentFromRegistration({
        competitionId,
        compData,
        registrationId,
        regData: liveRegData,
        assignedCode: nextContiguous.codeLetter,
        operator,
        checkInMethod: resolvedMethod,
        qrVerified,
        notes: 'Late Arrival (Option A)',
        now,
      });

      finalReportedCount = nextContiguous.nextReportedCount;
      const updatedCodes = [...assignedCodes, nextContiguous.codeLetter].sort(
        (a, b) => codeLetterToIndex(a) - codeLetterToIndex(b)
      );
      finalStatus = updatedCodes.length >= finalReportedCount ? 'CODES_ALLOCATED' : 'REPORTING_CLOSED';

      transaction.set(reportRef, finalReport);
      transaction.set(assignmentRef, finalAssignment);
      transaction.set(counterRef, {
        competitionId,
        reportingStatus: finalStatus,
        reportedCount: finalReportedCount,
        assignedCodes: updatedCodes,
        totalCheckedIn: updatedCodes.length,
        lastAssignedCode: nextContiguous.codeLetter,
        updatedAt: now,
      }, { merge: true });

      transaction.set(lockRef, {
        competitionId,
        rosterRevision: Number(lockData.rosterRevision || 0) + 1,
        rosterUpdatedAt: now,
        updatedAt: now,
      }, { merge: true });

      transaction.set(auditLogRef, {
        id: auditLogRef.id,
        action: 'GREEN_ROOM_LATE_ARRIVAL_ADMITTED',
        actorId: operator.uid,
        actorEmail: operator.email,
        actorRole: operator.role,
        targetCollection: 'greenRoomAssignments',
        targetDocId: docId,
        details: {
          competitionId,
          registrationId,
          codeLetter: nextContiguous.codeLetter,
          previousPoolSize: currentPoolSize,
          newPoolSize: finalReportedCount,
        },
        timestamp: now,
      } satisfies FirestoreAuditLog);
    });

    return {
      success: true,
      assignment: finalAssignment!,
      report: finalReport!,
      isExisting,
      reportingStatus: finalStatus,
      reportedCount: finalReportedCount,
      message: isExisting
        ? `Contestant already has Code Letter ${finalAssignment!.codeLetter}.`
        : `Late arrival admitted with contiguous Code Letter ${finalAssignment!.codeLetter}.`,
    };
  }

  /**
   * Reopens Stage 1 reporting (strictly blocked once judge marking begins).
   * When Stage 2 Code Letters already exist, requires explicit `confirmClearCodes`
   * confirmation and clears un-judged assignments cleanly before unlocking reporting.
   */
  static async reopenReporting(params: {
    competitionId: string;
    confirmClearCodes?: boolean;
    operatorIdToken: string;
    scope?: FestivalScopeTarget;
  }): Promise<ReopenReportingResult> {
    const operator = await AuthService.assertAdminOrGreenRoom(params.operatorIdToken);
    const scope = params.scope ?? resolveFestivalScope(
      operator.festivalId ? { id: operator.festivalId, slug: operator.festivalSlug, isLegacyRoot: false } : null
    );
    const db = getAdminDb();
    if (!db) {
      throw new Error('Database Unavailable: Cannot reopen Stage 1 reporting.');
    }

    const { competitionId, confirmClearCodes } = params;
    await assertNoJudgeMarkingStarted(db, scope, competitionId, 'Reopening Green Room reporting');

    const counterRef = getAdminFestivalDoc(db, scope, 'greenRoomCounters', competitionId);
    const lockRef = getAdminFestivalDoc(db, scope, 'competitionMarkingLocks', competitionId);
    const reportsQuery = getAdminFestivalCollection(db, scope, 'greenRoomReports')
      .where('competitionId', '==', competitionId);
    const assignmentsQuery = getAdminFestivalCollection(db, scope, 'greenRoomAssignments')
      .where('competitionId', '==', competitionId);
    const auditLogRef = getAdminFestivalDoc(db, scope, 'auditLogs', `audit-${randomUUID()}`);

    let reportedCount = 0;
    let clearedAssignmentsCount = 0;

    await db.runTransaction(async (transaction) => {
      const [lockDoc, reportsSnap, assignmentsSnap] = await Promise.all([
        transaction.get(lockRef),
        transaction.get(reportsQuery),
        transaction.get(assignmentsQuery),
      ]);

      const lockData = lockDoc.exists ? lockDoc.data() || {} : {};
      if (lockData.locked || lockData.markingStarted || lockData.finalized) {
        throw new Error('Lock Error: Reopening reporting is locked because judge marking has started.');
      }

      if (assignmentsSnap.docs.length > 0 && !confirmClearCodes) {
        throw new Error(
          `Confirmation Required: ${assignmentsSnap.docs.length} Code Letter assignment(s) already exist. Confirm clearing un-judged Code Letters before reopening Stage 1 reporting.`
        );
      }

      const now = new Date().toISOString();
      clearedAssignmentsCount = assignmentsSnap.docs.length;
      reportedCount = reportsSnap.docs.length;

      assignmentsSnap.docs.forEach(doc => {
        transaction.delete(doc.ref);
      });

      transaction.set(counterRef, {
        competitionId,
        reportingStatus: 'OPEN',
        reportedCount,
        assignedCodes: [],
        totalCheckedIn: 0,
        lastAssignedCode: '',
        updatedAt: now,
      }, { merge: true });

      transaction.set(lockRef, {
        competitionId,
        rosterRevision: Number(lockData.rosterRevision || 0) + 1,
        rosterUpdatedAt: now,
        updatedAt: now,
      }, { merge: true });

      transaction.set(auditLogRef, {
        id: auditLogRef.id,
        action: 'GREEN_ROOM_REPORTING_REOPENED',
        actorId: operator.uid,
        actorEmail: operator.email,
        actorRole: operator.role,
        targetCollection: 'greenRoomCounters',
        targetDocId: competitionId,
        details: {
          competitionId,
          clearedAssignmentsCount,
          reportedCount,
        },
        timestamp: now,
      } satisfies FirestoreAuditLog);
    });

    return {
      success: true,
      competitionId,
      reportingStatus: 'OPEN',
      reportedCount,
      clearedAssignmentsCount,
      message: clearedAssignmentsCount > 0
        ? `Cleared ${clearedAssignmentsCount} un-judged Code Letter(s) and reopened Stage 1 reporting.`
        : 'Stage 1 reporting reopened.',
    };
  }
}
