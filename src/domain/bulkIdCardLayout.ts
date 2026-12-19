import { ID_CARD_DIMENSIONS } from '@/domain/idCardDesign';
import type { Participant } from '@/types/fest';

export type BulkIdCardDensity = 'AUTO' | 'EXACT_4' | 'LANDSCAPE_6' | 'LANDSCAPE_8' | 'COMPACT_9';

export type BulkIdCardSortOrder = 'CHEST' | 'NAME' | 'TEAM';

export interface A4IdCardGridLayout {
  density: Exclude<BulkIdCardDensity, 'AUTO'>;
  orientation: 'portrait' | 'landscape';
  pageWidthMm: number;
  pageHeightMm: number;
  columns: number;
  rows: number;
  cardsPerPage: number;
  cardWidthMm: number;
  cardHeightMm: number;
  scale: number;
  marginLeftMm: number;
  marginTopMm: number;
  gapXMm: number;
  gapYMm: number;
}

export interface A4IdCardSlot<T> {
  item: T;
  index: number;
  row: number;
  col: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}

export interface A4IdCardPage<T> {
  pageNumber: number;
  totalPages: number;
  slots: Array<A4IdCardSlot<T>>;
}

export const A4_PORTRAIT_MM = { width: 210, height: 297 } as const;
export const A4_LANDSCAPE_MM = { width: 297, height: 210 } as const;

export function resolveBulkIdCardDensity(
  totalCards: number,
  requested: BulkIdCardDensity = 'AUTO'
): Exclude<BulkIdCardDensity, 'AUTO'> {
  if (requested !== 'AUTO') return requested;
  return totalCards <= 4 ? 'EXACT_4' : 'LANDSCAPE_6';
}

export function calculateA4IdCardGridLayout(
  totalCards: number,
  requestedDensity: BulkIdCardDensity = 'AUTO'
): A4IdCardGridLayout {
  const density = resolveBulkIdCardDensity(Math.max(1, totalCards), requestedDensity);

  if (density === 'EXACT_4') {
    const columns = 2;
    const rows = 2;
    const gapXMm = 12;
    const gapYMm = 16;
    const cardWidthMm = ID_CARD_DIMENSIONS.widthMm; // 74
    const cardHeightMm = ID_CARD_DIMENSIONS.heightMm; // 105
    const gridW = columns * cardWidthMm + (columns - 1) * gapXMm;
    const gridH = rows * cardHeightMm + (rows - 1) * gapYMm;
    return {
      density,
      orientation: 'portrait',
      pageWidthMm: A4_PORTRAIT_MM.width,
      pageHeightMm: A4_PORTRAIT_MM.height,
      columns,
      rows,
      cardsPerPage: columns * rows,
      cardWidthMm,
      cardHeightMm,
      scale: 1,
      marginLeftMm: Number(((A4_PORTRAIT_MM.width - gridW) / 2).toFixed(2)),
      marginTopMm: Number(((A4_PORTRAIT_MM.height - gridH) / 2).toFixed(2)),
      gapXMm,
      gapYMm,
    };
  }

  if (density === 'LANDSCAPE_6') {
    const columns = 3;
    const rows = 2;
    const gapXMm = 8;
    const gapYMm = 6;
    const safeMarginX = 12;
    const safeMarginY = 8;
    const maxScaleX = (A4_LANDSCAPE_MM.width - safeMarginX * 2 - gapXMm * (columns - 1)) / (columns * ID_CARD_DIMENSIONS.widthMm);
    const maxScaleY = (A4_LANDSCAPE_MM.height - safeMarginY * 2 - gapYMm * (rows - 1)) / (rows * ID_CARD_DIMENSIONS.heightMm);
    const scale = Number(Math.min(1, maxScaleX, maxScaleY).toFixed(4));
    const cardWidthMm = Number((ID_CARD_DIMENSIONS.widthMm * scale).toFixed(2));
    const cardHeightMm = Number((ID_CARD_DIMENSIONS.heightMm * scale).toFixed(2));
    const gridW = columns * cardWidthMm + (columns - 1) * gapXMm;
    const gridH = rows * cardHeightMm + (rows - 1) * gapYMm;
    return {
      density,
      orientation: 'landscape',
      pageWidthMm: A4_LANDSCAPE_MM.width,
      pageHeightMm: A4_LANDSCAPE_MM.height,
      columns,
      rows,
      cardsPerPage: columns * rows,
      cardWidthMm,
      cardHeightMm,
      scale,
      marginLeftMm: Number(((A4_LANDSCAPE_MM.width - gridW) / 2).toFixed(2)),
      marginTopMm: Number(((A4_LANDSCAPE_MM.height - gridH) / 2).toFixed(2)),
      gapXMm,
      gapYMm,
    };
  }

  if (density === 'LANDSCAPE_8') {
    const columns = 4;
    const rows = 2;
    const gapXMm = 6;
    const gapYMm = 6;
    const safeMarginX = 10;
    const safeMarginY = 8;
    const maxScaleX = (A4_LANDSCAPE_MM.width - safeMarginX * 2 - gapXMm * (columns - 1)) / (columns * ID_CARD_DIMENSIONS.widthMm);
    const maxScaleY = (A4_LANDSCAPE_MM.height - safeMarginY * 2 - gapYMm * (rows - 1)) / (rows * ID_CARD_DIMENSIONS.heightMm);
    const scale = Number(Math.min(1, maxScaleX, maxScaleY).toFixed(4));
    const cardWidthMm = Number((ID_CARD_DIMENSIONS.widthMm * scale).toFixed(2));
    const cardHeightMm = Number((ID_CARD_DIMENSIONS.heightMm * scale).toFixed(2));
    const gridW = columns * cardWidthMm + (columns - 1) * gapXMm;
    const gridH = rows * cardHeightMm + (rows - 1) * gapYMm;
    return {
      density,
      orientation: 'landscape',
      pageWidthMm: A4_LANDSCAPE_MM.width,
      pageHeightMm: A4_LANDSCAPE_MM.height,
      columns,
      rows,
      cardsPerPage: columns * rows,
      cardWidthMm,
      cardHeightMm,
      scale,
      marginLeftMm: Number(((A4_LANDSCAPE_MM.width - gridW) / 2).toFixed(2)),
      marginTopMm: Number(((A4_LANDSCAPE_MM.height - gridH) / 2).toFixed(2)),
      gapXMm,
      gapYMm,
    };
  }

  // COMPACT_9: 3x3 on Portrait A4
  const columns = 3;
  const rows = 3;
  const gapXMm = 6;
  const gapYMm = 6;
  const safeMarginX = 8;
  const safeMarginY = 10;
  const maxScaleX = (A4_PORTRAIT_MM.width - safeMarginX * 2 - gapXMm * (columns - 1)) / (columns * ID_CARD_DIMENSIONS.widthMm);
  const maxScaleY = (A4_PORTRAIT_MM.height - safeMarginY * 2 - gapYMm * (rows - 1)) / (rows * ID_CARD_DIMENSIONS.heightMm);
  const scale = Number(Math.min(1, maxScaleX, maxScaleY).toFixed(4));
  const cardWidthMm = Number((ID_CARD_DIMENSIONS.widthMm * scale).toFixed(2));
  const cardHeightMm = Number((ID_CARD_DIMENSIONS.heightMm * scale).toFixed(2));
  const gridW = columns * cardWidthMm + (columns - 1) * gapXMm;
  const gridH = rows * cardHeightMm + (rows - 1) * gapYMm;
  return {
    density,
    orientation: 'portrait',
    pageWidthMm: A4_PORTRAIT_MM.width,
    pageHeightMm: A4_PORTRAIT_MM.height,
    columns,
    rows,
    cardsPerPage: columns * rows,
    cardWidthMm,
    cardHeightMm,
    scale,
    marginLeftMm: Number(((A4_PORTRAIT_MM.width - gridW) / 2).toFixed(2)),
    marginTopMm: Number(((A4_PORTRAIT_MM.height - gridH) / 2).toFixed(2)),
    gapXMm,
    gapYMm,
  };
}

export function paginateIdCardsForA4<T>(
  items: ReadonlyArray<T>,
  requestedDensity: BulkIdCardDensity = 'AUTO'
): {
  layout: A4IdCardGridLayout;
  pages: Array<A4IdCardPage<T>>;
} {
  const layout = calculateA4IdCardGridLayout(items.length, requestedDensity);
  if (items.length === 0) {
    return { layout, pages: [] };
  }

  const totalPages = Math.ceil(items.length / layout.cardsPerPage);
  const pages: Array<A4IdCardPage<T>> = [];

  for (let p = 0; p < totalPages; p++) {
    const startIdx = p * layout.cardsPerPage;
    const chunk = items.slice(startIdx, startIdx + layout.cardsPerPage);
    const slots: Array<A4IdCardSlot<T>> = chunk.map((item, offset) => {
      const row = Math.floor(offset / layout.columns);
      const col = offset % layout.columns;
      const xMm = Number((layout.marginLeftMm + col * (layout.cardWidthMm + layout.gapXMm)).toFixed(2));
      const yMm = Number((layout.marginTopMm + row * (layout.cardHeightMm + layout.gapYMm)).toFixed(2));
      return {
        item,
        index: startIdx + offset,
        row,
        col,
        xMm,
        yMm,
        widthMm: layout.cardWidthMm,
        heightMm: layout.cardHeightMm,
      };
    });
    pages.push({
      pageNumber: p + 1,
      totalPages,
      slots,
    });
  }

  return { layout, pages };
}

function compareBibs(a: Participant, b: Participant): number {
  return String(a.bib || '').localeCompare(String(b.bib || ''), undefined, { numeric: true });
}

export function sortParticipantsForBulkIdExport(
  participants: ReadonlyArray<Participant>,
  sortOrder: BulkIdCardSortOrder = 'CHEST'
): Participant[] {
  return [...participants].sort((a, b) => {
    if (sortOrder === 'NAME') {
      return (
        String(a.name || '').localeCompare(String(b.name || '')) ||
        compareBibs(a, b)
      );
    }
    if (sortOrder === 'TEAM') {
      return (
        String(a.teamName || '').localeCompare(String(b.teamName || '')) ||
        compareBibs(a, b) ||
        String(a.name || '').localeCompare(String(b.name || ''))
      );
    }
    return (
      String(a.categoryName || '').localeCompare(String(b.categoryName || '')) ||
      compareBibs(a, b) ||
      String(a.name || '').localeCompare(String(b.name || ''))
    );
  });
}

export function partitionPrintableParticipants(
  participants: ReadonlyArray<Participant>
): {
  printable: Participant[];
  missingBib: Participant[];
  missingBibCount: number;
} {
  const printable: Participant[] = [];
  const missingBib: Participant[] = [];
  for (const participant of participants) {
    if (String(participant.bib || '').trim().length > 0) {
      printable.push(participant);
    } else {
      missingBib.push(participant);
    }
  }
  return {
    printable,
    missingBib,
    missingBibCount: missingBib.length,
  };
}

export function filterParticipantsForBulkIdExport(
  participants: ReadonlyArray<Participant>,
  selectedCategoryIds: ReadonlyArray<string>,
  options?: { teamId?: string; search?: string; sortOrder?: BulkIdCardSortOrder; strictCategorySelection?: boolean }
): Participant[] {
  const categorySet = new Set(selectedCategoryIds.map(id => id.trim()).filter(Boolean));
  const includeAllCategories = options?.strictCategorySelection
    ? categorySet.has('ALL')
    : categorySet.size === 0 || categorySet.has('ALL');
  const teamFilter = options?.teamId?.trim() || 'ALL';
  const query = (options?.search || '').trim().toLowerCase();

  const matching = participants.filter(p => {
    if (!includeAllCategories && !categorySet.has(p.categoryId)) return false;
    if (teamFilter !== 'ALL' && p.teamId !== teamFilter) return false;
    if (query) {
      const matches =
        (p.name || '').toLowerCase().includes(query) ||
        (p.bib || '').toLowerCase().includes(query) ||
        (p.teamName || '').toLowerCase().includes(query) ||
        (p.categoryName || '').toLowerCase().includes(query);
      if (!matches) return false;
    }
    return true;
  });

  return sortParticipantsForBulkIdExport(matching, options?.sortOrder || 'CHEST');
}
