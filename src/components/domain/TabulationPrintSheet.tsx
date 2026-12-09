'use client';

import React, { useEffect } from 'react';
import { CompetitionResult } from '@/types/fest';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Printer, Download } from 'lucide-react';
import { ExportService } from '@/services/exportService';
import { useSafeFest } from '@/context/FestContext';
import { resolvePrintBrand } from '@/domain/printBranding';
import {
  PrintDocumentFooter,
  PrintDocumentHeader,
  buildNamedPrintPageCss,
} from '@/components/layout/PrintDocumentChrome';

interface TabulationPrintSheetProps {
  results: CompetitionResult[];
  isOpen: boolean;
  onClose: () => void;
  festTitle?: string;
  institutionName?: string;
}

export const TabulationPrintSheet: React.FC<TabulationPrintSheetProps> = ({
  results,
  isOpen,
  onClose,
  festTitle,
  institutionName,
}) => {
  const fest = useSafeFest();
  const brand = resolvePrintBrand(fest?.theme, festTitle, institutionName);

  useEffect(() => {
    if (!isOpen) {
      document.body.classList.remove('print-tabulation-mode');
      return;
    }
    const handleAfterPrint = () => document.body.classList.remove('print-tabulation-mode');
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      document.body.classList.remove('print-tabulation-mode');
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePrint = () => {
    const cleanup = () => document.body.classList.remove('print-tabulation-mode');
    document.body.classList.add('print-tabulation-mode');
    window.addEventListener('afterprint', cleanup, { once: true });
    try {
      window.print();
    } catch {
      cleanup();
    }
  };

  const handleExportPDF = () => {
    const rows = ExportService.getOfficialPublishedWinners(results);
    const safeName = brand.festivalName.replace(/\s+/g, '_') || 'Festival';
    ExportService.downloadWinnersPDF(
      rows,
      brand.festivalName,
      brand.institutionName,
      safeName + '_Official_Published_Tabulation.pdf',
      fest?.theme
    );
  };

  const rankText = (rank: number | null) =>
    rank === 1 ? '1st Place' : rank === 2 ? '2nd Place' : rank === 3 ? '3rd Place' : 'Grade Only';

  const pagedCss = buildNamedPrintPageCss({
    pageRuleName: 'tabulation-sheet',
    size: 'A4 landscape',
    brand,
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Official Published Results Register"
      description="Official published results with grades and awarded points"
      maxWidth="4xl"
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Download className="w-4 h-4" />}
              onClick={handleExportPDF}
            >
              Export PDF
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Printer className="w-4 h-4" />}
              onClick={handlePrint}
            >
              Print Official Results
            </Button>
          </div>
        </div>
      }
    >
      {/* Formal Printable Document Layout */}
      <div id="tabulation-print-document" className="rounded-xl border border-[#E1E7EF] bg-white p-4 shadow-sm sm:p-6 print:border-none print:shadow-none print:p-0">
        <PrintDocumentHeader
          brand={brand}
          kicker="OFFICIAL CENTRAL TABULATION REGISTER"
          documentTitle="Verified Published Results"
          metaRight={
            <div>
              <div>Date Generated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</div>
              <div className="mt-0.5 uppercase tracking-wider" style={{ color: brand.primaryHex }}>Security Status: Officially Sealed</div>
            </div>
          }
          badges={
            <>
              <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-neutral-700">
                {results.length} Published Competitions
              </span>
              <span
                className="rounded-full px-3 py-1 font-bold text-white"
                style={{ backgroundColor: brand.primaryHex }}
              >
                Verified Tabulation
              </span>
            </>
          }
        />

        {/* Competitions Table */}
        <div className="mt-5 space-y-5">
          {results.map((res) => (
            <div
              key={res.id}
              className="rounded-2xl border overflow-hidden break-inside-avoid bg-white"
              style={{ borderColor: brand.borderStrongHex }}
            >
              {/* Event Subheader */}
              <div
                className="flex flex-col gap-1 border-b px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                style={{ backgroundColor: brand.softTintHex, borderBottomColor: brand.borderStrongHex }}
              >
                <div>
                  <span
                    className="inline-flex items-center rounded-md bg-white px-2 py-0.5 text-[10.5px] font-mono font-extrabold mr-2 border"
                    style={{ color: brand.primaryHex, borderColor: brand.borderStrongHex }}
                  >
                    {res.competitionCode}
                  </span>
                  <span className="text-sm font-bold" style={{ color: brand.surfaceHex }}>{res.competitionName}</span>
                </div>
                <div className="text-xs text-slate-600">
                  <span className="font-semibold" style={{ color: brand.surfaceHex }}>{res.categoryName}</span> · <span>{res.type}</span> · <span>Venue: {res.stageName}</span>
                </div>
              </div>

              {/* Ranks Table */}
              <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr
                    className="border-b-2 uppercase font-extrabold text-[10px] tracking-wider"
                    style={{
                      backgroundColor: brand.surfaceWashHex,
                      borderBottomColor: brand.primaryHex,
                      color: brand.surfaceHex,
                    }}
                  >
                    <th className="py-2.5 px-3 w-24">Rank</th>
                    <th className="py-2.5 px-3">Candidate / Group</th>
                    <th className="py-2.5 px-3">Chest No.</th>
                    <th className="py-2.5 px-3">House Contingent</th>
                    <th className="py-2.5 px-3 text-center">Grade</th>
                    <th className="py-2.5 px-3 text-right">Points Earned</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: brand.borderHex }}>
                  {res.ranks.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-3 text-center text-[#526070] italic">
                        Results under review / No public ranks published yet.
                      </td>
                    </tr>
                  ) : (
                    res.ranks.map(rk => {
                      const rankPillClass =
                        rk.rank === 1
                          ? 'bg-amber-50 text-amber-800 border-amber-300'
                          : rk.rank === 2
                            ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                            : rk.rank === 3
                              ? 'bg-teal-50 text-teal-800 border-teal-200'
                              : 'bg-slate-50 text-slate-600 border-slate-200';
                      return (
                        <tr key={rk.registrationId} className="hover:bg-[#F8FAFF]">
                          <td className="py-2 px-3">
                            <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${rankPillClass}`}>
                              {rankText(rk.rank)}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-semibold" style={{ color: brand.surfaceHex }}>{rk.candidateName}</td>
                          <td className="py-2 px-3 font-mono font-semibold" style={{ color: brand.primaryHex }}>{rk.bib}</td>
                          <td className="py-2 px-3 text-slate-700">
                            <span className="font-medium" style={{ color: brand.surfaceHex }}>{rk.teamName}</span> ({rk.teamCode})
                          </td>
                          <td className="py-2 px-3 text-center font-bold" style={{ color: brand.primaryHex }}>
                            Grade {rk.grade}
                          </td>
                          <td className="py-2 px-3 text-right font-bold tabular-nums" style={{ color: brand.secondaryHex }}>
                            +{rk.officialPoints ?? rk.totalEarnedPoints ?? 0} pts
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table></div>
            </div>
          ))}
        </div>

        {/* Signature Box */}
        <div
          className="mt-8 grid grid-cols-1 gap-5 rounded-2xl border p-5 text-center text-xs sm:grid-cols-3 sm:gap-6 break-inside-avoid"
          style={{
            backgroundColor: brand.surfaceWashHex,
            borderColor: brand.borderStrongHex,
            borderTopWidth: '2.5px',
            borderTopColor: brand.primaryHex,
          }}
        >
          <div>
            <div className="h-9 border-b border-dashed border-slate-300 mb-2" />
            <span className="font-bold block" style={{ color: brand.surfaceHex }}>Chief Jury Evaluator</span>
            <span className="text-[10px] text-slate-500">Central Board of Adjudication</span>
          </div>
          <div>
            <div className="h-9 border-b border-dashed border-slate-300 mb-2" />
            <span className="font-bold block" style={{ color: brand.surfaceHex }}>General Convener</span>
            <span className="text-[10px] text-slate-500">Fest Executive Council</span>
          </div>
          <div>
            <div className="h-9 border-b border-dashed border-slate-300 mb-2" />
            <span className="font-bold block" style={{ color: brand.surfaceHex }}>Festival Director</span>
            <span className="text-[10px] text-slate-500">Institutional Seal &amp; Authority</span>
          </div>
        </div>

        <PrintDocumentFooter brand={brand} rightText="Official Published Central Tabulation Register" />
      </div>
      <style
        dangerouslySetInnerHTML={{
          __html: `${pagedCss}
#tabulation-print-document { background: #fff; color: #111827; }
@media print {
  html, body {
    height: auto !important;
    min-height: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
    background: #fff !important;
  }
  body.print-tabulation-mode *:not(#tabulation-print-document):not(#tabulation-print-document *):not(:has(#tabulation-print-document)),
  body.print-tabulation-mode .festio-app-aside,
  body.print-tabulation-mode .festio-app-header,
  body.print-tabulation-mode .festio-app-main > *:not(:has(#tabulation-print-document)),
  body.print-tabulation-mode .festio-modal-backdrop,
  body.print-tabulation-mode .festio-modal-header,
  body.print-tabulation-mode .festio-modal-footer,
  body.print-tabulation-mode [role="dialog"] > header,
  body.print-tabulation-mode [role="dialog"] > footer {
    display: none !important;
  }
  body.print-tabulation-mode .festio-workspace-canvas,
  body.print-tabulation-mode .festio-app-main-col,
  body.print-tabulation-mode .festio-app-main,
  body.print-tabulation-mode .festio-modal-root,
  body.print-tabulation-mode .festio-modal-viewport,
  body.print-tabulation-mode [role="dialog"],
  body.print-tabulation-mode [role="dialog"] * {
    position: static !important;
    inset: auto !important;
    min-height: 0 !important;
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
  }
  body.print-tabulation-mode .festio-workspace-canvas,
  body.print-tabulation-mode .festio-app-main-col,
  body.print-tabulation-mode .festio-app-main,
  body.print-tabulation-mode .festio-modal-root,
  body.print-tabulation-mode .festio-modal-viewport,
  body.print-tabulation-mode .festio-modal-body {
    display: block !important;
    width: 100% !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 0 !important;
    background: #fff !important;
  }
  body.print-tabulation-mode [role="dialog"] {
    position: static !important;
    display: block !important;
    width: 100% !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    background: #fff !important;
  }
  body.print-tabulation-mode #tabulation-print-document {
    page: tabulation-sheet;
    display: block !important;
    width: 100% !important;
    border: 0 !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    padding: 0 !important;
    font-size: 8pt !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  #tabulation-print-document .overflow-x-auto { overflow: visible !important; }
  #tabulation-print-document table { page-break-inside: auto; }
  #tabulation-print-document tr { break-inside: avoid; page-break-inside: avoid; }
}`,
        }}
      />
    </Modal>
  );
};
