import { randomUUID } from 'crypto';
import { AuthService } from '@/services/authService';
import { getAdminDb } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc } from '@/lib/firebase/festivalApiScope';
import { resolveFestivalScope, type FestivalScopeTarget } from '@/lib/firebase/festivalScope';
import { isParticipantEligibleForCategory } from '@/domain/eligibility';
import { resolveMaxEntriesPerTeam } from '@/domain/competitionQuota';
import { Category, Participant } from '@/types/fest';
import { FirestoreRegistration } from '@/types/firestore';

type RegistrationStatus = 'APPROVED' | 'PENDING' | 'REJECTED' | 'CANCELLED';

function extractRegistrationParticipantIds(data: Record<string, unknown>): string[] {
  const leaderOrSolo = typeof data.participantId === 'string' && data.participantId.trim()
    ? data.participantId.trim()
    : (typeof data.groupLeaderId === 'string' && data.groupLeaderId.trim() ? data.groupLeaderId.trim() : '');
  const groupMembers = Array.isArray(data.groupMembers) ? data.groupMembers : [];
  const groupMemberIds = Array.isArray(data.groupMemberIds) ? data.groupMemberIds : [];
  return Array.from(new Set(
    [leaderOrSolo, ...groupMembers, ...groupMemberIds]
      .map(value => (typeof value === 'string' ? value.trim() : ''))
      .filter(Boolean)
  ));
}

function registrationHasParticipant(data: Record<string, unknown>, participantId: string): boolean {
  return data.participantId === participantId ||
    data.groupLeaderId === participantId ||
    (Array.isArray(data.groupMembers) && data.groupMembers.includes(participantId)) ||
    (Array.isArray(data.groupMemberIds) && data.groupMemberIds.includes(participantId));
}

function assertThemeRegistrationUnlocked(
  themeSnap: FirebaseFirestore.DocumentSnapshot,
  action: 'add' | 'modify' | 'cancel'
): void {
  if (themeSnap.exists && themeSnap.data()?.registrationLocked === true) {
    const detail =
      action === 'add'
        ? 'add new entries'
        : action === 'cancel'
          ? 'cancel or revoke entries'
          : 'modify entries';
    throw new Error(
      `Registration Locked: Competition registration is currently locked for this festival. Unlock registration in Admin settings to ${detail}.`
    );
  }
}

interface CreateRegistrationInput {
  competitionId: string;
  participantId?: string;
  participantIds?: string[];
  participantName?: string;
  groupMembers?: string[]; // Read-only legacy compatibility
  groupMemberIds?: string[];
  groupLeaderId?: string;
  groupLeaderIds?: string[];
}

export class RegistrationService {
  /** Backwards-compatible single-entry API used by older callers. */
  static async createForTeam(
    idToken: string,
    teamId: string,
    input: CreateRegistrationInput,
    scopeOverride?: FestivalScopeTarget
  ): Promise<FirestoreRegistration> {
    const registrations = await this.createManyForTeam(idToken, teamId, input, scopeOverride);
    return registrations[0];
  }

  /**
   * Creates one independent registration document per selected contestant/group leader
   * in a single Firestore transaction. This preserves one chest number, Green Room
   * code letter, scorecard and result rank per entrant while allowing one bulk submit.
   */
  static async createManyForTeam(
    idToken: string,
    teamId: string,
    input: CreateRegistrationInput,
    scopeOverride?: FestivalScopeTarget
  ): Promise<FirestoreRegistration[]> {
    const caller = await AuthService.assertTeamManager(idToken, teamId, scopeOverride);
    const scope = scopeOverride ?? resolveFestivalScope(
      caller.festivalId ? { id: caller.festivalId, slug: caller.festivalSlug, isLegacyRoot: false } : null
    );

    const db = getAdminDb();
    if (!db) throw new Error('Database Unavailable: Cannot register for a competition.');
    if (!teamId || !input.competitionId) {
      throw new Error('Validation Error: Team and competition are required.');
    }

    const teamRef = getAdminFestivalDoc(db, scope, 'teams', teamId);
    const competitionRef = getAdminFestivalDoc(db, scope, 'competitions', input.competitionId);
    const counterRef = getAdminFestivalDoc(db, scope, 'systemCounters', 'registrationCode');
    const selectedIds = Array.from(new Set(
      (input.groupLeaderIds?.length
        ? input.groupLeaderIds
        : input.participantIds?.length
          ? input.participantIds
          : [input.groupLeaderId || input.participantId || ''])
        .map(id => typeof id === 'string' ? id.trim() : '')
        .filter(Boolean)
    ));

    if (selectedIds.length === 0) {
      throw new Error('Validation Error: Select at least one contestant or group leader.');
    }
    if (selectedIds.length > 100) {
      throw new Error('Validation Error: You can submit up to 100 entries at a time.');
    }

    const registrationRefs = selectedIds.map(() =>
      getAdminFestivalDoc(db, scope, 'registrations', `reg-${randomUUID()}`)
    );

    return db.runTransaction(async transaction => {
      const [teamSnapshot, competitionSnapshot, counterSnapshot, existingRegistrations, themeSnapshot] = await Promise.all([
        transaction.get(teamRef),
        transaction.get(competitionRef),
        transaction.get(counterRef),
        transaction.get(getAdminFestivalCollection(db, scope, 'registrations').where('competitionId', '==', input.competitionId)),
        transaction.get(getAdminFestivalDoc(db, scope, 'settings', 'publicTheme'))
      ]);
      assertThemeRegistrationUnlocked(themeSnapshot, 'add');
      if (!teamSnapshot.exists || teamSnapshot.data()?.status === 'DISABLED') {
        throw new Error('Validation Error: The assigned team is unavailable.');
      }
      if (!competitionSnapshot.exists) {
        throw new Error('Validation Error: The selected competition does not exist.');
      }

      const team = teamSnapshot.data()!;
      const competition = competitionSnapshot.data()!;
      const [categorySnapshot, categoriesSnapshot] = await Promise.all([
        transaction.get(getAdminFestivalDoc(db, scope, 'categories', competition.categoryId)),
        transaction.get(getAdminFestivalCollection(db, scope, 'categories')),
      ]);
      if (!categorySnapshot.exists || categorySnapshot.data()?.status === 'INACTIVE') {
        throw new Error('Validation Error: The competition category is not active.');
      }
      const category = { id: categorySnapshot.id, ...categorySnapshot.data() } as Category;
      const allCategories = categoriesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Category));

      const isGroup = competition.type === 'GROUP';
      if (isGroup && (!Number.isInteger(competition.groupSize) || competition.groupSize < 2)) {
        throw new Error('Validation Error: Set a valid Members Per Group value (minimum 2) in the competition first.');
      }
      if (!isGroup && input.groupLeaderIds?.length) {
        throw new Error('Validation Error: Group leaders can only be selected for group competitions.');
      }

      const memberIds = Array.from(new Set((input.groupMemberIds || [])
        .map(id => typeof id === 'string' ? id.trim() : '')
        .filter(Boolean)));
      if (isGroup && input.groupMemberIds !== undefined) {
        if (selectedIds.length !== 1) {
          throw new Error('Validation Error: Register one group at a time and choose exactly one group leader.');
        }
        if (memberIds.length !== Number(competition.groupSize) - 1) {
          throw new Error(`Validation Error: This group requires exactly ${Number(competition.groupSize) - 1} additional member(s).`);
        }
        if (memberIds.some(id => selectedIds.includes(id))) {
          throw new Error('Validation Error: The group leader cannot also be selected as an additional member.');
        }
      } else if (!isGroup && memberIds.length > 0) {
        throw new Error('Validation Error: Additional group members can only be selected for group competitions.');
      }

      const allSelectedIds = Array.from(new Set([...selectedIds, ...memberIds]));
      if (allSelectedIds.length !== selectedIds.length + memberIds.length) {
        throw new Error('Validation Error: A participant cannot be selected more than once in the same group.');
      }
      const participantSnapshots = await Promise.all(
        allSelectedIds.map(id => transaction.get(getAdminFestivalDoc(db, scope, 'participants', id)))
      );
      const allParticipants = participantSnapshots.map(snapshot => {
        if (!snapshot.exists) {
          throw new Error('Validation Error: A selected participant does not exist.');
        }
        const participant = { id: snapshot.id, ...snapshot.data() } as Participant;
        if (participant.teamId !== teamId) {
          throw new Error('Unauthorized: Participants must belong to the current team.');
        }
        if (!isParticipantEligibleForCategory(participant, category, allCategories)) {
          throw new Error(`Validation Error: Participant "${participant.name}" is not eligible for ${category.name}.`);
        }
        return participant;
      });
      const participants = allParticipants.filter(participant => selectedIds.includes(participant.id));
      const groupMembers = allParticipants.filter(participant => memberIds.includes(participant.id));

      const currentTeamEntries = existingRegistrations.docs.filter(doc => doc.data().teamId === teamId);
      const activeTeamEntries = currentTeamEntries.filter(
        doc => doc.data().status !== 'REJECTED' && doc.data().status !== 'CANCELLED'
      );
      const maximumEntries = resolveMaxEntriesPerTeam(competition);
      if (activeTeamEntries.length + selectedIds.length > maximumEntries) {
        throw new Error(
          `Validation Error: This team can register up to ${maximumEntries} entr${maximumEntries === 1 ? 'y' : 'ies'} for this competition; ${activeTeamEntries.length} already registered.`
        );
      }
      if (!isGroup) {
        const alreadyRegistered = selectedIds.filter(id => activeTeamEntries.some(doc => {
          const data = doc.data();
          return data.participantId === id ||
            data.groupLeaderId === id ||
            (Array.isArray(data.groupMembers) && data.groupMembers.includes(id)) ||
            (Array.isArray(data.groupMemberIds) && data.groupMemberIds.includes(id));
        }));
        if (alreadyRegistered.length) {
          const names = participants.filter(p => alreadyRegistered.includes(p.id)).map(p => p.name).join(', ');
          throw new Error(`Validation Error: Already registered: ${names}.`);
        }
      } else {
        const existingLeaderIds = new Set<string>();
        for (const doc of activeTeamEntries) {
          const data = doc.data();
          if (data.groupLeaderId) existingLeaderIds.add(data.groupLeaderId);
          if (data.participantId) existingLeaderIds.add(data.participantId);
          if (Array.isArray(data.groupMemberIds)) {
            for (const memberId of data.groupMemberIds) {
              if (typeof memberId === 'string') existingLeaderIds.add(memberId);
            }
          }
          // Retain protection against overlap with legacy full-roster group records.
          if (Array.isArray(data.groupMembers)) {
            for (const memberId of data.groupMembers) {
              if (typeof memberId === 'string') existingLeaderIds.add(memberId);
            }
          }
        }
        const duplicates = allParticipants.filter(p => existingLeaderIds.has(p.id));
        if (duplicates.length) {
          throw new Error(`Validation Error: Already registered as a group leader or legacy group member: ${duplicates.map(p => p.name).join(', ')}.`);
        }
      }

      let lastCodeNumber = Number(counterSnapshot.data()?.value);
      if (!Number.isInteger(lastCodeNumber) || lastCodeNumber < 8820) {
        const allRegistrations = await transaction.get(getAdminFestivalCollection(db, scope, 'registrations'));
        lastCodeNumber = allRegistrations.docs.reduce((maximum, doc) => {
          const match = /^REG-(\d+)$/.exec(String(doc.data().code || ''));
          return match ? Math.max(maximum, Number(match[1])) : maximum;
        }, 8820);
      }

      const now = new Date().toISOString();
      const registrations: FirestoreRegistration[] = participants.map((participant, index) => {
        const registrationId = registrationRefs[index].id;
        return {
          id: registrationId,
          code: `REG-${lastCodeNumber + index + 1}`,
          participantId: isGroup ? undefined : participant.id,
          participantName: isGroup ? `${participant.name} & Team` : participant.name,
          teamId,
          teamCode: team.code || '',
          teamName: team.name || '',
          categoryId: competition.categoryId,
          categoryName: competition.categoryName || category.name,
          competitionId: input.competitionId,
          competitionName: competition.name || '',
          type: isGroup ? 'GROUP' : 'SOLO',
          chestNumber: isGroup
            ? `GRP-${team.code || teamId}-${registrationId.slice(-6)}`
            : participant.bib,
          status: 'APPROVED',
          groupLeaderId: isGroup ? participant.id : undefined,
          groupSize: isGroup ? competition.groupSize : undefined,
          // Keep the additional roster separate from legacy groupMembers, which is
          // intentionally retained for historical achievement-credit compatibility.
          groupMemberIds: isGroup ? groupMembers.map(member => member.id) : undefined,
          groupMemberSnapshots: isGroup ? groupMembers.map(member => ({
            id: member.id,
            name: member.name,
            bib: member.bib || ''
          })) : undefined,
          groupMembers: undefined,
          registeredAt: now
        };
      });

      transaction.set(counterRef, { value: lastCodeNumber + registrations.length, updatedAt: now }, { merge: true });
      transaction.set(competitionRef, {
        entriesCount: Number(competition.entriesCount || 0) + registrations.length
      }, { merge: true });

      registrations.forEach((registration, index) => {
        transaction.create(registrationRefs[index], registration);
      });

      // Update each selected contestant's registered-event mirror in the same transaction.
      allParticipants.forEach(participant => {
        const currentEvents: string[] = Array.isArray(participant.registeredEventIds)
          ? participant.registeredEventIds
          : [];
        transaction.update(getAdminFestivalDoc(db, scope, 'participants', participant.id), {
          registeredEventIds: Array.from(new Set([...currentEvents, input.competitionId])),
          updatedAt: now
        });
      });

      return registrations;
    });
  }

  /**
   * Lists registration IDs currently locked because they have a Green Room
   * assignment. Never exposes Code Letters so Team Managers can inspect lock
   * state without breaching Green Room anonymity.
   */
  static async getLockedRegistrationIds(
    idToken: string,
    scopeOverride?: FestivalScopeTarget
  ): Promise<string[]> {
    const caller = await AuthService.verifySession(idToken);
    if (!['ADMIN', 'SUPER_ADMIN', 'GREEN_ROOM_STAFF', 'TEAM_MANAGER'].includes(caller.role)) {
      throw new Error('Unauthorized: Insufficient permissions to inspect registration lock state.');
    }
    const scope = scopeOverride ?? resolveFestivalScope(
      caller.festivalId ? { id: caller.festivalId, slug: caller.festivalSlug, isLegacyRoot: false } : null
    );
    const db = getAdminDb();
    if (!db) return [];

    const assignCol = getAdminFestivalCollection(db, scope, 'greenRoomAssignments');
    const reportCol = getAdminFestivalCollection(db, scope, 'greenRoomReports');
    const [assignSnap, reportSnap] = caller.role === 'TEAM_MANAGER' && caller.teamId
      ? await Promise.all([
          assignCol.where('teamId', '==', caller.teamId).get(),
          reportCol.where('teamId', '==', caller.teamId).get(),
        ])
      : caller.role === 'TEAM_MANAGER'
        ? [null, null]
        : await Promise.all([assignCol.get(), reportCol.get()]);

    if (!assignSnap && !reportSnap) return [];

    const ids = new Set<string>();
    assignSnap?.docs.forEach(doc => {
      const regId = String(doc.data().registrationId || '').trim();
      if (regId) ids.add(regId);
    });
    reportSnap?.docs.forEach(doc => {
      const regId = String(doc.data().registrationId || '').trim();
      if (regId) ids.add(regId);
    });
    return Array.from(ids);
  }

  /**
   * Atomically revokes/deletes a registration ONLY if it has NOT been assigned
   * a Green Room Code Letter and is NOT referenced by any competition result.
   */
  static async deleteRegistration(
    idToken: string,
    registrationId: string,
    scopeOverride?: FestivalScopeTarget
  ): Promise<{ deleted: boolean; registrationId: string; competitionId?: string; wasApproved?: boolean; affectedParticipantIds?: string[] }> {
    const caller = await AuthService.verifySession(idToken);
    if (!['ADMIN', 'SUPER_ADMIN', 'TEAM_MANAGER'].includes(caller.role)) {
      throw new Error('Unauthorized: Only administrators or assigned team managers can delete registrations.');
    }

    const scope = scopeOverride ?? resolveFestivalScope(
      caller.festivalId ? { id: caller.festivalId, slug: caller.festivalSlug, isLegacyRoot: false } : null
    );
    const db = getAdminDb();
    if (!db) throw new Error('Database Unavailable: Cannot delete registration.');
    if (!registrationId?.trim()) {
      throw new Error('Validation Error: registrationId is required.');
    }

    const regRef = getAdminFestivalDoc(db, scope, 'registrations', registrationId);

    return db.runTransaction(async transaction => {
      const [regSnap, themeSnap] = await Promise.all([
        transaction.get(regRef),
        transaction.get(getAdminFestivalDoc(db, scope, 'settings', 'publicTheme'))
      ]);
      assertThemeRegistrationUnlocked(themeSnap, 'cancel');
      if (!regSnap.exists) {
        return { deleted: false, registrationId };
      }

      const regData = regSnap.data() as Record<string, unknown>;
      const teamId = String(regData.teamId || '').trim();
      if (caller.role === 'TEAM_MANAGER') {
        if (!caller.teamId || caller.teamId !== teamId) {
          throw new Error('Unauthorized: Cross-team access denied while deleting registration.');
        }
        const teamDoc = await transaction.get(getAdminFestivalDoc(db, scope, 'teams', teamId));
        if (teamDoc.exists && teamDoc.data()?.status === 'DISABLED') {
          throw new Error('Unauthorized: Team contingent is currently disabled by fest administration.');
        }
      }

      const targetCompId = String(regData.competitionId || '').trim();
      const wasApproved = regData.status === 'APPROVED' || !regData.status;
      const affectedParticipantIds = extractRegistrationParticipantIds(regData);

      const deterministicAssignmentRef = targetCompId
        ? getAdminFestivalDoc(db, scope, 'greenRoomAssignments', `${targetCompId}_${registrationId}`)
        : null;
      const assignmentQuery = getAdminFestivalCollection(db, scope, 'greenRoomAssignments')
        .where('registrationId', '==', registrationId);
      const deterministicReportRef = targetCompId
        ? getAdminFestivalDoc(db, scope, 'greenRoomReports', `${targetCompId}_${registrationId}`)
        : null;
      const reportQuery = getAdminFestivalCollection(db, scope, 'greenRoomReports')
        .where('registrationId', '==', registrationId);
      const resultsQuery = targetCompId
        ? getAdminFestivalCollection(db, scope, 'results').where('competitionId', '==', targetCompId)
        : null;
      const compRegsQuery = targetCompId
        ? getAdminFestivalCollection(db, scope, 'registrations').where('competitionId', '==', targetCompId)
        : null;

      const [detAssignSnap, assignQuerySnap, detReportSnap, reportQuerySnap, resultsSnap, compRegsSnap, compSnap, ...partSnaps] = await Promise.all([
        deterministicAssignmentRef ? transaction.get(deterministicAssignmentRef) : Promise.resolve(null),
        transaction.get(assignmentQuery),
        deterministicReportRef ? transaction.get(deterministicReportRef) : Promise.resolve(null),
        transaction.get(reportQuery),
        resultsQuery ? transaction.get(resultsQuery) : Promise.resolve(null),
        compRegsQuery ? transaction.get(compRegsQuery) : Promise.resolve(null),
        targetCompId && wasApproved
          ? transaction.get(getAdminFestivalDoc(db, scope, 'competitions', targetCompId))
          : Promise.resolve(null),
        ...affectedParticipantIds.map(pId => transaction.get(getAdminFestivalDoc(db, scope, 'participants', pId)))
      ]);

      const assignedDoc = detAssignSnap?.exists ? detAssignSnap : assignQuerySnap.docs[0];
      if (assignedDoc && assignedDoc.exists) {
        const codeLetter = String(assignedDoc.data()?.codeLetter || '').trim();
        throw new Error(
          `Validation Error: Cannot delete registration "${String(regData.code || registrationId)}" because it is already assigned in the Green Room${codeLetter ? ` (Code Letter ${codeLetter})` : ''}.`
        );
      }

      const reportedDoc = detReportSnap?.exists ? detReportSnap : reportQuerySnap.docs[0];
      if (reportedDoc && reportedDoc.exists) {
        throw new Error(
          `Validation Error: Cannot delete registration "${String(regData.code || registrationId)}" because the contestant is currently marked Reported at the Green Room desk.`
        );
      }

      if (resultsSnap) {
        const referencedInResult = resultsSnap.docs.some(doc => {
          const ranks = doc.data()?.ranks;
          return Array.isArray(ranks) && ranks.some((rank: unknown) =>
            Boolean(rank && typeof rank === 'object' && (rank as Record<string, unknown>).registrationId === registrationId)
          );
        });
        if (referencedInResult) {
          throw new Error(
            `Validation Error: Cannot delete registration "${String(regData.code || registrationId)}" because competition results already reference it.`
          );
        }
      }

      const otherActiveCompRegs = compRegsSnap
        ? compRegsSnap.docs
            .filter(doc => doc.id !== registrationId)
            .map(doc => doc.data() as Record<string, unknown>)
            .filter(data => data.status !== 'REJECTED' && data.status !== 'CANCELLED')
        : [];

      transaction.delete(regRef);

      if (wasApproved && compSnap && compSnap.exists) {
        const currentEntries = Number(compSnap.data()?.entriesCount ?? 0);
        transaction.update(getAdminFestivalDoc(db, scope, 'competitions', targetCompId), {
          entriesCount: Math.max(0, currentEntries - 1)
        });
      }

      partSnaps.forEach((pSnap, idx) => {
        if (pSnap.exists && targetCompId) {
          const pId = affectedParticipantIds[idx];
          const hasOtherActive = otherActiveCompRegs.some(other => registrationHasParticipant(other, pId));
          if (!hasOtherActive) {
            const existingEvents: string[] = Array.isArray(pSnap.data()?.registeredEventIds)
              ? (pSnap.data()!.registeredEventIds as string[])
              : [];
            transaction.update(getAdminFestivalDoc(db, scope, 'participants', pId), {
              registeredEventIds: existingEvents.filter(eId => eId !== targetCompId)
            });
          }
        }
      });

      return {
        deleted: true,
        registrationId,
        competitionId: targetCompId || undefined,
        wasApproved,
        affectedParticipantIds
      };
    });
  }

  /**
   * Updates registration status while preventing downgrading any registration
   * already checked into the Green Room away from APPROVED.
   */
  static async updateRegistrationStatus(
    idToken: string,
    registrationId: string,
    status: RegistrationStatus,
    scopeOverride?: FestivalScopeTarget
  ): Promise<{ registrationId: string; status: RegistrationStatus; competitionId?: string; prevStatus?: string; affectedParticipantIds?: string[] }> {
    const admin = await AuthService.assertAdmin(idToken);
    const scope = scopeOverride ?? resolveFestivalScope(
      admin.festivalId ? { id: admin.festivalId, slug: admin.festivalSlug, isLegacyRoot: false } : null
    );
    const db = getAdminDb();
    if (!db) throw new Error('Database Unavailable: Cannot update registration status.');
    if (!registrationId?.trim()) {
      throw new Error('Validation Error: registrationId is required.');
    }

    const regRef = getAdminFestivalDoc(db, scope, 'registrations', registrationId);

    return db.runTransaction(async transaction => {
      const [regSnap, themeSnap] = await Promise.all([
        transaction.get(regRef),
        transaction.get(getAdminFestivalDoc(db, scope, 'settings', 'publicTheme'))
      ]);
      assertThemeRegistrationUnlocked(themeSnap, 'modify');
      if (!regSnap.exists) {
        throw new Error(`Validation Error: Registration "${registrationId}" was not found.`);
      }

      const regData = regSnap.data() as Record<string, unknown>;
      const prevStatus = String(regData.status || 'PENDING');
      const targetCompId = String(regData.competitionId || '').trim();
      const affectedParticipantIds = extractRegistrationParticipantIds(regData);

      if (prevStatus === status) {
        return {
          registrationId,
          status,
          competitionId: targetCompId || undefined,
          prevStatus,
          affectedParticipantIds
        };
      }

      const detAssignRef = targetCompId && status !== 'APPROVED'
        ? getAdminFestivalDoc(db, scope, 'greenRoomAssignments', `${targetCompId}_${registrationId}`)
        : null;
      const assignQuery = status !== 'APPROVED'
        ? getAdminFestivalCollection(db, scope, 'greenRoomAssignments').where('registrationId', '==', registrationId)
        : null;
      const compRegsQuery = targetCompId
        ? getAdminFestivalCollection(db, scope, 'registrations').where('competitionId', '==', targetCompId)
        : null;

      const wasApproved = prevStatus === 'APPROVED';
      const isApproved = status === 'APPROVED';
      const wasActive = prevStatus !== 'REJECTED' && prevStatus !== 'CANCELLED';
      const willBeActive = status !== 'REJECTED' && status !== 'CANCELLED';

      const [detAssignSnap, assignQuerySnap, compRegsSnap, compSnap, ...partSnaps] = await Promise.all([
        detAssignRef ? transaction.get(detAssignRef) : Promise.resolve(null),
        assignQuery ? transaction.get(assignQuery) : Promise.resolve(null),
        compRegsQuery ? transaction.get(compRegsQuery) : Promise.resolve(null),
        targetCompId && (wasApproved !== isApproved || (!wasActive && willBeActive))
          ? transaction.get(getAdminFestivalDoc(db, scope, 'competitions', targetCompId))
          : Promise.resolve(null),
        ...affectedParticipantIds.map(pId => transaction.get(getAdminFestivalDoc(db, scope, 'participants', pId)))
      ]);

      if (status !== 'APPROVED') {
        const assignedDoc = detAssignSnap?.exists ? detAssignSnap : assignQuerySnap?.docs[0];
        if (assignedDoc && assignedDoc.exists) {
          const codeLetter = String(assignedDoc.data()?.codeLetter || '').trim();
          throw new Error(
            `Validation Error: Cannot change status to ${status} because this registration is already assigned in the Green Room${codeLetter ? ` (Code Letter ${codeLetter})` : ''}.`
          );
        }
      }

      const otherActiveCompRegs = compRegsSnap
        ? compRegsSnap.docs
            .filter(doc => doc.id !== registrationId)
            .map(doc => doc.data() as Record<string, unknown>)
            .filter(data => data.status !== 'REJECTED' && data.status !== 'CANCELLED')
        : [];

      if (!wasActive && willBeActive && targetCompId && compSnap && compSnap.exists) {
        const targetTeamId = String(regData.teamId || '');
        const maximumEntries = resolveMaxEntriesPerTeam(compSnap.data() as Record<string, unknown>);
        const activeTeamEntriesCount = otherActiveCompRegs.filter(data => data.teamId === targetTeamId).length;
        if (targetTeamId && activeTeamEntriesCount >= maximumEntries) {
          throw new Error(
            `Validation Error: This team can register up to ${maximumEntries} entr${maximumEntries === 1 ? 'y' : 'ies'} for this competition; ${activeTeamEntriesCount} already active.`
          );
        }
      }

      transaction.update(regRef, { status });

      if (wasApproved && !isApproved && compSnap && compSnap.exists) {
        const currentEntries = Number(compSnap.data()?.entriesCount ?? 0);
        transaction.update(getAdminFestivalDoc(db, scope, 'competitions', targetCompId), {
          entriesCount: Math.max(0, currentEntries - 1)
        });
      } else if (!wasApproved && isApproved && compSnap && compSnap.exists) {
        const currentEntries = Number(compSnap.data()?.entriesCount ?? 0);
        transaction.update(getAdminFestivalDoc(db, scope, 'competitions', targetCompId), {
          entriesCount: currentEntries + 1
        });
      }

      if (status === 'REJECTED' || status === 'CANCELLED') {
        partSnaps.forEach((pSnap, idx) => {
          if (pSnap.exists && targetCompId) {
            const pId = affectedParticipantIds[idx];
            const hasOtherActive = otherActiveCompRegs.some(other => registrationHasParticipant(other, pId));
            if (!hasOtherActive) {
              const existingEvents: string[] = Array.isArray(pSnap.data()?.registeredEventIds)
                ? (pSnap.data()!.registeredEventIds as string[])
                : [];
              transaction.update(getAdminFestivalDoc(db, scope, 'participants', pId), {
                registeredEventIds: existingEvents.filter(eId => eId !== targetCompId)
              });
            }
          }
        });
      } else if (status === 'APPROVED' || status === 'PENDING') {
        partSnaps.forEach((pSnap, idx) => {
          if (pSnap.exists && targetCompId) {
            const pId = affectedParticipantIds[idx];
            const existingEvents: string[] = Array.isArray(pSnap.data()?.registeredEventIds)
              ? (pSnap.data()!.registeredEventIds as string[])
              : [];
            transaction.update(getAdminFestivalDoc(db, scope, 'participants', pId), {
              registeredEventIds: Array.from(new Set([...existingEvents, targetCompId]))
            });
          }
        });
      }

      return {
        registrationId,
        status,
        competitionId: targetCompId || undefined,
        prevStatus,
        affectedParticipantIds
      };
    });
  }
}
