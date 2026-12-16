import { randomUUID } from 'crypto';
import { AuthService } from '@/services/authService';
import { getAdminDb } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc } from '@/lib/firebase/festivalApiScope';
import { resolveFestivalScope, type FestivalScopeTarget } from '@/lib/firebase/festivalScope';
import { FirestoreParticipant } from '@/types/firestore';
import { Category, Competition, Participant } from '@/types/fest';
import { isParticipantEligibleForCategory, resolveCategoryEligibilityPolicy } from '@/domain/eligibility';
import {
  computeNextCategoryChestNumber,
  formatChestNumber,
  getParticipantChestCounterDocId,
  resolveCategoryChestStarts,
  type CategoryChestConfigLike,
} from '@/domain/chestNumbering';
import { sanitizeForFirestore } from '@/lib/firebase/sanitize';

export type NewParticipant = Pick<
  FirestoreParticipant,
  'name' | 'place' | 'email' | 'phone' | 'categoryId' | 'categoryName' |
  'classGrade' | 'division' | 'dob' | 'photoUrl' | 'registeredEventIds'
> & { remarks?: string };

export class ParticipantService {
  static async createForTeam(
    idToken: string,
    teamId: string,
    input: NewParticipant,
    scopeOverride?: FestivalScopeTarget
  ): Promise<FirestoreParticipant> {
    const caller = await AuthService.assertTeamManager(idToken, teamId, scopeOverride);
    const scope = scopeOverride ?? resolveFestivalScope(
      caller.festivalId ? { id: caller.festivalId, slug: caller.festivalSlug, isLegacyRoot: false } : null
    );

    const db = getAdminDb();
    if (!db) {
      throw new Error('Database Unavailable: Cannot register a participant.');
    }
    if (!teamId || !input.name?.trim() || !input.categoryId) {
      throw new Error('Validation Error: Team, participant name, and category are required.');
    }

    const teamRef = getAdminFestivalDoc(db, scope, 'teams', teamId);
    const categoryRef = getAdminFestivalDoc(db, scope, 'categories', input.categoryId);
    const counterRef = getAdminFestivalDoc(
      db,
      scope,
      'systemCounters',
      getParticipantChestCounterDocId(input.categoryId)
    );
    const participantId = `part-${randomUUID()}`;
    const participantRef = getAdminFestivalDoc(db, scope, 'participants', participantId);

    return db.runTransaction(async transaction => {
      const [teamSnapshot, categorySnapshot, counterSnapshot, allCategoriesSnap] =
        await Promise.all([
          transaction.get(teamRef),
          transaction.get(categoryRef),
          transaction.get(counterRef),
          transaction.get(getAdminFestivalCollection(db, scope, 'categories')),
        ]);
      if (!teamSnapshot.exists || teamSnapshot.data()?.status === 'DISABLED') {
        throw new Error('Validation Error: The assigned team is unavailable.');
      }
      if (!categorySnapshot.exists || categorySnapshot.data()?.status === 'INACTIVE') {
        throw new Error('Validation Error: Select an active participant category.');
      }

      const targetCategoryObj = { id: categorySnapshot.id, ...categorySnapshot.data() } as Category;
      if (resolveCategoryEligibilityPolicy(targetCategoryObj) !== 'CATEGORY_ONLY') {
        throw new Error(
          `Validation Error: "${targetCategoryObj.name || 'This category'}" is an open competition tier and cannot enroll participants directly. Select a base student category.`
        );
      }

      const allCategories = allCategoriesSnap.docs.map(
        d => ({ id: d.id, ...(d.data() as Omit<CategoryChestConfigLike, 'id'>) })
      );

      let nextChestNum: number | null = null;
      const counterVal = Number(counterSnapshot.data()?.value);
      if (counterSnapshot.exists && Number.isInteger(counterVal) && counterVal >= 1) {
        const starts = resolveCategoryChestStarts(allCategories);
        let categoryStart = starts.get(categorySnapshot.id);
        if (!categoryStart) {
          const maxAssignedBlock = Array.from(starts.values()).reduce(
            (maxB, s) => Math.max(maxB, Math.floor((s - 1) / 1000)),
            0
          );
          categoryStart = (maxAssignedBlock + 1) * 1000 + 1;
        }
        const candidate = Math.max(categoryStart, counterVal + 1);
        const collisionSnap = await transaction.get(
          getAdminFestivalCollection(db, scope, 'participants')
            .where('bib', '==', formatChestNumber(candidate))
            .limit(1)
        );
        if (collisionSnap.empty) {
          nextChestNum = candidate;
        }
      }

      if (nextChestNum === null) {
        const existingParticipantsSnap = await transaction.get(
          getAdminFestivalCollection(db, scope, 'participants')
        );
        const existingParticipants = existingParticipantsSnap.docs.map(d => ({
          categoryId: String(d.data().categoryId || ''),
          bib: String(d.data().bib || ''),
        }));
        nextChestNum = computeNextCategoryChestNumber({
          categoryId: categorySnapshot.id,
          allCategories,
          existingParticipants,
          counterLastValue: counterVal,
        });
      }

      const team = teamSnapshot.data()!;
      const category = categorySnapshot.data()!;
      const bib = formatChestNumber(nextChestNum);
      const now = new Date().toISOString();
      const participant: FirestoreParticipant = {
        id: participantId,
        bib,
        name: input.name.trim(),
        place: input.place?.trim().slice(0, 100) || '',
        email: input.email?.trim() || '',
        phone: input.phone?.trim() || '',
        teamId,
        teamCode: team.code || '',
        teamName: team.name || '',
        categoryId: categorySnapshot.id,
        categoryName: category.name || '',
        classGrade: input.classGrade || '',
        division: input.division || '',
        dob: input.dob || '',
        photoUrl: input.photoUrl || '',
        registeredEventIds: [],
        idStatus: 'GENERATED',
        createdAt: now
      };

      transaction.set(
        counterRef,
        { value: nextChestNum, categoryId: categorySnapshot.id, updatedAt: now },
        { merge: true }
      );
      transaction.create(participantRef, { ...participant, remarks: input.remarks || '' });
      transaction.set(teamRef, {
        contestantsCount: Number(team.contestantsCount || 0) + 1,
        updatedAt: now
      }, { merge: true });

      return participant;
    });
  }

  static async updateParticipant(
    idToken: string,
    participantId: string,
    updates: Partial<Participant>,
    scopeOverride?: FestivalScopeTarget
  ): Promise<FirestoreParticipant> {
    const user = await AuthService.verifySession(idToken);
    if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN' && user.role !== 'TEAM_MANAGER') {
      throw new Error('Unauthorized: Insufficient permissions to update participant.');
    }
    const scope = scopeOverride ?? resolveFestivalScope(
      user.festivalId ? { id: user.festivalId, slug: user.festivalSlug, isLegacyRoot: false } : null
    );

    const db = getAdminDb();
    if (!db) {
      throw new Error('Database Unavailable: Cannot update participant.');
    }

    return db.runTransaction(async (transaction) => {
      const partRef = getAdminFestivalDoc(db, scope, 'participants', participantId);
      const partSnap = await transaction.get(partRef);
      if (!partSnap.exists) {
        throw new Error(`Validation Error: Participant with ID "${participantId}" was not found.`);
      }

      const currentPart = { id: partSnap.id, ...partSnap.data() } as FirestoreParticipant;

      // Access Control
      if (user.role === 'TEAM_MANAGER') {
        if (user.teamId !== currentPart.teamId) {
          throw new Error('Unauthorized: Team managers can only manage participants from their assigned team.');
        }
        if (updates.teamId && updates.teamId !== currentPart.teamId) {
          throw new Error('Unauthorized: Team managers cannot transfer participants between teams.');
        }
      }

      // F-02: Team Switching Verification
      const oldTeamId = currentPart.teamId;
      const newTeamId = updates.teamId;
      const isTeamChanged = Boolean(newTeamId && oldTeamId && newTeamId !== oldTeamId);

      let oldTeamSnap: FirebaseFirestore.DocumentSnapshot | null = null;
      let newTeamSnap: FirebaseFirestore.DocumentSnapshot | null = null;
      if (isTeamChanged) {
        const oldTeamRef = getAdminFestivalDoc(db, scope, 'teams', oldTeamId);
        const newTeamRef = getAdminFestivalDoc(db, scope, 'teams', newTeamId!);
        [oldTeamSnap, newTeamSnap] = await Promise.all([
          transaction.get(oldTeamRef),
          transaction.get(newTeamRef)
        ]);
        if (!newTeamSnap.exists || newTeamSnap.data()?.status === 'DISABLED') {
          throw new Error('Validation Error: Destination team does not exist or is disabled.');
        }
      }

      // F-01: Concurrency-Safe Category Switching Conflict Check
      const oldCatId = currentPart.categoryId;
      const newCatId = updates.categoryId;
      const isCatChanged = Boolean(newCatId && oldCatId && newCatId !== oldCatId);

      let targetCatName = currentPart.categoryName;
      if (isCatChanged) {
        const targetCatRef = getAdminFestivalDoc(db, scope, 'categories', newCatId!);
        const regsCol = getAdminFestivalCollection(db, scope, 'registrations');
        const [targetCatSnap, regsSnap, grpRegsSnap, legacyMemberRegsSnap, memberRegsSnap] = await Promise.all([
          transaction.get(targetCatRef),
          transaction.get(regsCol.where('participantId', '==', participantId)),
          transaction.get(regsCol.where('groupLeaderId', '==', participantId)),
          transaction.get(regsCol.where('groupMembers', 'array-contains', participantId)),
          transaction.get(regsCol.where('groupMemberIds', 'array-contains', participantId))
        ]);

        if (!targetCatSnap.exists || targetCatSnap.data()?.status === 'INACTIVE') {
          throw new Error('Validation Error: Target category does not exist or is inactive.');
        }
        const targetCategory = { id: targetCatSnap.id, ...targetCatSnap.data() } as Category;
        if (resolveCategoryEligibilityPolicy(targetCategory) !== 'CATEGORY_ONLY') {
          throw new Error(
            `Validation Error: "${targetCategory.name || 'This category'}" is an open competition tier and cannot enroll participants directly.`
          );
        }
        targetCatName = targetCategory.name;

        // Filter active registrations (ignoring REJECTED and CANCELLED)
        const activeRegDocs = [...regsSnap.docs, ...grpRegsSnap.docs, ...legacyMemberRegsSnap.docs, ...memberRegsSnap.docs].filter(d => {
          const st = String(d.data().status || '');
          return st !== 'REJECTED' && st !== 'CANCELLED';
        });

        const seenRegIds = new Set<string>();
        const uniqueActiveRegDocs = activeRegDocs.filter(d => {
          if (seenRegIds.has(d.id)) return false;
          seenRegIds.add(d.id);
          return true;
        });

        if (uniqueActiveRegDocs.length > 0) {
          const compIds = Array.from(new Set(uniqueActiveRegDocs.map(d => String(d.data().competitionId || ''))));
          const [compSnaps, allCatsSnap] = await Promise.all([
            Promise.all(compIds.map(cId => transaction.get(getAdminFestivalDoc(db, scope, 'competitions', cId)))),
            transaction.get(getAdminFestivalCollection(db, scope, 'categories')),
          ]);
          const comps = compSnaps.map(s => ({ id: s.id, ...s.data() } as Competition));
          const allCats = allCatsSnap.docs.map(s => ({ id: s.id, ...s.data() } as Category));

          const simulatedParticipant: Participant = {
            ...(currentPart as unknown as Participant),
            ...updates,
            categoryId: newCatId!,
            categoryName: targetCatName
          };

          const conflicts: string[] = [];
          for (const regDoc of uniqueActiveRegDocs) {
            const cId = regDoc.data().competitionId;
            const comp = comps.find(c => c.id === cId);
            if (!comp) continue;
            const compCat = allCats.find(c => c.id === comp.categoryId);
            const isEligible = isParticipantEligibleForCategory(simulatedParticipant, compCat, allCats);
            if (!isEligible) {
              conflicts.push(`${comp.code || 'CMP'} (${comp.name || 'Competition'})`);
            }
          }

          if (conflicts.length > 0) {
            throw new Error(
              `Validation Error: Cannot change category for participant "${currentPart.name}". Conflicting active registrations exist in: ${conflicts.join(', ')}. Please resolve conflicting registrations first.`
            );
          }
        }
      }

      // Normalize the optional Place field at the trusted write boundary as well as in the editor.
      if (updates.place !== undefined && typeof updates.place !== 'string') {
        throw new Error('Validation Error: Participant place must be text.');
      }
      if (updates.name !== undefined) {
        if (typeof updates.name !== 'string' || !updates.name.trim()) {
          throw new Error('Validation Error: Participant name cannot be empty.');
        }
      }

      // Write participant update
      const now = new Date().toISOString();
      const cleanUpdates = {
        ...updates,
        ...(updates.name !== undefined ? { name: updates.name.trim() } : {}),
        ...(updates.place !== undefined ? { place: updates.place.trim().slice(0, 100) } : {}),
        categoryName: isCatChanged ? targetCatName : (updates.categoryName || currentPart.categoryName),
        updatedAt: now
      };
      transaction.update(partRef, sanitizeForFirestore(cleanUpdates));

      // Synchronize team counters (F-02)
      if (isTeamChanged && oldTeamId && newTeamId && oldTeamSnap && newTeamSnap) {
        if (oldTeamSnap.exists) {
          const currentOld = Number(oldTeamSnap.data()?.contestantsCount) || 0;
          transaction.update(getAdminFestivalDoc(db, scope, 'teams', oldTeamId), {
            contestantsCount: Math.max(0, currentOld - 1),
            updatedAt: now
          });
        }
        if (newTeamSnap.exists) {
          const currentNew = Number(newTeamSnap.data()?.contestantsCount) || 0;
          transaction.update(getAdminFestivalDoc(db, scope, 'teams', newTeamId), {
            contestantsCount: currentNew + 1,
            updatedAt: now
          });
        }
      }

      return { ...currentPart, ...cleanUpdates };
    }).then(async (updatedParticipant) => {
      if (updates.name !== undefined && updatedParticipant.name) {
        await syncParticipantNameAcrossFestival(db, scope, participantId, updatedParticipant.name);
      }
      return updatedParticipant;
    });
  }
}

function chunkItems<T>(items: T[], size = 30): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function updateGroupMemberSnapshotsName(
  rawSnapshots: unknown,
  participantId: string,
  newName: string
): { changed: boolean; nextSnapshots: Array<Record<string, unknown>> } {
  if (!Array.isArray(rawSnapshots)) return { changed: false, nextSnapshots: [] };
  let changed = false;
  const nextSnapshots = rawSnapshots.map(entry => {
    if (!entry || typeof entry !== 'object') return entry as Record<string, unknown>;
    const record = entry as Record<string, unknown>;
    if (String(record.id || '').trim() === participantId && String(record.name || '').trim() !== newName) {
      changed = true;
      return { ...record, name: newName };
    }
    return record;
  });
  return { changed, nextSnapshots };
}

/**
 * Propagates a participant's updated name across registrations, Green Room
 * assignments, competition results, and points ledger entries in the same festival.
 */
export async function syncParticipantNameAcrossFestival(
  db: FirebaseFirestore.Firestore,
  scope: FestivalScopeTarget,
  participantId: string,
  rawNewName: string
): Promise<void> {
  const newName = rawNewName.trim();
  if (!db || !participantId || !newName || typeof db.batch !== 'function') return;

  const now = new Date().toISOString();
  const regsCol = getAdminFestivalCollection(db, scope, 'registrations');
  const grCol = getAdminFestivalCollection(db, scope, 'greenRoomAssignments');
  const resultsCol = getAdminFestivalCollection(db, scope, 'results');
  const ledgerCol = getAdminFestivalCollection(db, scope, 'pointsLedger');

  const [regByPart, regByLeader, regByMemberIds, regByMembers] = await Promise.all([
    regsCol.where('participantId', '==', participantId).get(),
    regsCol.where('groupLeaderId', '==', participantId).get(),
    regsCol.where('groupMemberIds', 'array-contains', participantId).get(),
    regsCol.where('groupMembers', 'array-contains', participantId).get(),
  ]);

  const regDocsMap = new Map<string, FirebaseFirestore.QueryDocumentSnapshot>();
  for (const snap of [regByPart, regByLeader, regByMemberIds, regByMembers]) {
    snap.docs.forEach(doc => regDocsMap.set(doc.id, doc));
  }

  const updatesList: Array<{ ref: FirebaseFirestore.DocumentReference; data: Record<string, unknown> }> = [];
  const primaryRegIds = new Set<string>();
  const affectedCompIds = new Set<string>();

  for (const regDoc of regDocsMap.values()) {
    const data = regDoc.data();
    const isPrimary = data.participantId === participantId || data.groupLeaderId === participantId;
    if (isPrimary) {
      primaryRegIds.add(regDoc.id);
    }
    if (typeof data.competitionId === 'string' && data.competitionId.trim()) {
      affectedCompIds.add(data.competitionId.trim());
    }
    const expectedRegName = data.type === 'GROUP' ? `${newName} & Team` : newName;
    const { changed: snapshotsChanged, nextSnapshots } = updateGroupMemberSnapshotsName(
      data.groupMemberSnapshots,
      participantId,
      newName
    );
    const nameNeedsUpdate = isPrimary && data.participantName !== expectedRegName;
    if (nameNeedsUpdate || snapshotsChanged) {
      updatesList.push({
        ref: regDoc.ref,
        data: {
          ...(nameNeedsUpdate ? { participantName: expectedRegName } : {}),
          ...(snapshotsChanged ? { groupMemberSnapshots: nextSnapshots } : {}),
        },
      });
    }
  }

  const regIdChunks = chunkItems(Array.from(regDocsMap.keys()), 30);
  const grQueries = [
    grCol.where('participantId', '==', participantId).get(),
    grCol.where('groupLeaderId', '==', participantId).get(),
    grCol.where('groupMemberIds', 'array-contains', participantId).get(),
    grCol.where('groupMembers', 'array-contains', participantId).get(),
    ...regIdChunks.map(chunk => grCol.where('registrationId', 'in', chunk).get()),
  ];
  const grSnaps = await Promise.all(grQueries);
  const grDocsMap = new Map<string, FirebaseFirestore.QueryDocumentSnapshot>();
  grSnaps.forEach(snap => snap.docs.forEach(doc => grDocsMap.set(doc.id, doc)));

  for (const grDoc of grDocsMap.values()) {
    const data = grDoc.data();
    const regId = String(data.registrationId || '').trim();
    const isPrimary =
      data.participantId === participantId ||
      data.groupLeaderId === participantId ||
      (Boolean(regId) && primaryRegIds.has(regId));
    if (isPrimary && regId) {
      primaryRegIds.add(regId);
    }
    if (typeof data.competitionId === 'string' && data.competitionId.trim()) {
      affectedCompIds.add(data.competitionId.trim());
    }
    const expectedGrName = data.type === 'GROUP' ? `${newName} & Team` : newName;
    const { changed: snapshotsChanged, nextSnapshots } = updateGroupMemberSnapshotsName(
      data.groupMemberSnapshots,
      participantId,
      newName
    );
    const nameNeedsUpdate =
      isPrimary &&
      (data.participantName !== expectedGrName || data.participantNameSnapshot !== expectedGrName);
    if (nameNeedsUpdate || snapshotsChanged) {
      updatesList.push({
        ref: grDoc.ref,
        data: {
          ...(nameNeedsUpdate
            ? { participantName: expectedGrName, participantNameSnapshot: expectedGrName }
            : {}),
          ...(snapshotsChanged ? { groupMemberSnapshots: nextSnapshots } : {}),
          updatedAt: now,
        },
      });
    }
  }

  if (primaryRegIds.size > 0) {
    const compChunks = chunkItems(Array.from(affectedCompIds), 30);
    const resultSnaps = compChunks.length > 0
      ? await Promise.all(compChunks.map(chunk => resultsCol.where('competitionId', 'in', chunk).get()))
      : [await resultsCol.get()];

    const seenResultIds = new Set<string>();
    for (const snap of resultSnaps) {
      for (const resultDoc of snap.docs) {
        if (seenResultIds.has(resultDoc.id)) continue;
        seenResultIds.add(resultDoc.id);
        const data = resultDoc.data();
        const ranks = Array.isArray(data.ranks) ? data.ranks : [];
        const expectedCandidateName = data.type === 'GROUP' ? `${newName} & Team` : newName;
        let ranksChanged = false;
        const nextRanks = ranks.map((rank: Record<string, unknown>) => {
          const regId = String(rank?.registrationId || '').trim();
          if (primaryRegIds.has(regId) && rank.candidateName !== expectedCandidateName) {
            ranksChanged = true;
            return { ...rank, candidateName: expectedCandidateName };
          }
          return rank;
        });
        if (ranksChanged) {
          updatesList.push({
            ref: resultDoc.ref,
            data: { ranks: nextRanks, updatedAt: now },
          });
        }
      }
    }

    const primaryRegChunks = chunkItems(Array.from(primaryRegIds), 30);
    const ledgerSnaps = await Promise.all(
      primaryRegChunks.map(chunk => ledgerCol.where('registrationId', 'in', chunk).get())
    );
    const seenLedgerIds = new Set<string>();
    for (const snap of ledgerSnaps) {
      for (const ledgerDoc of snap.docs) {
        if (seenLedgerIds.has(ledgerDoc.id)) continue;
        seenLedgerIds.add(ledgerDoc.id);
        const data = ledgerDoc.data();
        const expectedLedgerName = data.competitionType === 'GROUP' ? `${newName} & Team` : newName;
        if (data.candidateName !== expectedLedgerName) {
          updatesList.push({
            ref: ledgerDoc.ref,
            data: { candidateName: expectedLedgerName },
          });
        }
      }
    }
  }

  for (const opChunk of chunkItems(updatesList, 450)) {
    const batch = db.batch();
    for (const op of opChunk) {
      batch.update(op.ref, sanitizeForFirestore(op.data));
    }
    await batch.commit();
  }
}
