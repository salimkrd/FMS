import { FieldValue } from 'firebase-admin/firestore';
import { getAdminFestivalCollection, getAdminFestivalDoc } from '@/lib/firebase/festivalApiScope';
import type { FestivalScopeTarget } from '@/lib/firebase/festivalScope';
import {
  rebalanceAutoCategoryChestStarts,
  type CategoryChestConfigLike,
} from '@/domain/chestNumbering';

export async function rebalanceCategoriesInFirestore(
  db: FirebaseFirestore.Firestore,
  scope: FestivalScopeTarget
): Promise<Array<Record<string, unknown>>> {
  const [catsSnap, partsSnap] = await Promise.all([
    getAdminFestivalCollection(db, scope, 'categories').get(),
    getAdminFestivalCollection(db, scope, 'participants').get(),
  ]);

  const countByCat = new Map<string, number>();
  for (const docSnap of partsSnap.docs) {
    const catId = String(docSnap.data().categoryId || '').trim();
    if (catId) {
      countByCat.set(catId, (countByCat.get(catId) || 0) + 1);
    }
  }

  const rawCategories = catsSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<CategoryChestConfigLike, 'id'> & Record<string, unknown>),
  }));

  const targetStarts = rebalanceAutoCategoryChestStarts(rawCategories, countByCat);
  const now = new Date().toISOString();
  const batch = db.batch();
  let hasWrites = false;

  const updatedCategories = rawCategories.map((cat) => {
    const nextStart = targetStarts.get(cat.id);
    const currentStart =
      Number.isInteger(Number(cat.chestNumberStart)) && Number(cat.chestNumberStart) >= 1
        ? Number(cat.chestNumberStart)
        : undefined;

    if (nextStart === undefined && currentStart !== undefined) {
      hasWrites = true;
      batch.update(getAdminFestivalDoc(db, scope, 'categories', cat.id), {
        chestNumberStart: FieldValue.delete(),
        updatedAt: now,
      });
      const copy = { ...cat };
      delete copy.chestNumberStart;
      return { ...copy, updatedAt: now };
    }

    if (nextStart !== undefined && nextStart !== currentStart) {
      hasWrites = true;
      batch.update(getAdminFestivalDoc(db, scope, 'categories', cat.id), {
        chestNumberStart: nextStart,
        updatedAt: now,
      });
      return { ...cat, chestNumberStart: nextStart, updatedAt: now };
    }

    return cat;
  });

  if (hasWrites) {
    await batch.commit();
  }

  return updatedCategories;
}
