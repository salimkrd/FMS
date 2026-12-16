'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { auth } from '@/lib/firebase/client';
import { useFest } from '@/context/FestContext';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { IdCardBadge } from '@/components/domain/IdCardBadge';
import { getParticipantInitials, isStockPhotoPlaceholder } from '@/components/domain/ParticipantPhoto';
import {
  calculateA4IdCardGridLayout,
  filterParticipantsForBulkIdExport,
  paginateIdCardsForA4,
  type BulkIdCardDensity,
} from '@/domain/bulkIdCardLayout';
import { ID_CARD_DIMENSIONS, ID_CARD_QR_OPTIONS, resolveIdCardPalette } from '@/domain/idCardDesign';
import { buildIdCardSvg, extractIdCardData } from '@/domain/idCardSvg';
import { loadPosterFonts } from '@/domain/posterFonts';
import { resolvePrintBrand } from '@/domain/printBranding';
import { resolveCategoryEligibilityPolicy } from '@/domain/eligibility';
import { blobToDataUri } from '@/utils/canvasExport';
import type { Participant } from '@/types/fest';
import { FileText, IdCard, LoaderCircle, Printer, Search, ShieldCheck, CheckSquare, Square } from 'lucide-react';

interface BulkQrCredential {
  participantId: string;
  bib: string;
  token: string;
  payload: string;
  compactPayload: string;
  registeredCompetitionsCount: number;
}

interface PreparedBulkCard {
  participant: Participant;
  qrDataUri: string;
  registeredCompetitionsCount: number;
  photoDataUri?: string;
}

interface BulkIdCardsExportPanelProps {
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

export function BulkIdCardsExportPanel({ onNotify }: BulkIdCardsExportPanelProps) {
  const {
    participants,
    participantsSyncState,
    categories,
    teams,
    theme,
    scopedHeaders,
  } = useFest();

  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [teamFilter, setTeamFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [density, setDensity] = useState<BulkIdCardDensity>('AUTO');
  const [preparing, setPreparing] = useState(false);
  const [exportProgress, setExportProgress] = useState('');
  const [preparedCards, setPreparedCards] = useState<PreparedBulkCard[]>([]);
  const [printPending, setPrintPending] = useState(false);

  const enrollableCategories = useMemo(
    () => categories.filter(c => resolveCategoryEligibilityPolicy(c) === 'CATEGORY_ONLY'),
    [categories]
  );

  const participantCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of participants) {
      if (p.categoryId) map.set(p.categoryId, (map.get(p.categoryId) || 0) + 1);
    }
    return map;
  }, [participants]);

  const filteredParticipants = useMemo(
    () =>
      filterParticipantsForBulkIdExport(participants, selectedCategoryIds, {
        teamId: teamFilter,
        search,
      }),
    [participants, selectedCategoryIds, teamFilter, search]
  );

  const gridSummary = useMemo(
    () => calculateA4IdCardGridLayout(filteredParticipants.length, density),
    [filteredParticipants.length, density]
  );

  const paginatedPrintCards = useMemo(
    () => paginateIdCardsForA4(preparedCards, density),
    [preparedCards, density]
  );

  useEffect(() => {
    const handleAfterPrint = () => {
      document.body.classList.remove('print-bulk-id-cards-mode');
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      document.body.classList.remove('print-bulk-id-cards-mode');
    };
  }, []);

  useEffect(() => {
    if (!printPending || paginatedPrintCards.pages.length === 0) return;
    setPrintPending(false);
    document.body.classList.add('print-bulk-id-cards-mode');
    const raf = window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        window.print();
      }, 150);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [printPending, paginatedPrintCards.pages.length]);

  const toggleCategory = (catId: string) => {
    setSelectedCategoryIds(prev =>
      prev.includes(catId) ? prev.filter(id => id !== catId) : [...prev, catId]
    );
  };

  const prepareSignedCards = async (includePhotoDataUri: boolean): Promise<PreparedBulkCard[]> => {
    if (filteredParticipants.length === 0) {
      throw new Error('No participants match the selected category and filters.');
    }

    const user = auth?.currentUser;
    if (!user) {
      throw new Error('Administrator sign-in is required to issue signed QR credentials.');
    }
    const idToken = await user.getIdToken();

    setExportProgress(`Signing QR badges for ${filteredParticipants.length} participant(s)...`);
    const response = await fetch('/api/admin/participants/bulk-qr', {
      method: 'POST',
      headers: scopedHeaders({
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      }),
      cache: 'no-store',
      body: JSON.stringify({
        categoryIds: selectedCategoryIds,
        participantIds: filteredParticipants.map(p => p.id),
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || `Failed to generate signed QR payloads (HTTP ${response.status}).`);
    }

    const credentials = Array.isArray(data.credentials) ? (data.credentials as BulkQrCredential[]) : [];
    const credByParticipantId = new Map(credentials.map(c => [c.participantId, c] as const));

    const results: PreparedBulkCard[] = [];
    for (let i = 0; i < filteredParticipants.length; i++) {
      const p = filteredParticipants[i];
      const cred = credByParticipantId.get(p.id);
      if (!cred) continue;
      if (i % 10 === 0) {
        setExportProgress(`Rendering QR ${i + 1} of ${filteredParticipants.length}...`);
      }
      const preferredPayload = (cred.compactPayload || cred.payload || '').trim();
      const qrDataUri = await QRCode.toDataURL(preferredPayload, {
        ...ID_CARD_QR_OPTIONS,
        color: { ...ID_CARD_QR_OPTIONS.color },
      });

      let photoDataUri: string | undefined;
      if (includePhotoDataUri && p.photoUrl?.trim() && !isStockPhotoPlaceholder(p.photoUrl)) {
        try {
          const photoRes = await fetch(`/api/participant/photo/${encodeURIComponent(p.id)}`, {
            headers: scopedHeaders({ Authorization: `Bearer ${idToken}` }),
            cache: 'no-store',
          });
          if (photoRes.ok) {
            const blob = await photoRes.blob();
            photoDataUri = await blobToDataUri(blob);
          }
        } catch {
          // Gracefully fall back to initials/silhouette if photo fails to load
        }
      }

      results.push({
        participant: p,
        qrDataUri,
        registeredCompetitionsCount: cred.registeredCompetitionsCount,
        photoDataUri,
      });
    }

    if (results.length === 0) {
      throw new Error('No participants with assigned chest numbers were available to export.');
    }

    return results;
  };

  const handlePrintA4 = async () => {
    if (preparing) return;
    setPreparing(true);
    try {
      const cards = await prepareSignedCards(false);
      setPreparedCards(cards);
      setPrintPending(true);
      onNotify(`Prepared ${cards.length} signed ID cards for A4 printing.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to prepare bulk ID cards.', 'error');
    } finally {
      setPreparing(false);
      setExportProgress('');
    }
  };

  const handleDownloadBulkPdf = async () => {
    if (preparing) return;
    setPreparing(true);
    try {
      const cards = await prepareSignedCards(true);
      setPreparedCards(cards);

      if (typeof document !== 'undefined' && document.head) {
        try {
          await loadPosterFonts(['Sora', theme.festivalNameFont].filter((f): f is string => Boolean(f)));
          await document.fonts?.ready;
        } catch {
          /* continue with fallback fonts */
        }
      }

      const { layout, pages } = paginateIdCardsForA4(cards, density);
      const brand = resolvePrintBrand(theme);
      const palette = resolveIdCardPalette(theme);
      const doc = new jsPDF({
        orientation: layout.orientation,
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      // 2x base SVG dimensions (1480 x 2100 px) gives >500 DPI on 74 x 105 mm cards
      const renderScale = 2;
      const canvasW = ID_CARD_DIMENSIONS.baseWidth * renderScale;
      const canvasH = ID_CARD_DIMENSIONS.baseHeight * renderScale;
      const canvas = document.createElement('canvas');
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Browser canvas is unavailable for PDF generation.');

      for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
        const page = pages[pageIdx];
        if (pageIdx > 0) doc.addPage();

        // Subtle outer header & footer on the A4 sheet
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(
          `${brand.festivalName.toUpperCase()} · PARTICIPANT ID CARDS (${cards.length} TOTAL)`,
          layout.marginLeftMm,
          Math.max(4.5, layout.marginTopMm - 2.5)
        );
        doc.text(
          `Sheet ${page.pageNumber} of ${page.totalPages}`,
          layout.pageWidthMm - layout.marginLeftMm,
          Math.max(4.5, layout.marginTopMm - 2.5),
          { align: 'right' }
        );

        for (const slot of page.slots) {
          setExportProgress(`Generating PDF card ${slot.index + 1} of ${cards.length}...`);
          const { participant, qrDataUri, registeredCompetitionsCount, photoDataUri } = slot.item;
          const cardData = extractIdCardData(participant, {
            festivalName: theme.festivalName,
            institutionName: theme.institutionName,
            festivalNameFont: theme.festivalNameFont,
            registeredCompetitionsCount,
            theme,
            palette,
          });
          const svgMarkup = buildIdCardSvg(cardData, {
            qrDataUri,
            photoDataUri,
            photoFallbackInitials: getParticipantInitials(participant.name),
          });
          const svgUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
          const img = new Image();
          img.src = svgUri;
          await img.decode();

          ctx.clearRect(0, 0, canvasW, canvasH);
          ctx.drawImage(img, 0, 0, canvasW, canvasH);
          const jpegData = canvas.toDataURL('image/jpeg', 0.94);

          doc.addImage(jpegData, 'JPEG', slot.xMm, slot.yMm, slot.widthMm, slot.heightMm, undefined, 'FAST');

          // Crisp crop alignment marks around each card
          doc.setDrawColor(148, 163, 184);
          doc.setLineWidth(0.2);
          doc.rect(slot.xMm, slot.yMm, slot.widthMm, slot.heightMm);
          const tick = 2.2;
          const x1 = slot.xMm;
          const y1 = slot.yMm;
          const x2 = slot.xMm + slot.widthMm;
          const y2 = slot.yMm + slot.heightMm;
          doc.line(x1 - tick, y1, x1 - 0.5, y1);
          doc.line(x1, y1 - tick, x1, y1 - 0.5);
          doc.line(x2 + 0.5, y1, x2 + tick, y1);
          doc.line(x2, y1 - tick, x2, y1 - 0.5);
          doc.line(x1 - tick, y2, x1 - 0.5, y2);
          doc.line(x1, y2 + 0.5, x1, y2 + tick);
          doc.line(x2 + 0.5, y2, x2 + tick, y2);
          doc.line(x2, y2 + 0.5, x2, y2 + tick);
        }
      }

      const safeFest = brand.festivalName.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'Festival';
      doc.save(`${safeFest}_Bulk_ID_Cards_A4.pdf`);
      onNotify(`Downloaded Bulk A4 ID Card PDF (${cards.length} cards across ${pages.length} sheet${pages.length === 1 ? '' : 's'}).`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Bulk PDF generation failed.', 'error');
    } finally {
      setPreparing(false);
      setExportProgress('');
    }
  };

  const totalPagesEstimate = filteredParticipants.length > 0
    ? Math.ceil(filteredParticipants.length / gridSummary.cardsPerPage)
    : 0;

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-[#E1E7EF] bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-[#111827]">Bulk Participant ID Cards (A4 Print &amp; PDF Export)</h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
              <ShieldCheck className="h-3 w-3" /> Server-Signed QR
            </span>
          </div>
          <p className="mt-1 max-w-2xl text-[11px] leading-5 text-[#64748B]">
            Select one or more categories to batch-issue HMAC-signed Green Room QR passes arranged on A4 sheets with crop marks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={preparing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4 text-red-600" />}
            onClick={handleDownloadBulkPdf}
            disabled={preparing || participantsSyncState !== 'ready' || filteredParticipants.length === 0}
          >
            {preparing ? 'Preparing…' : 'Download Bulk A4 PDF'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={preparing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
            onClick={handlePrintA4}
            disabled={preparing || participantsSyncState !== 'ready' || filteredParticipants.length === 0}
          >
            Print A4 Sheets
          </Button>
        </div>
      </div>

      {exportProgress && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-800">
          <LoaderCircle className="h-4 w-4 animate-spin shrink-0" />
          <span>{exportProgress}</span>
        </div>
      )}

      {/* Category & Layout Controls */}
      <div className="rounded-xl border border-[#E1E7EF] bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#111827]">
            Filter by Category ({selectedCategoryIds.length === 0 ? 'All Categories' : `${selectedCategoryIds.length} selected`})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategoryIds([])}
              className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              All Categories
            </button>
            {enrollableCategories.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedCategoryIds(enrollableCategories.map(c => c.id))}
                className="text-[11px] font-semibold text-slate-600 hover:underline cursor-pointer"
              >
                Select All Base
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {enrollableCategories.map(cat => {
            const active = selectedCategoryIds.includes(cat.id);
            const count = participantCountByCategory.get(cat.id) || 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => toggleCategory(cat.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'border-blue-500 bg-blue-50 text-blue-800'
                    : 'border-[#E1E7EF] bg-[#F8FAFC] text-[#475569] hover:bg-white'
                }`}
              >
                {active ? <CheckSquare className="h-3.5 w-3.5 text-blue-600" /> : <Square className="h-3.5 w-3.5 text-slate-400" />}
                <span>{cat.name}</span>
                <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-600 border border-slate-200">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-[#E1E7EF] pt-4 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              placeholder="Search name or chest number..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#E1E7EF] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#111827] outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>
          <Select
            aria-label="Filter by team"
            value={teamFilter}
            onChange={e => setTeamFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'All Teams / Houses' },
              ...teams.map(t => ({ value: t.id, label: `${t.name} (${t.code})` })),
            ]}
          />
          <Select
            aria-label="A4 Grid Density"
            value={density}
            onChange={e => setDensity(e.target.value as BulkIdCardDensity)}
            options={[
              { value: 'AUTO', label: 'Auto Optimal Grid' },
              { value: 'EXACT_4', label: 'Exact 74×105 mm (4 / Portrait A4)' },
              { value: 'LANDSCAPE_6', label: 'Balanced 6 / Landscape A4' },
              { value: 'COMPACT_9', label: 'Compact 9 / Portrait A4' },
            ]}
          />
        </div>

        {/* Sheet Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#475569] border border-[#E1E7EF]">
          <div className="flex items-center gap-2 font-semibold text-[#111827]">
            <IdCard className="h-4 w-4 text-blue-600" />
            <span>{filteredParticipants.length} participant{filteredParticipants.length === 1 ? '' : 's'} matched</span>
          </div>
          <span className="font-medium">
            Layout: {gridSummary.columns}×{gridSummary.rows} ({gridSummary.cardsPerPage}/page · {gridSummary.orientation}) · {gridSummary.cardWidthMm}×{gridSummary.cardHeightMm} mm · {totalPagesEstimate} A4 sheet{totalPagesEstimate === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* On-screen preview of matching participants (first 12) */}
      <div className="rounded-xl border border-[#E1E7EF] bg-white overflow-hidden shadow-sm">
        <div className="border-b border-[#E1E7EF] bg-[#F8FAFC] px-4 py-3 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#475569]">
            Batch Queue Preview ({Math.min(12, filteredParticipants.length)} of {filteredParticipants.length})
          </h3>
          <span className="text-[11px] text-[#64748B]">Full batch exports on Print A4 / Download Bulk A4 PDF</span>
        </div>
        {filteredParticipants.length === 0 ? (
          <div className="px-4 py-12 text-center text-xs text-[#64748B]">
            No participants found for the selected categories/filters.
          </div>
        ) : (
          <div className="divide-y divide-[#E1E7EF]">
            {filteredParticipants.slice(0, 12).map(p => (
              <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                <div className="min-w-0">
                  <span className="font-mono font-bold text-blue-700 mr-2">{p.bib || '—'}</span>
                  <span className="font-semibold text-[#111827]">{p.name}</span>
                  <span className="ml-2 text-[#64748B]">· {p.categoryName}</span>
                </div>
                <span className="shrink-0 text-[11px] font-medium text-[#475569]">
                  {p.teamName} ({p.teamCode})
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Print-Only A4 Grid rendered at document.body root so print isolation hides all app chrome cleanly */}
      {typeof document !== 'undefined' && paginatedPrintCards.pages.length > 0 && createPortal(
        <div id="bulk-id-cards-print" className="hidden" aria-hidden="true">
          {paginatedPrintCards.pages.map(page => (
            <section
              key={page.pageNumber}
              className="bulk-id-a4-page"
              style={{
                width: `${paginatedPrintCards.layout.pageWidthMm}mm`,
                height: `${paginatedPrintCards.layout.pageHeightMm}mm`,
                position: 'relative',
                pageBreakAfter: page.pageNumber < page.totalPages ? 'always' : 'auto',
                breakAfter: page.pageNumber < page.totalPages ? 'page' : 'auto',
                background: '#FFFFFF',
                overflow: 'hidden',
              }}
            >
              {page.slots.map(slot => (
                <div
                  key={slot.item.participant.id}
                  style={{
                    position: 'absolute',
                    left: `${slot.xMm}mm`,
                    top: `${slot.yMm}mm`,
                    width: `${slot.widthMm}mm`,
                    height: `${slot.heightMm}mm`,
                    border: '0.25mm dashed #94A3B8',
                    overflow: 'hidden',
                  }}
                >
                  <IdCardBadge
                    participant={slot.item.participant}
                    festivalName={theme.festivalName}
                    institutionName={theme.institutionName}
                    festivalNameFont={theme.festivalNameFont}
                    registeredCompetitionsCount={slot.item.registeredCompetitionsCount}
                    qrDataUrl={slot.item.qrDataUri}
                    theme={theme}
                  />
                </div>
              ))}
            </section>
          ))}
        </div>,
        document.body
      )}

      <style
        dangerouslySetInnerHTML={{
          __html: `
            @page bulk-id-a4-sheet {
              size: A4 ${paginatedPrintCards.layout.orientation};
              margin: 0;
            }
            @media print {
              body.print-bulk-id-cards-mode > *:not(#bulk-id-cards-print) {
                display: none !important;
              }
              body.print-bulk-id-cards-mode #bulk-id-cards-print {
                page: bulk-id-a4-sheet;
                display: block !important;
                margin: 0 !important;
                padding: 0 !important;
                background: #FFFFFF !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
            }
          `,
        }}
      />
    </section>
  );
}
