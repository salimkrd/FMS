import { randomUUID } from 'node:crypto';
import ExcelJS from 'exceljs';
import { getAdminDb } from '@/lib/firebase/admin';
import { getAdminFestivalCollection, getAdminFestivalDoc } from '@/lib/firebase/festivalApiScope';
import type { FestivalScopeTarget } from '@/lib/firebase/festivalScope';
import { getNextCompetitionCode, normalizeCompetitionCode } from '@/domain/competitionCode';
import {
  computeNextCategoryChestNumber,
  formatChestNumber,
  getParticipantChestCounterDocId,
  resolveCategoryChestStarts,
  type CategoryChestConfigLike,
} from '@/domain/chestNumbering';
import { TeamService } from '@/services/teamService';
import { resolveCategoryEligibilityPolicy } from '@/domain/eligibility';
import type {
  Category,
  CategoryParticipantEligibility,
  Competition,
  CompetitionPerformanceMode,
  CompetitionType,
  JudgingCriterion,
  Participant,
  Team,
} from '@/types/fest';
import type { FirestoreTeamPrivate } from '@/types/firestore';

export type ImportSheetKey = 'categories' | 'teams' | 'competitions' | 'participants';

export interface ImportIssue {
  sheet: ImportSheetKey | 'workbook';
  rowNumber: number;
  message: string;
}

export interface ParsedCategoryRow {
  rowNumber: number;
  code: string;
  name: string;
  ageRange: string;
  classRange: string;
  eligibility: string;
  participantEligibility: CategoryParticipantEligibility;
  eligibleCategories?: string[];
  chestNumberStart?: number;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface ParsedTeamRow {
  rowNumber: number;
  code: string;
  name: string;
  color: string;
  zone: string;
  status: 'ACTIVE' | 'DISABLED';
}

export interface ParsedCompetitionRow {
  rowNumber: number;
  code: string;
  name: string;
  categoryCode: string;
  categoryName: string;
  type: CompetitionType;
  performanceMode: CompetitionPerformanceMode;
  groupSize: number;
  durationMinutes: number;
  maxEntriesPerTeam: number;
  criteria: JudgingCriterion[];
}

export interface ParsedParticipantRow {
  rowNumber: number;
  name: string;
  teamCode: string;
  teamName: string;
  categoryCode: string;
  categoryName: string;
  classGrade: string;
  dob: string;
  place: string;
  phone: string;
  email: string;
  remarks: string;
  erpExternalId?: string;
}

export interface ParsedSetupWorkbook {
  categories: ParsedCategoryRow[];
  teams: ParsedTeamRow[];
  competitions: ParsedCompetitionRow[];
  participants: ParsedParticipantRow[];
  detectedSheets: ImportSheetKey[];
}

export interface EntityImportSummary {
  totalRows: number;
  toCreate: number;
  skippedDuplicates: number;
  errors: number;
}

export interface BulkImportPreviewResult {
  canCommit: boolean;
  detectedSheets: ImportSheetKey[];
  summary: Record<ImportSheetKey, EntityImportSummary>;
  errors: ImportIssue[];
  warnings: ImportIssue[];
  sampleCreates: {
    categories: Array<{ code: string; name: string }>;
    teams: Array<{ code: string; name: string }>;
    competitions: Array<{ code: string; name: string; categoryName: string; type: CompetitionType }>;
    participants: Array<{ name: string; teamCode: string; categoryName: string; dob: string }>;
  };
}

export interface CategoryChestRangeSummary {
  categoryId: string;
  categoryName: string;
  from: string;
  to: string;
}

export interface BulkImportCommitResult extends BulkImportPreviewResult {
  committed: true;
  createdCounts: Record<ImportSheetKey, number>;
  assignedChestRanges?: CategoryChestRangeSummary[];
}

const DEFAULT_TEAM_PALETTE = [
  '#2563EB',
  '#0D9488',
  '#D97706',
  '#DC2626',
  '#7C3AED',
  '#059669',
  '#DB2777',
  '#4F46E5',
];

export const DEFAULT_JUDGING_CRITERIA: JudgingCriterion[] = [
  { id: 'cr-1', name: 'Subject Mastery & Accuracy', maxMarks: 35 },
  { id: 'cr-2', name: 'Artistic Delivery & Articulation', maxMarks: 35 },
  { id: 'cr-3', name: 'Overall Impression & Timing', maxMarks: 30 },
];

function normalizeHeaderKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

export function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value).trim();
  if (value instanceof Date) {
    const year = value.getUTCFullYear();
    const month = String(value.getUTCMonth() + 1).padStart(2, '0');
    const day = String(value.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  if (typeof value === 'object') {
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text || '').join('').trim();
    }
    if ('text' in value && typeof value.text === 'string') {
      return value.text.trim();
    }
    if ('result' in value && value.result !== undefined) {
      return cellToString(value.result as ExcelJS.CellValue);
    }
  }
  return String(value).trim();
}

export function normalizeDobValue(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const year = raw.getUTCFullYear();
    const month = String(raw.getUTCMonth() + 1).padStart(2, '0');
    const day = String(raw.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 1000 && raw < 100000) {
    // Excel serial date (epoch 1899-12-30)
    const utcMs = Date.UTC(1899, 11, 30) + Math.round(raw) * 86400000;
    const d = new Date(utcMs);
    return d.toISOString().slice(0, 10);
  }
  const str = String(raw).trim();
  if (!str) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  // Support YYYY/MM/DD or YYYY.MM.DD
  const ymdSlash = /^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/.exec(str);
  if (ymdSlash) {
    return `${ymdSlash[1]}-${ymdSlash[2].padStart(2, '0')}-${ymdSlash[3].padStart(2, '0')}`;
  }

  // Support DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(str);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // Fallback ISO timestamp prefix
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    return str.slice(0, 10);
  }
  return str;
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function parseCriteriaString(raw: string): JudgingCriterion[] {
  const clean = raw.trim();
  if (!clean) {
    return DEFAULT_JUDGING_CRITERIA.map((c) => ({ ...c }));
  }

  if (clean.startsWith('[')) {
    try {
      const parsed = JSON.parse(clean) as Array<{ id?: string; name?: string; maxMarks?: number }>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const list = parsed
          .map((item, idx) => ({
            id: item.id?.trim() || `cr-${idx + 1}`,
            name: String(item.name || '').trim(),
            maxMarks: Math.max(1, Number(item.maxMarks) || 25),
          }))
          .filter((c) => c.name.length > 0);
        if (list.length > 0) return list;
      }
    } catch {
      // Fall through to delimiter format
    }
  }

  const parts = clean
    .split(/[;\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const criteria: JudgingCriterion[] = [];
  parts.forEach((part, idx) => {
    const colonIdx = part.lastIndexOf(':');
    if (colonIdx > 0) {
      const name = part.slice(0, colonIdx).trim();
      const marks = Number(part.slice(colonIdx + 1).trim());
      if (name && Number.isFinite(marks) && marks > 0) {
        criteria.push({ id: `cr-${idx + 1}`, name, maxMarks: Math.round(marks) });
      }
    } else if (part) {
      criteria.push({ id: `cr-${idx + 1}`, name: part, maxMarks: 25 });
    }
  });

  return criteria.length > 0 ? criteria : DEFAULT_JUDGING_CRITERIA.map((c) => ({ ...c }));
}

function readSheetRows(sheet: ExcelJS.Worksheet): Array<{ rowNumber: number; record: Record<string, string> }> {
  const headerRow = sheet.getRow(1);
  const colToKey = new Map<number, string>();
  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const normalized = normalizeHeaderKey(cellToString(cell.value));
    if (normalized) colToKey.set(colNumber, normalized);
  });

  const rows: Array<{ rowNumber: number; record: Record<string, string> }> = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const record: Record<string, string> = {};
    let hasValue = false;
    colToKey.forEach((key, colNumber) => {
      const cell = row.getCell(colNumber);
      const val =
        key.includes('dob') || key.includes('birthdate') || key.includes('dateofbirth')
          ? normalizeDobValue(
              typeof cell.value === 'object' && cell.value && 'result' in cell.value
                ? cell.value.result
                : cell.value
            )
          : cellToString(cell.value);
      if (val) hasValue = true;
      record[key] = val;
    });
    if (hasValue) {
      rows.push({ rowNumber, record });
    }
  });
  return rows;
}

function pickField(record: Record<string, string>, aliases: string[]): string {
  for (const alias of aliases) {
    const val = record[normalizeHeaderKey(alias)];
    if (val !== undefined && val !== '') return val;
  }
  return '';
}

function normalizeHexColor(raw: string, fallbackIndex: number): string {
  const clean = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toUpperCase();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toUpperCase()}`;
  return DEFAULT_TEAM_PALETTE[fallbackIndex % DEFAULT_TEAM_PALETTE.length];
}

export async function parseSetupWorkbookBuffer(buffer: Buffer | ArrayBuffer): Promise<ParsedSetupWorkbook> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as ArrayBuffer);

  const detectedSheets: ImportSheetKey[] = [];
  const categories: ParsedCategoryRow[] = [];
  const teams: ParsedTeamRow[] = [];
  const competitions: ParsedCompetitionRow[] = [];
  const participants: ParsedParticipantRow[] = [];

  for (const sheet of workbook.worksheets) {
    const sheetName = sheet.name.trim().toLowerCase();
    if (sheetName === 'categories' || sheetName === 'category') {
      detectedSheets.push('categories');
      for (const { rowNumber, record } of readSheetRows(sheet)) {
        const rawEligibility = pickField(record, ['participantEligibility', 'eligibilityMode', 'access'])
          .toUpperCase()
          .replace(/[\s-]+/g, '_');
        const participantEligibility: CategoryParticipantEligibility =
          rawEligibility === 'OPEN_TO_ALL'
            ? 'OPEN_TO_ALL'
            : rawEligibility === 'OPEN_TO_SELECTED'
              ? 'OPEN_TO_SELECTED'
              : 'CATEGORY_ONLY';
        const rawEligibleTargets = pickField(record, [
          'eligibleCategories',
          'eligibleCategoryCodes',
          'eligibleCategoryIds',
          'targetCategories',
          'selectedCategories',
        ]);
        const eligibleCategories = rawEligibleTargets
          ? rawEligibleTargets
              .split(/[,;]+/)
              .map((token) => token.trim())
              .filter(Boolean)
          : undefined;
        const rawStatus = pickField(record, ['status']).toUpperCase();
        const rawChestStart = Number(
          pickField(record, ['chestNumberStart', 'chestNoStart', 'chestStart', 'startingChestNo'])
        );
        categories.push({
          rowNumber,
          code: pickField(record, ['code', 'categoryCode']).toUpperCase(),
          name: pickField(record, ['name', 'categoryName', 'title']),
          ageRange: pickField(record, ['ageRange', 'age']),
          classRange: pickField(record, ['classRange', 'classes', 'gradeRange']),
          eligibility: pickField(record, ['eligibility', 'description', 'notes']),
          participantEligibility,
          ...(eligibleCategories && eligibleCategories.length > 0 ? { eligibleCategories } : {}),
          ...(Number.isInteger(rawChestStart) && rawChestStart > 0 ? { chestNumberStart: rawChestStart } : {}),
          status: rawStatus === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
        });
      }
    } else if (sheetName === 'teams' || sheetName === 'team' || sheetName === 'houses') {
      detectedSheets.push('teams');
      readSheetRows(sheet).forEach(({ rowNumber, record }, idx) => {
        const name = pickField(record, ['name', 'teamName', 'houseName']);
        const rawCode = pickField(record, ['code', 'teamCode', 'houseCode']).toUpperCase();
        const rawStatus = pickField(record, ['status']).toUpperCase();
        teams.push({
          rowNumber,
          code: rawCode || (name ? TeamService.generateTeamCode(name) : ''),
          name,
          color: normalizeHexColor(pickField(record, ['color', 'hexColor']), idx),
          zone: pickField(record, ['zone', 'wing', 'campus']) || 'Campus Center',
          status: rawStatus === 'DISABLED' ? 'DISABLED' : 'ACTIVE',
        });
      });
    } else if (sheetName === 'competitions' || sheetName === 'competition' || sheetName === 'events') {
      detectedSheets.push('competitions');
      for (const { rowNumber, record } of readSheetRows(sheet)) {
        const rawType = pickField(record, ['type', 'format']).toUpperCase();
        const type: CompetitionType = rawType === 'GROUP' ? 'GROUP' : 'SOLO';
        const rawMode = pickField(record, ['performanceMode', 'mode', 'stageMode']).toUpperCase();
        const performanceMode: CompetitionPerformanceMode =
          rawMode === 'OFF_STAGE' || rawMode === 'OFFSTAGE' || rawMode === 'OFF STAGE'
            ? 'OFF_STAGE'
            : 'STAGE';
        const groupSizeRaw = Number(pickField(record, ['groupSize', 'membersPerGroup']));
        const durationRaw = Number(pickField(record, ['durationMinutes', 'duration']));
        const maxEntriesRaw = Number(pickField(record, ['maxEntriesPerTeam', 'maxEntries']));

        competitions.push({
          rowNumber,
          code: normalizeCompetitionCode(pickField(record, ['code', 'competitionCode'])),
          name: pickField(record, ['name', 'competitionName', 'title']),
          categoryCode: pickField(record, ['categoryCode', 'catCode']).toUpperCase(),
          categoryName: pickField(record, ['categoryName', 'category']),
          type,
          performanceMode,
          groupSize: type === 'GROUP' ? (Number.isFinite(groupSizeRaw) && groupSizeRaw >= 2 ? Math.round(groupSizeRaw) : 2) : 1,
          durationMinutes: Number.isFinite(durationRaw) && durationRaw > 0 ? Math.round(durationRaw) : 60,
          maxEntriesPerTeam: Number.isFinite(maxEntriesRaw) && maxEntriesRaw > 0 ? Math.round(maxEntriesRaw) : 2,
          criteria: parseCriteriaString(pickField(record, ['criteria', 'judgingCriteria'])),
        });
      }
    } else if (sheetName === 'participants' || sheetName === 'participant' || sheetName === 'students') {
      detectedSheets.push('participants');
      for (const { rowNumber, record } of readSheetRows(sheet)) {
        participants.push({
          rowNumber,
          name: pickField(record, ['name', 'participantName', 'studentName', 'fullName']),
          teamCode: pickField(record, ['teamCode', 'houseCode']).toUpperCase(),
          teamName: pickField(record, ['teamName', 'team', 'house', 'houseName']),
          categoryCode: pickField(record, ['categoryCode', 'catCode']).toUpperCase(),
          categoryName: pickField(record, ['categoryName', 'category']),
          classGrade: pickField(record, ['classGrade', 'class', 'grade']),
          dob: pickField(record, ['dob', 'dobyyyymmdd', 'dateOfBirth', 'birthDate']),
          place: pickField(record, ['place', 'locality', 'city']),
          phone: pickField(record, ['phone', 'mobile', 'contact']),
          email: pickField(record, ['email']),
          remarks: pickField(record, ['remarks', 'notes']),
        });
      }
    }
  }

  return {
    categories,
    teams,
    competitions,
    participants,
    detectedSheets: Array.from(new Set(detectedSheets)),
  };
}

export interface PlannedImportData {
  preview: BulkImportPreviewResult;
  categoriesToCreate: Array<Omit<Category, 'enrolledCount' | 'competitionsCount'> & { enrolledCount: number; competitionsCount: number; createdAt: string; updatedAt: string }>;
  teamsToCreate: Array<{ publicDoc: Team & { createdAt: string; updatedAt: string }; privateDoc: FirestoreTeamPrivate }>;
  competitionsToCreate: Array<Competition & { createdAt: string; updatedAt: string }>;
  participantsToCreate: Array<Omit<Participant, 'bib'> & { erpExternalId?: string; createdAt: string; updatedAt: string }>;
}

interface ExistingFestivalSnapshot {
  categories: Category[];
  teams: Team[];
  competitions: Competition[];
  participants: Array<Participant & { erpExternalId?: string }>;
}

function normKey(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function buildParticipantDedupeKey(teamId: string, name: string, dob: string): string {
  return `${teamId}::${normKey(name)}::${dob.trim()}`;
}

export function planBulkImport(
  parsed: ParsedSetupWorkbook,
  existing: ExistingFestivalSnapshot
): PlannedImportData {
  const errors: ImportIssue[] = [];
  const warnings: ImportIssue[] = [];
  const now = new Date().toISOString();

  if (parsed.detectedSheets.length === 0) {
    errors.push({
      sheet: 'workbook',
      rowNumber: 1,
      message: 'No valid sheets found. Expected sheets named Categories, Teams, Competitions, or Participants.',
    });
  }

  // Lookup maps (include existing + newly planned)
  const categoryById = new Map<string, { id: string; name: string; code: string; policy: CategoryParticipantEligibility }>();
  const categoryByCode = new Map<string, { id: string; name: string; code: string; policy: CategoryParticipantEligibility }>();
  const categoryByName = new Map<string, { id: string; name: string; code: string; policy: CategoryParticipantEligibility }>();
  for (const cat of existing.categories) {
    const policy = resolveCategoryEligibilityPolicy(cat);
    const meta = { id: cat.id, name: cat.name, code: cat.code, policy };
    categoryById.set(cat.id, meta);
    if (cat.code) categoryByCode.set(cat.code.trim().toUpperCase(), meta);
    if (cat.name) categoryByName.set(normKey(cat.name), meta);
  }

  const teamByCode = new Map<string, { id: string; name: string; code: string }>();
  const teamByName = new Map<string, { id: string; name: string; code: string }>();
  for (const team of existing.teams) {
    if (team.code) teamByCode.set(team.code.trim().toUpperCase(), { id: team.id, name: team.name, code: team.code });
    if (team.name) teamByName.set(normKey(team.name), { id: team.id, name: team.name, code: team.code });
  }

  const existingCompNameCat = new Set<string>(
    existing.competitions.map((c) => `${normKey(c.name)}::${c.categoryId}`)
  );
  const plannedCompRecordsForNextCode: Array<{ code: string }> = existing.competitions.map((c) => ({ code: c.code }));

  const existingParticipantKeys = new Set<string>();
  const existingErpIds = new Set<string>();
  for (const p of existing.participants) {
    existingParticipantKeys.add(buildParticipantDedupeKey(p.teamId, p.name, p.dob || ''));
    if (p.erpExternalId) existingErpIds.add(p.erpExternalId.trim());
  }

  // 1. Categories
  const categoriesToCreate: PlannedImportData['categoriesToCreate'] = [];
  const pendingSelectedTargets = new Map<string, { rowNumber: number; tokens: string[] }>();
  let catSkipped = 0;
  let catErrors = 0;

  for (const row of parsed.categories) {
    if (!row.code || !row.name) {
      catErrors += 1;
      errors.push({
        sheet: 'categories',
        rowNumber: row.rowNumber,
        message: 'Category Code and Name are both required.',
      });
      continue;
    }

    if (categoryByCode.has(row.code) || categoryByName.has(normKey(row.name))) {
      catSkipped += 1;
      warnings.push({
        sheet: 'categories',
        rowNumber: row.rowNumber,
        message: `Skipped duplicate category "${row.name}" (${row.code}).`,
      });
      continue;
    }

    const id = `cat-${randomUUID().slice(0, 8)}`;
    const isOpenTier =
      row.participantEligibility === 'OPEN_TO_ALL' ||
      row.participantEligibility === 'OPEN_TO_SELECTED';
    if (row.participantEligibility === 'OPEN_TO_SELECTED') {
      pendingSelectedTargets.set(id, {
        rowNumber: row.rowNumber,
        tokens: row.eligibleCategories || [],
      });
    }
    const entry = {
      id,
      code: row.code,
      name: row.name,
      ageRange: row.ageRange,
      classRange: row.classRange,
      eligibility: row.eligibility,
      participantEligibility: row.participantEligibility,
      chestNumberMode: (!isOpenTier && row.chestNumberStart ? 'MANUAL' : 'AUTO') as 'AUTO' | 'MANUAL',
      ...(!isOpenTier && row.chestNumberStart ? { chestNumberStart: row.chestNumberStart } : {}),
      status: row.status,
      enrolledCount: 0,
      competitionsCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    categoriesToCreate.push(entry);
    const meta = { id, name: row.name, code: row.code, policy: row.participantEligibility };
    categoryById.set(id, meta);
    categoryByCode.set(row.code, meta);
    categoryByName.set(normKey(row.name), meta);
  }

  // Second pass: resolve OPEN_TO_SELECTED eligibleCategoryIds across existing + newly created categories
  for (let i = categoriesToCreate.length - 1; i >= 0; i--) {
    const cat = categoriesToCreate[i];
    if (cat.participantEligibility !== 'OPEN_TO_SELECTED') continue;
    const pending = pendingSelectedTargets.get(cat.id);
    const tokens = pending?.tokens || [];
    const resolvedIds: string[] = [];
    const unresolved: string[] = [];
    const invalidOpenRefs: string[] = [];

    for (const token of tokens) {
      const target =
        categoryByCode.get(token.trim().toUpperCase()) ||
        categoryByName.get(normKey(token)) ||
        categoryById.get(token.trim());
      if (!target) {
        unresolved.push(token);
        continue;
      }
      if (target.id === cat.id || target.policy !== 'CATEGORY_ONLY') {
        invalidOpenRefs.push(token);
        continue;
      }
      if (!resolvedIds.includes(target.id)) {
        resolvedIds.push(target.id);
      }
    }

    if (unresolved.length > 0 || invalidOpenRefs.length > 0 || resolvedIds.length === 0) {
      catErrors += 1;
      categoriesToCreate.splice(i, 1);
      const reasons: string[] = [];
      if (unresolved.length > 0) reasons.push(`unknown category reference(s): ${unresolved.join(', ')}`);
      if (invalidOpenRefs.length > 0) reasons.push(`invalid non-restricted target(s): ${invalidOpenRefs.join(', ')}`);
      if (resolvedIds.length === 0 && reasons.length === 0) {
        reasons.push('specify at least 1 valid target category in Eligible Categories');
      }
      errors.push({
        sheet: 'categories',
        rowNumber: pending?.rowNumber || 1,
        message: `Category "${cat.name}" (${cat.code}) uses OPEN_TO_SELECTED: ${reasons.join('; ')}.`,
      });
      continue;
    }

    cat.eligibleCategoryIds = resolvedIds;
  }

  // Assign category-wise starting chest numbers (1001, 2001, 3001, 4001...) ordered from lowest to highest tier
  // OPEN_TO_ALL categories are skipped automatically.
  if (categoriesToCreate.length > 0) {
    const resolvedStarts = resolveCategoryChestStarts([
      ...existing.categories,
      ...categoriesToCreate,
    ]);
    for (const cat of categoriesToCreate) {
      const assignedStart = resolvedStarts.get(cat.id);
      if (assignedStart !== undefined) {
        cat.chestNumberStart = assignedStart;
      } else {
        delete cat.chestNumberStart;
      }
    }
  }

  // 2. Teams (always AWAITING_MANAGER on bulk import)
  const teamsToCreate: PlannedImportData['teamsToCreate'] = [];
  let teamSkipped = 0;
  let teamErrors = 0;

  for (const row of parsed.teams) {
    if (!row.name) {
      teamErrors += 1;
      errors.push({
        sheet: 'teams',
        rowNumber: row.rowNumber,
        message: 'Team Name is required.',
      });
      continue;
    }

    const existingMatch = teamByName.get(normKey(row.name)) || (row.code ? teamByCode.get(row.code) : undefined);
    if (existingMatch) {
      teamSkipped += 1;
      warnings.push({
        sheet: 'teams',
        rowNumber: row.rowNumber,
        message: `Skipped duplicate team "${row.name}" (${row.code}).`,
      });
      continue;
    }

    const teamId = TeamService.generateTeamId(row.name);
    const publicDoc: Team & { createdAt: string; updatedAt: string } = {
      id: teamId,
      name: row.name,
      code: row.code,
      color: row.color,
      zone: row.zone,
      managerName: '',
      managerEmail: '',
      managerPhone: '',
      contestantsCount: 0,
      eventsCount: 0,
      totalPoints: 0,
      soloPoints: 0,
      groupPoints: 0,
      rank: 0,
      firstCount: 0,
      secondCount: 0,
      thirdCount: 0,
      portalAccess: false,
      status: row.status,
      provisioningStatus: 'AWAITING_MANAGER',
      invitationStatus: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };
    const privateDoc: FirestoreTeamPrivate = {
      teamId,
      managerName: '',
      managerEmail: '',
      managerPhone: '',
      portalAccess: false,
      provisioningStatus: 'AWAITING_MANAGER',
      invitationStatus: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };

    teamsToCreate.push({ publicDoc, privateDoc });
    teamByCode.set(row.code, { id: teamId, name: row.name, code: row.code });
    teamByName.set(normKey(row.name), { id: teamId, name: row.name, code: row.code });
  }

  // 3. Competitions
  const competitionsToCreate: PlannedImportData['competitionsToCreate'] = [];
  let compSkipped = 0;
  let compErrors = 0;

  for (const row of parsed.competitions) {
    if (!row.name) {
      compErrors += 1;
      errors.push({
        sheet: 'competitions',
        rowNumber: row.rowNumber,
        message: 'Competition Name is required.',
      });
      continue;
    }

    const matchedCat =
      (row.categoryCode ? categoryByCode.get(row.categoryCode) : undefined) ||
      (row.categoryName ? categoryByName.get(normKey(row.categoryName)) : undefined);

    if (!matchedCat) {
      compErrors += 1;
      errors.push({
        sheet: 'competitions',
        rowNumber: row.rowNumber,
        message: `Category "${row.categoryCode || row.categoryName || '(blank)'}" not found in Categories sheet or existing festival.`,
      });
      continue;
    }

    const compKey = `${normKey(row.name)}::${matchedCat.id}`;
    if (existingCompNameCat.has(compKey)) {
      compSkipped += 1;
      warnings.push({
        sheet: 'competitions',
        rowNumber: row.rowNumber,
        message: `Skipped duplicate competition "${row.name.trim()}" in category "${matchedCat.name}".`,
      });
      continue;
    }

    // Always let the system assign a fresh sequential code regardless of imported file code
    const code = getNextCompetitionCode(plannedCompRecordsForNextCode);
    existingCompNameCat.add(compKey);
    plannedCompRecordsForNextCode.push({ code });

    competitionsToCreate.push({
      id: `cmp-${randomUUID().slice(0, 8)}`,
      code,
      name: row.name.trim(),
      categoryId: matchedCat.id,
      categoryName: matchedCat.name,
      type: row.type,
      performanceMode: row.performanceMode,
      groupSize: row.type === 'GROUP' ? Math.max(2, row.groupSize) : 1,
      entriesCount: 0,
      stageId: '',
      stageName: '',
      assignedJudges: [],
      status: 'SCHEDULED',
      date: '',
      timeSlot: '',
      durationMinutes: row.durationMinutes,
      maxEntriesPerTeam: row.maxEntriesPerTeam,
      criteria: row.criteria,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 4. Participants
  const participantsToCreate: PlannedImportData['participantsToCreate'] = [];
  let partSkipped = 0;
  let partErrors = 0;

  for (const row of parsed.participants) {
    if (!row.name) {
      partErrors += 1;
      errors.push({
        sheet: 'participants',
        rowNumber: row.rowNumber,
        message: 'Participant Name is required.',
      });
      continue;
    }

    const matchedTeam =
      (row.teamCode ? teamByCode.get(row.teamCode) : undefined) ||
      (row.teamName ? teamByName.get(normKey(row.teamName)) : undefined);
    if (!matchedTeam) {
      partErrors += 1;
      errors.push({
        sheet: 'participants',
        rowNumber: row.rowNumber,
        message: `Team "${row.teamCode || row.teamName || '(blank)'}" not found in Teams sheet or existing festival.`,
      });
      continue;
    }

    const matchedCat =
      (row.categoryCode ? categoryByCode.get(row.categoryCode) : undefined) ||
      (row.categoryName ? categoryByName.get(normKey(row.categoryName)) : undefined);
    if (!matchedCat) {
      partErrors += 1;
      errors.push({
        sheet: 'participants',
        rowNumber: row.rowNumber,
        message: `Category "${row.categoryCode || row.categoryName || '(blank)'}" not found in Categories sheet or existing festival.`,
      });
      continue;
    }

    if (row.dob && !isValidIsoDate(row.dob)) {
      partErrors += 1;
      errors.push({
        sheet: 'participants',
        rowNumber: row.rowNumber,
        message: `Invalid DOB "${row.dob}". Expected YYYY-MM-DD (or DD-MM-YYYY).`,
      });
      continue;
    }

    if (row.erpExternalId && existingErpIds.has(row.erpExternalId)) {
      partSkipped += 1;
      warnings.push({
        sheet: 'participants',
        rowNumber: row.rowNumber,
        message: `Skipped existing ERP student "${row.name}" (ID: ${row.erpExternalId}).`,
      });
      continue;
    }

    const dedupeKey = buildParticipantDedupeKey(matchedTeam.id, row.name, row.dob);
    if (existingParticipantKeys.has(dedupeKey)) {
      partSkipped += 1;
      warnings.push({
        sheet: 'participants',
        rowNumber: row.rowNumber,
        message: `Skipped duplicate participant "${row.name}" in team "${matchedTeam.code}".`,
      });
      continue;
    }

    existingParticipantKeys.add(dedupeKey);
    if (row.erpExternalId) existingErpIds.add(row.erpExternalId);

    participantsToCreate.push({
      id: `part-${randomUUID()}`,
      name: row.name,
      place: row.place.slice(0, 100),
      email: row.email,
      phone: row.phone,
      teamId: matchedTeam.id,
      teamCode: matchedTeam.code,
      teamName: matchedTeam.name,
      categoryId: matchedCat.id,
      categoryName: matchedCat.name,
      classGrade: row.classGrade,
      dob: row.dob,
      photoUrl: '',
      registeredEventIds: [],
      idStatus: 'GENERATED',
      remarks: row.remarks,
      ...(row.erpExternalId ? { erpExternalId: row.erpExternalId } : {}),
      createdAt: now,
      updatedAt: now,
    });
  }

  return {
    preview: {
      canCommit: errors.length === 0,
      detectedSheets: parsed.detectedSheets,
      summary: {
        categories: {
          totalRows: parsed.categories.length,
          toCreate: categoriesToCreate.length,
          skippedDuplicates: catSkipped,
          errors: catErrors,
        },
        teams: {
          totalRows: parsed.teams.length,
          toCreate: teamsToCreate.length,
          skippedDuplicates: teamSkipped,
          errors: teamErrors,
        },
        competitions: {
          totalRows: parsed.competitions.length,
          toCreate: competitionsToCreate.length,
          skippedDuplicates: compSkipped,
          errors: compErrors,
        },
        participants: {
          totalRows: parsed.participants.length,
          toCreate: participantsToCreate.length,
          skippedDuplicates: partSkipped,
          errors: partErrors,
        },
      },
      errors,
      warnings,
      sampleCreates: {
        categories: categoriesToCreate.slice(0, 5).map((c) => ({ code: c.code, name: c.name })),
        teams: teamsToCreate.slice(0, 5).map((t) => ({ code: t.publicDoc.code, name: t.publicDoc.name })),
        competitions: competitionsToCreate
          .slice(0, 5)
          .map((c) => ({ code: c.code, name: c.name, categoryName: c.categoryName, type: c.type })),
        participants: participantsToCreate
          .slice(0, 8)
          .map((p) => ({ name: p.name, teamCode: p.teamCode, categoryName: p.categoryName, dob: p.dob })),
      },
    },
    categoriesToCreate,
    teamsToCreate,
    competitionsToCreate,
    participantsToCreate,
  };
}

export class FestivalBulkImportService {
  static async loadExistingSnapshot(
    db: FirebaseFirestore.Firestore,
    scope: FestivalScopeTarget
  ): Promise<ExistingFestivalSnapshot> {
    const [catSnap, teamSnap, compSnap, partSnap] = await Promise.all([
      getAdminFestivalCollection(db, scope, 'categories').get(),
      getAdminFestivalCollection(db, scope, 'teams').get(),
      getAdminFestivalCollection(db, scope, 'competitions').get(),
      getAdminFestivalCollection(db, scope, 'participants').get(),
    ]);

    return {
      categories: catSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) })),
      teams: teamSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Team, 'id'>) })),
      competitions: compSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Competition, 'id'>) })),
      participants: partSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Participant, 'id'> & { erpExternalId?: string }),
      })),
    };
  }

  /**
   * Reserves sequential category-wise Chest Numbers (#1001+, #2001+, #3001+...) atomically
   * via per-category counters (systemCounters/participantChest_{categoryId}) so concurrent writes
   * and bulk imports remain collision-free across all categories.
   */
  static async reserveCategoryChestNumbers(
    db: FirebaseFirestore.Firestore,
    scope: FestivalScopeTarget,
    planned: PlannedImportData
  ): Promise<{
    assignedByParticipantId: Map<string, string>;
    assignedChestRanges: CategoryChestRangeSummary[];
  }> {
    const assignedByParticipantId = new Map<string, string>();
    const assignedChestRanges: CategoryChestRangeSummary[] = [];
    if (planned.participantsToCreate.length === 0) {
      return { assignedByParticipantId, assignedChestRanges };
    }

    const byCategory = new Map<string, typeof planned.participantsToCreate>();
    for (const part of planned.participantsToCreate) {
      const list = byCategory.get(part.categoryId) || [];
      list.push(part);
      byCategory.set(part.categoryId, list);
    }

    const categoryIds = Array.from(byCategory.keys());
    const counterRefs = categoryIds.map((catId) =>
      getAdminFestivalDoc(db, scope, 'systemCounters', getParticipantChestCounterDocId(catId))
    );

    return db.runTransaction(async (tx) => {
      const [existingCatsSnap, existingPartsSnap, ...counterSnaps] = await Promise.all([
        tx.get(getAdminFestivalCollection(db, scope, 'categories')),
        tx.get(getAdminFestivalCollection(db, scope, 'participants')),
        ...counterRefs.map((ref) => tx.get(ref)),
      ]);

      const allCategories: CategoryChestConfigLike[] = [
        ...existingCatsSnap.docs.map(
          (d) => ({ id: d.id, ...(d.data() as Omit<CategoryChestConfigLike, 'id'>) })
        ),
        ...planned.categoriesToCreate,
      ];
      const catNameById = new Map(allCategories.map((c) => [c.id, c.name || c.code || c.id]));

      const existingParticipants: Array<{ categoryId?: string; bib?: string }> = existingPartsSnap.docs.map((d) => ({
        categoryId: String(d.data().categoryId || ''),
        bib: String(d.data().bib || ''),
      }));

      const now = new Date().toISOString();

      categoryIds.forEach((catId, idx) => {
        const parts = byCategory.get(catId) || [];
        const counterLastValue = Number(counterSnaps[idx]?.data()?.value);
        let firstNum: number | null = null;
        let lastNum: number | null = null;

        let rollingCounter = Number.isInteger(counterLastValue) ? counterLastValue : undefined;
        for (const part of parts) {
          const nextNum = computeNextCategoryChestNumber({
            categoryId: catId,
            allCategories,
            existingParticipants,
            counterLastValue: rollingCounter,
          });
          const formatted = formatChestNumber(nextNum);
          assignedByParticipantId.set(part.id, formatted);
          existingParticipants.push({ categoryId: catId, bib: formatted });
          rollingCounter = nextNum;
          if (firstNum === null) firstNum = nextNum;
          lastNum = nextNum;
        }

        if (firstNum !== null && lastNum !== null) {
          tx.set(
            counterRefs[idx],
            { value: lastNum, categoryId: catId, updatedAt: now },
            { merge: true }
          );
          assignedChestRanges.push({
            categoryId: catId,
            categoryName: catNameById.get(catId) || catId,
            from: formatChestNumber(firstNum),
            to: formatChestNumber(lastNum),
          });
        }
      });

      return { assignedByParticipantId, assignedChestRanges };
    });
  }

  static async commitPlannedData(params: {
    db: FirebaseFirestore.Firestore;
    scope: FestivalScopeTarget;
    planned: PlannedImportData;
    actor: { uid: string; email: string };
    auditAction: string;
    auditDetails?: Record<string, unknown>;
  }): Promise<BulkImportCommitResult> {
    const { db, scope, planned, actor, auditAction, auditDetails } = params;
    if (!planned.preview.canCommit) {
      throw new Error(
        planned.preview.errors[0]?.message || 'Validation Error: Resolve import errors before committing.'
      );
    }

    const { assignedByParticipantId, assignedChestRanges } = await this.reserveCategoryChestNumbers(
      db,
      scope,
      planned
    );
    const writes: Array<{ ref: FirebaseFirestore.DocumentReference; data: Record<string, unknown>; merge?: boolean }> = [];

    for (const cat of planned.categoriesToCreate) {
      writes.push({
        ref: getAdminFestivalDoc(db, scope, 'categories', cat.id),
        data: cat as unknown as Record<string, unknown>,
      });
    }

    const addedCountByTeam = new Map<string, number>();
    for (const part of planned.participantsToCreate) {
      addedCountByTeam.set(part.teamId, (addedCountByTeam.get(part.teamId) || 0) + 1);
    }

    for (const { publicDoc, privateDoc } of planned.teamsToCreate) {
      const teamRef = getAdminFestivalDoc(db, scope, 'teams', publicDoc.id);
      const initialCount = addedCountByTeam.get(publicDoc.id) || 0;
      const publicPayload = {
        id: publicDoc.id,
        name: publicDoc.name,
        code: publicDoc.code,
        color: publicDoc.color,
        zone: publicDoc.zone,
        status: publicDoc.status,
        contestantsCount: initialCount,
        createdAt: publicDoc.createdAt,
        updatedAt: publicDoc.updatedAt,
      };
      writes.push({ ref: teamRef, data: publicPayload });
      writes.push({
        ref: teamRef.collection('private').doc('managerInfo'),
        data: privateDoc as unknown as Record<string, unknown>,
      });
    }

    // Increment contestantsCount on pre-existing teams that received new participants
    const newlyCreatedTeamIds = new Set(planned.teamsToCreate.map((t) => t.publicDoc.id));
    if (addedCountByTeam.size > 0) {
      const existingTeamsSnap = await getAdminFestivalCollection(db, scope, 'teams').get();
      const existingCounts = new Map<string, number>();
      existingTeamsSnap.docs.forEach((d) => {
        existingCounts.set(d.id, Number(d.data().contestantsCount || 0));
      });
      for (const [teamId, delta] of addedCountByTeam.entries()) {
        if (newlyCreatedTeamIds.has(teamId)) continue;
        const current = existingCounts.get(teamId) || 0;
        writes.push({
          ref: getAdminFestivalDoc(db, scope, 'teams', teamId),
          data: { contestantsCount: current + delta, updatedAt: new Date().toISOString() },
          merge: true,
        });
      }
    }

    for (const comp of planned.competitionsToCreate) {
      writes.push({
        ref: getAdminFestivalDoc(db, scope, 'competitions', comp.id),
        data: comp as unknown as Record<string, unknown>,
      });
    }

    planned.participantsToCreate.forEach((part) => {
      const bib = assignedByParticipantId.get(part.id) || '#1001';
      writes.push({
        ref: getAdminFestivalDoc(db, scope, 'participants', part.id),
        data: { ...part, bib } as unknown as Record<string, unknown>,
      });
    });

    // Commit in batches of 400 (well under Firestore 500 ops limit)
    const BATCH_SIZE = 400;
    for (let i = 0; i < writes.length; i += BATCH_SIZE) {
      const batch = db.batch();
      const chunk = writes.slice(i, i + BATCH_SIZE);
      for (const item of chunk) {
        if (item.merge) {
          batch.set(item.ref, item.data, { merge: true });
        } else {
          batch.set(item.ref, item.data);
        }
      }
      await batch.commit();
    }

    const createdCounts: Record<ImportSheetKey, number> = {
      categories: planned.categoriesToCreate.length,
      teams: planned.teamsToCreate.length,
      competitions: planned.competitionsToCreate.length,
      participants: planned.participantsToCreate.length,
    };

    await Promise.all([
      getAdminFestivalCollection(db, scope, 'auditLogs').doc().set({
        action: auditAction,
        actorId: actor.uid,
        actorEmail: actor.email,
        actorRole: 'SUPER_ADMIN',
        details: { createdCounts, assignedChestRanges, ...auditDetails },
        timestamp: new Date().toISOString(),
      }),
      db.collection('auditLogs').doc().set({
        action: auditAction,
        actorId: actor.uid,
        actorEmail: actor.email,
        actorRole: 'SUPER_ADMIN',
        targetCollection: 'festivals',
        targetDocId: scope.festivalId,
        details: { createdCounts, assignedChestRanges, ...auditDetails },
        timestamp: new Date().toISOString(),
      }),
    ]);

    return {
      ...planned.preview,
      committed: true,
      createdCounts,
      ...(assignedChestRanges.length > 0 ? { assignedChestRanges } : {}),
    };
  }

  static async previewWorkbookImport(
    scope: FestivalScopeTarget,
    buffer: Buffer | ArrayBuffer
  ): Promise<BulkImportPreviewResult> {
    const db = getAdminDb();
    if (!db) throw new Error('Database Service Unavailable.');

    const [parsed, existing] = await Promise.all([
      parseSetupWorkbookBuffer(buffer),
      this.loadExistingSnapshot(db, scope),
    ]);
    return planBulkImport(parsed, existing).preview;
  }

  static async commitWorkbookImport(params: {
    scope: FestivalScopeTarget;
    buffer: Buffer | ArrayBuffer;
    actor: { uid: string; email: string };
  }): Promise<BulkImportCommitResult> {
    const db = getAdminDb();
    if (!db) throw new Error('Database Service Unavailable.');

    const [parsed, existing] = await Promise.all([
      parseSetupWorkbookBuffer(params.buffer),
      this.loadExistingSnapshot(db, params.scope),
    ]);
    const planned = planBulkImport(parsed, existing);

    return this.commitPlannedData({
      db,
      scope: params.scope,
      planned,
      actor: params.actor,
      auditAction: 'BULK_IMPORT_FESTIVAL_SETUP',
    });
  }
}
