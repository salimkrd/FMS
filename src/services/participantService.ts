import { randomUUID } from 'crypto';
import { AuthService } from '@/services/authService';
import { getAdminDb } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc } from '@/lib/firebase/festivalApiScope';
import { resolveFestivalScope, type FestivalScopeTarget } from '@/lib/firebase/festivalScope';
import { FirestoreParticipant } from '@/types/firestore';
import { Category, Competition, Participant } from '@/types/fest';
import { isParticipantEligibleForCategory } from '@/domain/eligibility';
import {
  computeNextCategoryChestNumber,
  formatChestNumber,
  getParticipantChestCounterDocId,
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
      const [teamSnapshot, categorySnapshot, counterSnapshot, allCategoriesSnap, existingParticipantsSnap] =
        await Promise.all([
          transaction.get(teamRef),
          transaction.get(categoryRef),
          transaction.get(counterRef),
          transaction.get(getAdminFestivalCollection(db, scope, 'categories')),
          transaction.get(getAdminFestivalCollection(db, scope, 'participants')),
        ]);
      if (!teamSnapshot.exists || teamSnapshot.data()?.status === 'DISABLED') {
        throw new Error('Validation Error: The assigned team is unavailable.');
      }
      if (!categorySnapshot.exists || categorySnapshot.data()?.status === 'INACTIVE') {
        throw new Error('Validation Error: Select an active participant category.');
      }

      const allCategories = allCategoriesSnap.docs.map(
        d => ({ id: d.id, ...(d.data() as Omit<CategoryChestConfigLike, 'id'>) })
      );
      const existingParticipants = existingParticipantsSnap.docs.map(d => ({
        categoryId: String(d.data().categoryId || ''),
        bib: String(d.data().bib || ''),
      }));
      const nextChestNum = computeNextCategoryChestNumber({
        categoryId: categorySnapshot.id,
        allCategories,
        existingParticipants,
        counterLastValue: Number(counterSnapshot.data()?.value),
      });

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
          const compSnaps = await Promise.all(
            compIds.map(cId => transaction.get(getAdminFestivalDoc(db, scope, 'competitions', cId)))
          );
          const comps = compSnaps.map(s => ({ id: s.id, ...s.data() } as Competition));

          const catIds = Array.from(new Set(comps.map(c => c.categoryId).filter(Boolean)));
          if (!catIds.includes(newCatId!)) {
            catIds.push(newCatId!);
          }
          const catSnaps = await Promise.all(
            catIds.map(catId => transaction.get(getAdminFestivalDoc(db, scope, 'categories', catId)))
          );
          const allCats = catSnaps.map(s => ({ id: s.id, ...s.data() } as Category));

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

      // Write participant update
      const now = new Date().toISOString();
      const cleanUpdates = {
        ...updates,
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
    });
  }
}
