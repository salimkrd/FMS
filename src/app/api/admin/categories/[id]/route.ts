import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc, resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { AuthService } from '@/services/authService';
import { handleApiError } from '@/lib/apiErrorHelper';
import {
  resolveCategoryEligibilityPolicy,
  isParticipantEligibleForCategory,
  normalizeEligibleCategoryIds,
  validateOpenToSelectedTargets,
} from '@/domain/eligibility';
import { rebalanceCategoriesInFirestore } from '@/lib/categoryChestSync';
import { Category, CategoryParticipantEligibility, Competition, Participant } from '@/types/fest';

class CategoryConflictError extends Error {
  conflicts: string[];
  constructor(message: string, conflicts: string[]) {
    super(message);
    this.name = 'CategoryConflictError';
    this.conflicts = conflicts;
  }
}

function extractToken(req: NextRequest, body?: unknown): string {
  const authorization = req.headers.get('authorization') || '';
  if (authorization.startsWith('Bearer ')) {
    return authorization.slice(7).trim();
  }
  if (body && typeof body === 'object' && 'adminIdToken' in body) {
    const adminIdToken = (body as { adminIdToken?: unknown }).adminIdToken;
    if (typeof adminIdToken === 'string') {
      return adminIdToken.trim();
    }
  }
  return '';
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await syncWorkloadIdentityToken();
    const adminIdToken = extractToken(req);
    if (!adminIdToken) {
      return NextResponse.json(
        { error: 'Unauthorized: Missing administrator authentication token.' },
        { status: 401 }
      );
    }

    const adminUser = await AuthService.assertAdmin(adminIdToken);
    const scope = resolveApiFestivalScope(req, adminUser);

    const { id } = await params;
    if (!id || typeof id !== 'string') {
      return NextResponse.json(
        { error: 'Validation Error: Invalid category ID.' },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    if (!db) {
      return NextResponse.json(
        { error: 'Database service unavailable.' },
        { status: 503 }
      );
    }

    const catRef = getAdminFestivalDoc(db, scope, 'categories', id);
    const catDoc = await catRef.get();
    if (!catDoc.exists) {
      return NextResponse.json(
        { error: `Category with ID "${id}" was not found.` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      category: { id: catDoc.id, ...catDoc.data() }
    }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await syncWorkloadIdentityToken();
    let body: Record<string, unknown> = {};
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: 'Validation Error: Invalid JSON request body.' },
        { status: 400 }
      );
    }

    const adminIdToken = extractToken(req, body);
    if (!adminIdToken) {
      return NextResponse.json(
        { error: 'Unauthorized: Missing administrator authentication token.' },
        { status: 401 }
      );
    }

    const adminUser = await AuthService.assertAdmin(adminIdToken);
    const scope = resolveApiFestivalScope(req, adminUser);

    const { id } = await params;
    if (!id || typeof id !== 'string') {
      return NextResponse.json(
        { error: 'Validation Error: Invalid category ID.' },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    if (!db) {
      return NextResponse.json(
        { error: 'Database service unavailable.' },
        { status: 503 }
      );
    }

    const catRef = getAdminFestivalDoc(db, scope, 'categories', id);

    const updatedCategory = await db.runTransaction(async (transaction) => {
      const catDoc = await transaction.get(catRef);
      if (!catDoc.exists) {
        throw new Error(`Category with ID "${id}" was not found.`);
      }

      const updateData: Record<string, unknown> = {
        updatedAt: new Date().toISOString()
      };

      if (body.name !== undefined) {
        if (typeof body.name !== 'string' || !body.name.trim()) {
          throw new Error('Validation Error: Category title cannot be empty.');
        }
        updateData.name = body.name.trim();
      }

      if (body.code !== undefined) {
        if (typeof body.code !== 'string' || !body.code.trim()) {
          throw new Error('Validation Error: Category code cannot be empty.');
        }
        const newCode = body.code.trim().toUpperCase();
        const existingData = catDoc.data();
        if (newCode !== existingData?.code) {
          const conflictSnap = await transaction.get(getAdminFestivalCollection(db, scope, 'categories').where('code', '==', newCode));
          const conflictingDocs = conflictSnap.docs.filter(d => d.id !== id);
          if (conflictingDocs.length > 0) {
            throw new Error(`Validation Error: Category code "${newCode}" is already taken.`);
          }
        }
        updateData.code = newCode;
      }

      if (body.ageRange !== undefined) updateData.ageRange = String(body.ageRange).trim();
      if (body.classRange !== undefined) updateData.classRange = String(body.classRange).trim();
      if (body.eligibility !== undefined) updateData.eligibility = String(body.eligibility).trim();
      if (body.status !== undefined) {
        if (body.status !== 'ACTIVE' && body.status !== 'INACTIVE') {
          throw new Error('Validation Error: Status must be ACTIVE or INACTIVE.');
        }
        updateData.status = body.status;
      }
      if (typeof body.enrolledCount === 'number') updateData.enrolledCount = body.enrolledCount;
      if (typeof body.competitionsCount === 'number') updateData.competitionsCount = body.competitionsCount;

      if (body.chestNumberMode === 'AUTO' || body.chestNumberMode === 'MANUAL') {
        updateData.chestNumberMode = body.chestNumberMode;
      }

      const isNextOpenTier =
        body.participantEligibility === 'OPEN_TO_ALL' || body.participantEligibility === 'OPEN_TO_SELECTED';
      if (body.chestNumberStart !== undefined && !isNextOpenTier) {
        if (body.chestNumberStart === null || body.chestNumberStart === '') {
          updateData.chestNumberMode = 'AUTO';
        } else {
          const parsedStart = Number(body.chestNumberStart);
          if (!Number.isInteger(parsedStart) || parsedStart < 1) {
            throw new Error('Validation Error: Chest number start must be a positive whole number (e.g. 1001, 2001).');
          }
          const existingStart = Number(catDoc.data()?.chestNumberStart);
          if (parsedStart !== existingStart || body.chestNumberMode === 'MANUAL') {
            const allCatsSnap = await transaction.get(getAdminFestivalCollection(db, scope, 'categories'));
            const conflict = allCatsSnap.docs.find(d => d.id !== id && Number(d.data().chestNumberStart) === parsedStart);
            if (conflict) {
              throw new Error(`Validation Error: Chest number start ${parsedStart} is already used by "${String(conflict.data().name || conflict.id)}".`);
            }
            updateData.chestNumberStart = parsedStart;
            if (body.chestNumberMode !== 'AUTO') {
              updateData.chestNumberMode = 'MANUAL';
            }
          }
        }
      }

      const existingCategory = { id: catDoc.id, ...catDoc.data() } as Category;
      const currentPolicy = resolveCategoryEligibilityPolicy(existingCategory);
      const policyChanged = body.participantEligibility !== undefined;
      const targetsChanged = body.eligibleCategoryIds !== undefined;

      if (policyChanged || targetsChanged) {
        if (
          policyChanged &&
          body.participantEligibility !== 'CATEGORY_ONLY' &&
          body.participantEligibility !== 'OPEN_TO_ALL' &&
          body.participantEligibility !== 'OPEN_TO_SELECTED'
        ) {
          throw new Error('Validation Error: Participant eligibility must be CATEGORY_ONLY, OPEN_TO_ALL, or OPEN_TO_SELECTED.');
        }

        const newPolicy: CategoryParticipantEligibility = policyChanged
          ? (body.participantEligibility as CategoryParticipantEligibility)
          : currentPolicy;

        const allCatsSnap = await transaction.get(getAdminFestivalCollection(db, scope, 'categories'));
        const allCategories = allCatsSnap.docs.map(d => ({ id: d.id, ...d.data() } as Category));
        const otherCategories = allCategories.filter(c => c.id !== id);

        const targetValidation = validateOpenToSelectedTargets({
          policy: newPolicy,
          eligibleCategoryIds: targetsChanged ? body.eligibleCategoryIds : existingCategory.eligibleCategoryIds,
          selfCategoryId: id,
          allCategories: otherCategories,
        });
        if (!targetValidation.ok) {
          throw new Error(targetValidation.error);
        }

        // If switching this category away from CATEGORY_ONLY, verify/clean any OPEN_TO_SELECTED categories referencing it.
        const referencingCleanups: Array<{ ref: FirebaseFirestore.DocumentReference; nextIds: string[] }> = [];
        if (newPolicy !== 'CATEGORY_ONLY') {
          for (const other of otherCategories) {
            if (resolveCategoryEligibilityPolicy(other) !== 'OPEN_TO_SELECTED') continue;
            const currentIds = normalizeEligibleCategoryIds(other.eligibleCategoryIds, other.id);
            if (!currentIds.includes(id)) continue;
            const nextIds = currentIds.filter(targetId => targetId !== id);
            if (nextIds.length === 0) {
              throw new Error(
                `Validation Error: Category "${other.name}" relies exclusively on "${existingCategory.name}". Update "${other.name}" before changing this category's policy.`
              );
            }
            referencingCleanups.push({
              ref: getAdminFestivalDoc(db, scope, 'categories', other.id),
              nextIds,
            });
          }
        }

        // If policy narrowed or selected targets changed, verify active registrations remain eligible.
        const simulatedCategory: Category = {
          ...existingCategory,
          participantEligibility: newPolicy,
          eligibleCategoryIds: targetValidation.eligibleCategoryIds,
        };
        const updatedAllCategories = allCategories.map(c => (c.id === id ? simulatedCategory : c));

        if (newPolicy !== 'OPEN_TO_ALL') {
          const compsSnap = await transaction.get(getAdminFestivalCollection(db, scope, 'competitions').where('categoryId', '==', id));
          if (!compsSnap.empty) {
            const comps = compsSnap.docs.map(d => ({ id: d.id, ...d.data() } as Competition));
            const compMap = new Map(comps.map(c => [c.id, c]));
            const compIds = comps.map(c => c.id);

            const regSnaps = await Promise.all(
              compIds.map(cId => transaction.get(getAdminFestivalCollection(db, scope, 'registrations').where('competitionId', '==', cId)))
            );
            const activeRegDocs = regSnaps
              .flatMap(s => s.docs)
              .filter(d => {
                const st = String(d.data().status || '');
                return st !== 'REJECTED' && st !== 'CANCELLED';
              });

            if (activeRegDocs.length > 0) {
              const partIds = Array.from(new Set(activeRegDocs.flatMap(d => {
                const data = d.data();
                return [
                  data.participantId,
                  data.groupLeaderId,
                  ...(Array.isArray(data.groupMembers) ? data.groupMembers : []),
                  ...(Array.isArray(data.groupMemberIds) ? data.groupMemberIds : []),
                ].filter(Boolean);
              })));

              const partSnaps = await Promise.all(
                partIds.map(pId => transaction.get(getAdminFestivalDoc(db, scope, 'participants', pId)))
              );
              const partMap = new Map(partSnaps.map(s => [s.id, { id: s.id, ...s.data() } as Participant]));

              const conflicts: string[] = [];
              for (const regDoc of activeRegDocs) {
                const regData = regDoc.data();
                const comp = compMap.get(regData.competitionId);
                if (!comp) continue;

                const regPartIds = regData.type === 'GROUP'
                  ? Array.from(new Set([
                      regData.groupLeaderId,
                      ...(Array.isArray(regData.groupMembers) ? regData.groupMembers : []),
                      ...(Array.isArray(regData.groupMemberIds) ? regData.groupMemberIds : []),
                    ].filter(Boolean)))
                  : [regData.participantId].filter(Boolean);

                for (const pId of regPartIds) {
                  const part = partMap.get(pId);
                  if (!part) continue;
                  const isEligible = isParticipantEligibleForCategory(part, simulatedCategory, updatedAllCategories);
                  if (!isEligible) {
                    conflicts.push(
                      `${comp.code || 'CMP'} (${comp.name}) - ${part.name} [Participant Category: ${part.categoryName || 'Different'}]`
                    );
                  }
                }
              }

              if (conflicts.length > 0) {
                throw new CategoryConflictError(
                  `Validation Error: Cannot update eligibility policy. Incompatible active registrations exist in: ${conflicts.join('; ')}. Please resolve conflicting registrations first.`,
                  conflicts
                );
              }
            }
          }
        }

        for (const cleanup of referencingCleanups) {
          transaction.update(cleanup.ref, {
            eligibleCategoryIds: cleanup.nextIds,
            updatedAt: updateData.updatedAt,
          });
        }

        updateData.participantEligibility = newPolicy;
        if (newPolicy === 'OPEN_TO_SELECTED') {
          updateData.eligibleCategoryIds = targetValidation.eligibleCategoryIds;
          updateData.chestNumberMode = 'AUTO';
        } else {
          updateData.eligibleCategoryIds = FieldValue.delete();
          if (newPolicy === 'OPEN_TO_ALL') {
            updateData.chestNumberMode = 'AUTO';
          }
        }
      }

      transaction.update(catRef, updateData);

      const mergedResult: Record<string, unknown> = { id, ...catDoc.data(), ...updateData };
      if (updateData.eligibleCategoryIds === FieldValue.delete()) {
        delete mergedResult.eligibleCategoryIds;
      }
      return mergedResult;
    });

    const categories = await rebalanceCategoriesInFirestore(db, scope);
    const syncedCategory = categories.find(c => c.id === id) || updatedCategory;

    return NextResponse.json({
      success: true,
      category: syncedCategory,
      categories,
    }, { status: 200 });
  } catch (error) {
    if (error instanceof CategoryConflictError) {
      return NextResponse.json({
        error: error.message,
        conflicts: error.conflicts
      }, { status: 400 });
    }
    return handleApiError(error);
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return PATCH(req, context);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await syncWorkloadIdentityToken();
    const adminIdToken = extractToken(req);

    if (!adminIdToken) {
      return NextResponse.json(
        { error: 'Unauthorized: Missing administrator authentication token.' },
        { status: 401 }
      );
    }

    const adminUser = await AuthService.assertAdmin(adminIdToken);
    const scope = resolveApiFestivalScope(req, adminUser);

    const { id } = await params;
    if (!id || typeof id !== 'string') {
      return NextResponse.json(
        { error: 'Validation Error: Invalid category ID.' },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    if (!db) {
      return NextResponse.json(
        { error: 'Database service unavailable.' },
        { status: 503 }
      );
    }

    const catRef = getAdminFestivalDoc(db, scope, 'categories', id);
    const catDoc = await catRef.get();
    if (!catDoc.exists) {
      return NextResponse.json(
        { error: `Category with ID "${id}" was not found.` },
        { status: 404 }
      );
    }

    // Dependency check 1: Check if any competitions are assigned to this category
    const linkedCompsSnap = await getAdminFestivalCollection(db, scope, 'competitions').where('categoryId', '==', id).get();
    if (!linkedCompsSnap.empty) {
      return NextResponse.json(
        {
          error: `Cannot delete category: ${linkedCompsSnap.size} active competition(s) are assigned to this division tier. Please reassign or delete the competitions first.`,
          dependentCompetitionsCount: linkedCompsSnap.size,
          dependentCompetitions: linkedCompsSnap.docs.map(d => ({
            id: d.id,
            code: d.data().code,
            name: d.data().name
          }))
        },
        { status: 400 }
      );
    }

    // Dependency check 2: Check if any participants are enrolled in this category
    const linkedPartsSnap = await getAdminFestivalCollection(db, scope, 'participants').where('categoryId', '==', id).get();
    if (!linkedPartsSnap.empty) {
      return NextResponse.json(
        {
          error: `Cannot delete category: ${linkedPartsSnap.size} participant(s) are enrolled in this division tier. Please reassign or remove the participants first.`,
          dependentParticipantsCount: linkedPartsSnap.size
        },
        { status: 400 }
      );
    }

    // Dependency check 3: Check or clean up referencing OPEN_TO_SELECTED categories
    const allCatsSnap = await getAdminFestivalCollection(db, scope, 'categories').get();
    const referencingCleanups: Array<{ ref: FirebaseFirestore.DocumentReference; nextIds: string[] }> = [];
    for (const doc of allCatsSnap.docs) {
      if (doc.id === id) continue;
      const cat = { id: doc.id, ...doc.data() } as Category;
      if (resolveCategoryEligibilityPolicy(cat) !== 'OPEN_TO_SELECTED') continue;
      const currentIds = normalizeEligibleCategoryIds(cat.eligibleCategoryIds, cat.id);
      if (!currentIds.includes(id)) continue;
      const nextIds = currentIds.filter(targetId => targetId !== id);
      if (nextIds.length === 0) {
        return NextResponse.json(
          {
            error: `Cannot delete category: "${cat.name}" relies exclusively on this category under "Open to Selected Categories". Update "${cat.name}" first.`,
          },
          { status: 400 }
        );
      }
      referencingCleanups.push({ ref: doc.ref, nextIds });
    }

    // Only delete after dependency checks pass
    const batch = db.batch();
    const now = new Date().toISOString();
    referencingCleanups.forEach(cleanup => {
      batch.update(cleanup.ref, { eligibleCategoryIds: cleanup.nextIds, updatedAt: now });
    });
    batch.delete(catRef);
    await batch.commit();

    return NextResponse.json({
      success: true,
      deletedCategoryId: id
    });
  } catch (error) {
    return handleApiError(error);
  }
}
