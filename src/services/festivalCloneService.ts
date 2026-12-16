import { getAdminDb } from '@/lib/firebase/admin';
import { getAdminFestivalCollection } from '@/lib/firebase/festivalApiScope';
import type { FestivalScopeTarget } from '@/lib/firebase/festivalScope';
import {
  FestivalBulkImportService,
  planBulkImport,
  type BulkImportCommitResult,
  type BulkImportPreviewResult,
  type ImportSheetKey,
  type ParsedSetupWorkbook,
} from '@/services/festivalBulkImportService';
import type { Category, Competition, JudgingCriterion, Participant, Team } from '@/types/fest';

export interface CloneFestivalSelection {
  categories?: boolean;
  teams?: boolean;
  competitions?: boolean;
  participants?: boolean;
}

export interface CloneFestivalParams {
  sourceScope: FestivalScopeTarget;
  targetScope: FestivalScopeTarget;
  selection: CloneFestivalSelection;
  actor: { uid: string; email: string };
}

function cloneCriteria(criteria?: JudgingCriterion[]): JudgingCriterion[] {
  if (!Array.isArray(criteria) || criteria.length === 0) {
    return [
      { id: 'cr-1', name: 'Subject Mastery & Accuracy', maxMarks: 35 },
      { id: 'cr-2', name: 'Artistic Delivery & Articulation', maxMarks: 35 },
      { id: 'cr-3', name: 'Overall Impression & Timing', maxMarks: 30 },
    ];
  }
  return criteria.map((c, idx) => ({
    id: String(c.id || `cr-${idx + 1}`),
    name: String(c.name || `Criterion ${idx + 1}`).trim(),
    maxMarks: Math.max(1, Number(c.maxMarks) || 25),
  }));
}

export class FestivalCloneService {
  private static async buildParsedWorkbookFromSource(
    db: FirebaseFirestore.Firestore,
    sourceScope: FestivalScopeTarget,
    selection: CloneFestivalSelection
  ): Promise<ParsedSetupWorkbook> {
    const includeCategories = Boolean(selection.categories);
    const includeTeams = Boolean(selection.teams);
    const includeCompetitions = Boolean(selection.competitions);
    const includeParticipants = Boolean(selection.participants);

    if (!includeCategories && !includeTeams && !includeCompetitions && !includeParticipants) {
      throw new Error('Validation Error: Select at least one entity type to clone.');
    }

    // Fetch categories & teams whenever competitions/participants need code/name resolution
    const [catSnap, teamSnap, compSnap, partSnap] = await Promise.all([
      includeCategories || includeCompetitions || includeParticipants
        ? getAdminFestivalCollection(db, sourceScope, 'categories').get()
        : Promise.resolve(null),
      includeTeams || includeParticipants
        ? getAdminFestivalCollection(db, sourceScope, 'teams').get()
        : Promise.resolve(null),
      includeCompetitions
        ? getAdminFestivalCollection(db, sourceScope, 'competitions').get()
        : Promise.resolve(null),
      includeParticipants
        ? getAdminFestivalCollection(db, sourceScope, 'participants').get()
        : Promise.resolve(null),
    ]);

    const sourceCategories = (catSnap?.docs || []).map((d) => ({
      id: d.id,
      ...(d.data() as Partial<Category>),
    }));
    const sourceTeams = (teamSnap?.docs || []).map((d) => ({
      id: d.id,
      ...(d.data() as Partial<Team>),
    }));

    const catById = new Map(sourceCategories.map((c) => [c.id, c]));
    const teamById = new Map(sourceTeams.map((t) => [t.id, t]));
    const detectedSheets: ImportSheetKey[] = [];

    const categories: ParsedSetupWorkbook['categories'] = [];
    if (includeCategories) {
      detectedSheets.push('categories');
      sourceCategories.forEach((c, idx) => {
        const policy =
          c.participantEligibility === 'OPEN_TO_ALL' || c.participantEligibility === 'OPEN_TO_SELECTED'
            ? c.participantEligibility
            : 'CATEGORY_ONLY';
        const eligibleCategories =
          policy === 'OPEN_TO_SELECTED' && Array.isArray(c.eligibleCategoryIds)
            ? c.eligibleCategoryIds
                .map((targetId) => {
                  const target = catById.get(targetId);
                  return String(target?.code || target?.name || targetId).trim();
                })
                .filter(Boolean)
            : undefined;
        categories.push({
          rowNumber: idx + 2,
          code: String(c.code || '').trim().toUpperCase(),
          name: String(c.name || '').trim(),
          ageRange: String(c.ageRange || '').trim(),
          classRange: String(c.classRange || '').trim(),
          eligibility: String(c.eligibility || '').trim(),
          participantEligibility: policy,
          ...(eligibleCategories && eligibleCategories.length > 0 ? { eligibleCategories } : {}),
          ...(Number.isInteger(Number(c.chestNumberStart)) && Number(c.chestNumberStart) > 0
            ? { chestNumberStart: Number(c.chestNumberStart) }
            : {}),
          status: c.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
        });
      });
    }

    const teams: ParsedSetupWorkbook['teams'] = [];
    if (includeTeams) {
      detectedSheets.push('teams');
      sourceTeams.forEach((t, idx) => {
        teams.push({
          rowNumber: idx + 2,
          code: String(t.code || '').trim().toUpperCase(),
          name: String(t.name || '').trim(),
          color: String(t.color || '#2563EB').trim(),
          zone: String(t.zone || 'Campus Center').trim(),
          status: t.status === 'DISABLED' ? 'DISABLED' : 'ACTIVE',
        });
      });
    }

    const competitions: ParsedSetupWorkbook['competitions'] = [];
    if (includeCompetitions && compSnap) {
      detectedSheets.push('competitions');
      compSnap.docs.forEach((d, idx) => {
        const comp = d.data() as Partial<Competition>;
        const cat = comp.categoryId ? catById.get(comp.categoryId) : undefined;
        competitions.push({
          rowNumber: idx + 2,
          code: String(comp.code || '').trim().toUpperCase(),
          name: String(comp.name || '').trim(),
          categoryCode: String(cat?.code || '').trim().toUpperCase(),
          categoryName: String(cat?.name || comp.categoryName || '').trim(),
          type: comp.type === 'GROUP' ? 'GROUP' : 'SOLO',
          performanceMode: comp.performanceMode === 'OFF_STAGE' ? 'OFF_STAGE' : 'STAGE',
          groupSize: comp.type === 'GROUP' ? Math.max(2, Number(comp.groupSize) || 2) : 1,
          durationMinutes: Math.max(5, Number(comp.durationMinutes) || 60),
          maxEntriesPerTeam: Math.max(1, Number(comp.maxEntriesPerTeam) || 2),
          criteria: cloneCriteria(comp.criteria),
        });
      });
    }

    const participants: ParsedSetupWorkbook['participants'] = [];
    if (includeParticipants && partSnap) {
      detectedSheets.push('participants');
      partSnap.docs.forEach((d, idx) => {
        const p = d.data() as Partial<Participant>;
        const team = p.teamId ? teamById.get(p.teamId) : undefined;
        const cat = p.categoryId ? catById.get(p.categoryId) : undefined;
        // Fresh category-wise Chest Numbers will be generated in target festival; omit old chest number.
        participants.push({
          rowNumber: idx + 2,
          name: String(p.name || '').trim(),
          teamCode: String(team?.code || p.teamCode || '').trim().toUpperCase(),
          teamName: String(team?.name || p.teamName || '').trim(),
          categoryCode: String(cat?.code || '').trim().toUpperCase(),
          categoryName: String(cat?.name || p.categoryName || '').trim(),
          classGrade: String(p.classGrade || '').trim(),
          dob: String(p.dob || '').trim(),
          place: String(p.place || '').trim(),
          phone: String(p.phone || '').trim(),
          email: String(p.email || '').trim(),
          remarks: String(p.remarks || '').trim(),
        });
      });
    }

    return {
      categories,
      teams,
      competitions,
      participants,
      detectedSheets,
    };
  }

  static async previewClone(params: Omit<CloneFestivalParams, 'actor'>): Promise<BulkImportPreviewResult> {
    if (params.sourceScope.festivalId === params.targetScope.festivalId) {
      throw new Error('Validation Error: Source and target festivals must be different.');
    }
    const db = getAdminDb();
    if (!db) throw new Error('Database Service Unavailable.');

    const [parsed, existingTarget] = await Promise.all([
      this.buildParsedWorkbookFromSource(db, params.sourceScope, params.selection),
      FestivalBulkImportService.loadExistingSnapshot(db, params.targetScope),
    ]);

    return planBulkImport(parsed, existingTarget).preview;
  }

  static async commitClone(params: CloneFestivalParams): Promise<BulkImportCommitResult> {
    if (params.sourceScope.festivalId === params.targetScope.festivalId) {
      throw new Error('Validation Error: Source and target festivals must be different.');
    }
    const db = getAdminDb();
    if (!db) throw new Error('Database Service Unavailable.');

    const [parsed, existingTarget] = await Promise.all([
      this.buildParsedWorkbookFromSource(db, params.sourceScope, params.selection),
      FestivalBulkImportService.loadExistingSnapshot(db, params.targetScope),
    ]);

    const planned = planBulkImport(parsed, existingTarget);
    return FestivalBulkImportService.commitPlannedData({
      db,
      scope: params.targetScope,
      planned,
      actor: params.actor,
      auditAction: 'CLONE_FESTIVAL_SETUP',
      auditDetails: {
        sourceFestivalId: params.sourceScope.festivalId,
        sourceFestivalSlug: params.sourceScope.slug,
        selection: params.selection,
      },
    });
  }
}
