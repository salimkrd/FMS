import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { validatePublicThemePatch } from '@/domain/platformConfig';
import { resolvePrintBrand } from '@/domain/printBranding';
import { ID_CARD_COLOR_PRESETS, resolveIdCardPalette } from '@/domain/idCardDesign';
import { buildIdCardSvg, extractIdCardData } from '@/domain/idCardSvg';
import type { Participant } from '@/types/fest';

const sampleParticipant: Participant = {
  id: 'part-test-1',
  bib: '#204',
  name: 'Ameen Rashid',
  place: 'Kozhikode',
  dob: '2008-03-14',
  teamId: 'team-emerald',
  teamName: 'Emerald Crescent',
  teamCode: 'EMC',
  categoryId: 'senior',
  categoryName: 'Senior',
  classGrade: '12',
  division: 'A',
  email: 'ameen@example.com',
  phone: '+91 90000 00000',
  photoUrl: '',
  registeredEventIds: ['c1', 'c2'],
  idStatus: 'GENERATED',
};

describe('Print Branding & ID Card Color System', () => {
  it('validates ID card color presets and hex fields in validatePublicThemePatch', () => {
    const validated = validatePublicThemePatch({
      idCardPreset: 'emerald',
      idCardHeaderColor: '#065F46',
      idCardAccentColor: '#FBBF24',
      idCardFooterColor: '#064E3B',
      idCardBgColor: '#FFFBEB',
    });

    expect(validated.idCardPreset).toBe('emerald');
    expect(validated.idCardHeaderColor).toBe('#065F46');
    expect(validated.idCardAccentColor).toBe('#FBBF24');
    expect(validated.idCardFooterColor).toBe('#064E3B');
    expect(validated.idCardBgColor).toBe('#FFFBEB');

    expect(() => validatePublicThemePatch({ idCardPreset: 'rainbow' as 'crimson' })).toThrow();
    expect(() => validatePublicThemePatch({ idCardHeaderColor: 'not-a-hex' })).toThrow();
  });

  it('reactively updates festival name & uses web-app violet theme + FESTIO footer branding', () => {
    const brandA = resolvePrintBrand({
      festivalName: 'Kalolsavam 2026',
      institutionName: 'Crescent Campus',
      year: '2026',
      primaryColor: '#065F46',
      secondaryColor: '#059669',
      accentColor: '#FBBF24',
      surfaceColor: '#04261E',
    });
    expect(brandA.festivalName).toBe('Kalolsavam 2026');
    expect(brandA.festivalLabelText).toBe('Kalolsavam 2026');
    expect(brandA.primaryHex).toBe('#4F46E5');
    expect(brandA.surfaceHex).toBe('#1E1B4B');
    expect(brandA.softTintHex).toBe('#EEF2FF');
    expect(brandA.footerBrandText).toContain('FESTIO');

    const brandOverride = resolvePrintBrand(
      {
        festivalName: 'Kalolsavam 2026',
        primaryColor: '#065F46',
      },
      undefined,
      undefined,
      { colorMode: 'festival' }
    );
    expect(brandOverride.primaryHex).toBe('#065F46');

    const brandRenamed = resolvePrintBrand({
      festivalName: 'Sahitya Fest',
      institutionName: 'Darul Huda',
      year: '2027',
    });
    expect(brandRenamed.festivalName).toBe('Sahitya Fest');
    expect(brandRenamed.festivalLabelText).toBe('Sahitya Fest · 2027');

    // Never falls back to hardcoded INSPIRATH when festivalName is empty
    const dataEmpty = extractIdCardData(sampleParticipant, { festivalName: '' });
    expect(dataEmpty.festivalName).toBe('FESTIVAL');

    // Applies custom ID card preset & colors to canonical SVG
    const customSvg = buildIdCardSvg(
      extractIdCardData(sampleParticipant, {
        theme: {
          festivalName: 'Green Gala',
          primaryColor: '#065F46',
          accentColor: '#FDE047',
          idCardPreset: 'match-theme',
        },
      })
    );
    expect(customSvg).toContain('GREEN GALA');
    expect(customSvg).toContain('#FDE047');

    const customPalette = resolveIdCardPalette({
      idCardPreset: 'custom',
      idCardHeaderColor: '#1E3A8A',
      idCardAccentColor: '#38BDF8',
      idCardFooterColor: '#0F172A',
      idCardBgColor: '#F8FAFC',
    });
    expect(customPalette.nameHighlight).toBe('#38BDF8');
    expect(customPalette.footerStrip).toBe('#0F172A');
    expect(customPalette.cardBg).toBe('#F8FAFC');
    expect(ID_CARD_COLOR_PRESETS.some(p => p.id === 'match-theme')).toBe(true);
  });

  it('removes hardcoded legacy branding and fixes print isolation/footer/rank bugs across all printed outputs', () => {
    const root = process.cwd();
    const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

    const compPage = read('src/app/admin/competitions/page.tsx');
    expect(compPage).not.toContain('INSPIRATH');
    expect(compPage).toContain('resolvePrintBrand(theme)');
    expect(compPage).toContain('drawCanvasFestivalFooter');

    const partPage = read('src/app/admin/participants/page.tsx');
    expect(partPage).not.toContain('INSPIRATH');
    expect(partPage).toContain('resolvePrintBrand(theme)');
    expect(partPage).toContain('drawCanvasFestivalFooter');
    expect(partPage).toContain('allowColorCustomize');

    const exportPage = read('src/app/admin/export/page.tsx');
    expect(exportPage).toContain('results={selectedResults}');
    expect(exportPage).toContain('drawPdfFestivalBanner');
    expect(exportPage).toContain('drawPdfFestivalFooter');
    expect(exportPage).toContain('PrintDocumentFooter');
    expect(exportPage).toContain('buildNamedPrintPageCss');

    const tabSheet = read('src/components/domain/TabulationPrintSheet.tsx');
    expect(tabSheet).toContain("'Grade Only'");
    expect(tabSheet).toContain('PrintDocumentHeader');
    expect(tabSheet).toContain('PrintDocumentFooter');
    expect(tabSheet).toContain('buildNamedPrintPageCss');

    const slip = read('src/components/domain/GreenRoomCodeSlip.tsx');
    expect(slip).not.toContain('Annual Cultural &amp; Literary Festival');
    expect(slip).toContain('print-code-slip-mode');
    expect(slip).toContain('resolvePrintBrand');

    const teamExportPage = read('src/app/team/export/page.tsx');
    expect(teamExportPage).toContain('PrintDocumentHeader');
    expect(teamExportPage).toContain('PrintDocumentFooter');
    expect(teamExportPage).toContain('buildNamedPrintPageCss');

    const judgeConfirm = read('src/app/judge/confirmation/page.tsx');
    expect(judgeConfirm).toContain('<FestivalLogo');
    expect(judgeConfirm).not.toContain('<img src={theme.logoUrl}');
    expect(judgeConfirm).toContain('PrintDocumentFooter');

    const idModal = read('src/components/domain/DigitalIdCard.tsx');
    expect(idModal).toContain('ID_CARD_COLOR_PRESETS');
    expect(idModal).toContain('Card Color');

    const themeBuilder = read('src/components/domain/ElementorThemeBuilder.tsx');
    expect(themeBuilder).toContain('Participant ID Card Colors');

    // Prevent trailing blank/extra pages across modal & layout print sheets
    const modalSrc = read('src/components/ui/Modal.tsx');
    expect(modalSrc).toContain('festio-modal-header');
    expect(modalSrc).toContain('festio-modal-footer');
    expect(modalSrc).toContain('festio-modal-viewport');

    expect(tabSheet).toContain('festio-modal-footer');
    expect(tabSheet).toContain('.festio-app-main > *:not(:has(#tabulation-print-document))');
    expect(slip).toContain('festio-modal-footer');
    expect(slip).toContain('.festio-app-main > *:not(:has(#printable-code-slip))');
    expect(teamExportPage).toContain('.festio-app-header');
    expect(teamExportPage).toContain('min-height: 0 !important');
    expect(exportPage).toContain('bottomLimit = isLastRow');
    expect(exportPage).toContain('.festio-workspace-canvas');

    const globalsCss = read('src/app/globals.css');
    expect(globalsCss).toContain('.judge-receipt-keep-together');
    expect(globalsCss).toContain('position: static !important');
    expect(globalsCss).toContain('*:not(.id-card-printable-container):not(.id-card-printable-container *):not(:has(.id-card-printable-container))');
  });
});
