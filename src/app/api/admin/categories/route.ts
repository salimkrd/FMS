import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb, syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc, resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { AuthService } from '@/services/authService';
import { handleApiError } from '@/lib/apiErrorHelper';
import { type CategoryChestConfigLike } from '@/domain/chestNumbering';
import { rebalanceCategoriesInFirestore } from '@/lib/categoryChestSync';
import { validateOpenToSelectedTargets } from '@/domain/eligibility';
import type { Category, CategoryParticipantEligibility } from '@/types/fest';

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

export async function GET(req: NextRequest) {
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

    const db = getAdminDb();
    if (!db) {
      return NextResponse.json(
        { error: 'Database service unavailable.' },
        { status: 503 }
      );
    }

    const snap = await getAdminFestivalCollection(db, scope, 'categories').get();
    const categories = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return NextResponse.json({ success: true, categories }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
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

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';

    if (!name) {
      return NextResponse.json(
        { error: 'Validation Error: Category title is required.' },
        { status: 400 }
      );
    }

    if (!code) {
      return NextResponse.json(
        { error: 'Validation Error: Category code is required.' },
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

    // Check code uniqueness and resolve chest number starting block
    const categoriesCol = getAdminFestivalCollection(db, scope, 'categories');
    const allCatsSnap = await categoriesCol.get();
    const existingCats = allCatsSnap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<CategoryChestConfigLike, 'id'>) }));
    if (existingCats.some(c => String(c.code || '').trim().toUpperCase() === code)) {
      return NextResponse.json(
        { error: `Validation Error: A category with code "${code}" already exists.` },
        { status: 400 }
      );
    }

    const rawEligibility = body.participantEligibility;
    if (
      rawEligibility !== undefined &&
      rawEligibility !== 'CATEGORY_ONLY' &&
      rawEligibility !== 'OPEN_TO_ALL' &&
      rawEligibility !== 'OPEN_TO_SELECTED'
    ) {
      return NextResponse.json(
        { error: 'Validation Error: Participant eligibility must be CATEGORY_ONLY, OPEN_TO_ALL, or OPEN_TO_SELECTED.' },
        { status: 400 }
      );
    }
    const participantEligibility: CategoryParticipantEligibility =
      rawEligibility === 'OPEN_TO_ALL' || rawEligibility === 'OPEN_TO_SELECTED'
        ? rawEligibility
        : 'CATEGORY_ONLY';
    const isOpenTier = participantEligibility === 'OPEN_TO_ALL' || participantEligibility === 'OPEN_TO_SELECTED';
    const requestedMode = body.chestNumberMode === 'MANUAL' ? 'MANUAL' : 'AUTO';

    const id = typeof body.id === 'string' && body.id.trim()
      ? body.id.trim()
      : 'cat-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 6);

    const targetValidation = validateOpenToSelectedTargets({
      policy: participantEligibility,
      eligibleCategoryIds: body.eligibleCategoryIds,
      selfCategoryId: id,
      allCategories: existingCats as unknown as Category[],
    });
    if (!targetValidation.ok) {
      return NextResponse.json({ error: targetValidation.error }, { status: 400 });
    }

    let chestNumberStart: number | undefined;
    let chestNumberMode: 'AUTO' | 'MANUAL' = requestedMode;

    if (isOpenTier) {
      chestNumberStart = undefined;
      chestNumberMode = 'AUTO';
    } else if (
      requestedMode === 'MANUAL' &&
      body.chestNumberStart !== undefined &&
      body.chestNumberStart !== null &&
      body.chestNumberStart !== ''
    ) {
      const parsedStart = Number(body.chestNumberStart);
      if (!Number.isInteger(parsedStart) || parsedStart < 1) {
        return NextResponse.json(
          { error: 'Validation Error: Chest number start must be a positive whole number (e.g. 1001, 2001).' },
          { status: 400 }
        );
      }
      if (existingCats.some(c => Number(c.chestNumberStart) === parsedStart)) {
        return NextResponse.json(
          { error: `Validation Error: Chest number start ${parsedStart} is already used by another category.` },
          { status: 400 }
        );
      }
      chestNumberStart = parsedStart;
    }

    const now = new Date().toISOString();
    const categoryDoc = {
      id,
      name,
      code,
      ageRange: typeof body.ageRange === 'string' ? body.ageRange.trim() : '',
      classRange: typeof body.classRange === 'string' ? body.classRange.trim() : '',
      eligibility: typeof body.eligibility === 'string' ? body.eligibility.trim() : '',
      status: body.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      enrolledCount: typeof body.enrolledCount === 'number' ? body.enrolledCount : 0,
      competitionsCount: typeof body.competitionsCount === 'number' ? body.competitionsCount : 0,
      participantEligibility,
      ...(targetValidation.eligibleCategoryIds ? { eligibleCategoryIds: targetValidation.eligibleCategoryIds } : {}),
      chestNumberMode,
      ...(chestNumberStart !== undefined ? { chestNumberStart } : {}),
      createdAt: now,
      updatedAt: now
    };

    await getAdminFestivalDoc(db, scope, 'categories', id).set(categoryDoc);
    const categories = await rebalanceCategoriesInFirestore(db, scope);
    const createdCategory = categories.find(c => c.id === id) || categoryDoc;

    return NextResponse.json({
      success: true,
      category: createdCategory,
      categories,
    }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
