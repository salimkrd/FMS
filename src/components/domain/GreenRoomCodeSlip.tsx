'use client';

import React, { useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { useSafeFest } from '@/context/FestContext';
import { FestivalLogo } from '@/components/domain/FestivalBrand';
import { Button } from '@/components/ui/Button';
import { Printer, ShieldAlert } from 'lucide-react';
import { FirestoreGreenRoomAssignment } from '@/types/firestore';
import { WEB_APP_PRINT_PALETTE, resolvePrintBrand } from '@/domain/printBranding';
import { PrintDocumentFooter } from '@/components/layout/PrintDocumentChrome';

interface GreenRoomCodeSlipProps {
  isOpen: boolean;
  onClose: () => void;
  assignment: FirestoreGreenRoomAssignment | null;
}

export const GreenRoomCodeSlip: React.FC<GreenRoomCodeSlipProps> = ({
  isOpen,
  onClose,
  assignment
}) => {
  const fest = useSafeFest();
  const brand = resolvePrintBrand(fest?.theme);

  useEffect(() => {
    if (!isOpen) {
      document.body.classList.remove('print-code-slip-mode');
      return;
    }
    const cleanup = () => document.body.classList.remove('print-code-slip-mode');
    window.addEventListener('afterprint', cleanup);
    return () => {
      window.removeEventListener('afterprint', cleanup);
      cleanup();
    };
  }, [isOpen]);

  if (!assignment) return null;

  const handlePrint = () => {
    const cleanup = () => document.body.classList.remove('print-code-slip-mode');
    document.body.classList.add('print-code-slip-mode');
    window.addEventListener('afterprint', cleanup, { once: true });
    try {
      window.print();
    } catch {
      cleanup();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Official Anonymous Stage Entry Slip"
      description="Printable accreditation slip for the contestant to carry backstage"
      maxWidth="md"
      footer={
        <div className="flex items-center justify-between w-full">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Printer className="w-4 h-4" />}
            onClick={handlePrint}
          >
            Print Code Slip
          </Button>
        </div>
      }
    >
      <div className="flex justify-center py-2 print:py-0">
        {/* Printable Web-App Violet Backstage Accreditation Pass */}
        <div
          id="printable-code-slip"
          className="w-[330px] rounded-2xl border overflow-hidden shadow-lg bg-white flex flex-col text-center print:shadow-none"
          style={{ borderColor: brand.borderStrongHex }}
        >
          {/* Segmented FESTIO Web-App Top Accent Strip */}
          <div className="flex h-2 w-full">
            <span className="h-full flex-1" style={{ backgroundColor: brand.primaryHex }} />
            <span className="h-full w-20" style={{ backgroundColor: brand.accentHex }} />
            <span className="h-full w-6" style={{ backgroundColor: WEB_APP_PRINT_PALETTE.tealHex }} />
            <span className="h-full w-4" style={{ backgroundColor: WEB_APP_PRINT_PALETTE.amberHex }} />
          </div>

          {/* Stationery Pass Masthead */}
          <div className="px-4 py-3.5 bg-white border-b" style={{ borderBottomColor: brand.borderHex }}>
            <div className="flex items-center justify-center gap-2 mb-1">
              {brand.logoUrl ? (
                <FestivalLogo size={26} />
              ) : (
                <span
                  className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-[10px] font-black text-white"
                  style={{ backgroundColor: brand.primaryHex }}
                >
                  {brand.monogram}
                </span>
              )}
              <span
                className="text-[9.5px] font-extrabold uppercase tracking-[0.2em]"
                style={{ color: brand.primaryHex }}
              >
                GREEN ROOM STAGE PASS
              </span>
            </div>
            <h4 className="text-base font-black tracking-tight uppercase" style={{ color: brand.surfaceHex }}>
              <span className="festival-name">{brand.festivalName}</span>
            </h4>
            <p className="text-[10.5px] text-slate-500 font-medium">
              {brand.tagline || brand.institutionName}
            </p>
          </div>

          {/* Competition Context */}
          <div
            className="px-4 py-3 border-b text-xs"
            style={{ backgroundColor: brand.softTintHex, borderBottomColor: brand.borderHex }}
          >
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono font-extrabold text-[10.5px] mb-1.5 border bg-white"
              style={{
                color: brand.primaryHex,
                borderColor: brand.borderStrongHex,
              }}
            >
              {assignment.competitionCode}
            </div>
            <h3 className="font-extrabold text-sm leading-tight" style={{ color: brand.surfaceHex }}>
              {assignment.competitionName}
            </h3>
            <p className="text-[11px] text-slate-600 mt-1">
              Category: <strong style={{ color: brand.surfaceHex }}>{assignment.categoryName}</strong> · Stage: <strong style={{ color: brand.surfaceHex }}>{assignment.stageName}</strong>
            </p>
            {assignment.type === 'GROUP' && (
              <div
                className="mt-1.5 inline-flex items-center px-2 py-0.5 rounded-full bg-white border text-[10px] font-bold uppercase tracking-wide"
                style={{ borderColor: brand.borderStrongHex, color: brand.surfaceHex }}
              >
                Group Entry{assignment.groupSize ? ` · ${assignment.groupSize} Members` : ''}
              </div>
            )}
          </div>

          {/* GIANT Framed Code Letter Box */}
          <div className="py-5 px-4 bg-white flex flex-col items-center justify-center border-b" style={{ borderBottomColor: brand.borderHex }}>
            <span className="text-[10px] font-extrabold uppercase text-slate-500 tracking-[0.18em] mb-2">
              Official Anonymous Jury Code
            </span>
            <div
              className="w-28 h-28 rounded-2xl text-white flex items-center justify-center shadow-md border-4 relative"
              style={{
                backgroundColor: brand.primaryHex,
                borderColor: brand.borderStrongHex,
              }}
            >
              <span className="text-6xl font-black font-mono tracking-wider">
                {assignment.codeLetter}
              </span>
            </div>
            <span
              className="mt-3 inline-flex items-center rounded-full px-3 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wider border"
              style={{
                backgroundColor: brand.softTintHex,
                color: brand.primaryHex,
                borderColor: brand.borderStrongHex,
              }}
            >
              Appearance Order #{assignment.codeIndex + 1}
            </span>
          </div>

          {/* Confidentiality Rules Notice */}
          <div
            className="p-3.5 bg-amber-50/70 border-b-2 border-dashed border-slate-300 text-left text-[11px] space-y-1.5 text-amber-950"
          >
            <div className="flex items-center gap-1.5 font-extrabold text-[10px] uppercase tracking-wider text-amber-950">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>Strict Anonymity Protocol</span>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[10px] leading-tight text-amber-900">
              <li>Announce <strong>ONLY</strong> your Code Letter ({assignment.codeLetter}) when entering the stage.</li>
              <li>Do <strong>NOT</strong> disclose your name, team, chest number, or institution to the judges.</li>
              <li>Present this pass to the Stage Manager at the backstage desk.</li>
            </ul>
          </div>

          {/* Perforated Verification Stub */}
          <div className="px-4 py-3 bg-white flex items-center justify-between text-left text-[10px]">
            <div>
              <span className="text-slate-500 text-[9px] uppercase tracking-wider font-bold block">Participant Ref</span>
              <span className="font-mono font-extrabold" style={{ color: brand.surfaceHex }}>
                {assignment.chestNumber ? `CHEST #${assignment.chestNumber}` : assignment.registrationCode}
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-500 text-[9px] uppercase tracking-wider font-bold block">Checked In</span>
              <span className="font-bold tabular-nums" style={{ color: brand.surfaceHex }}>
                {new Date(assignment.checkedInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>

          <PrintDocumentFooter brand={brand} compact rightText="Stage Pass" />
        </div>
      </div>
      <style
        dangerouslySetInnerHTML={{
          __html: `@page code-slip {
  size: A5 portrait;
  margin: 8mm;
}
@media print {
  html, body {
    height: auto !important;
    min-height: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
    background: #fff !important;
  }
  body.print-code-slip-mode *:not(#printable-code-slip):not(#printable-code-slip *):not(:has(#printable-code-slip)),
  body.print-code-slip-mode .festio-app-aside,
  body.print-code-slip-mode .festio-app-header,
  body.print-code-slip-mode .festio-app-main > *:not(:has(#printable-code-slip)),
  body.print-code-slip-mode .festio-modal-backdrop,
  body.print-code-slip-mode .festio-modal-header,
  body.print-code-slip-mode .festio-modal-footer,
  body.print-code-slip-mode [role="dialog"] > header,
  body.print-code-slip-mode [role="dialog"] > footer {
    display: none !important;
  }
  body.print-code-slip-mode .festio-workspace-canvas,
  body.print-code-slip-mode .festio-app-main-col,
  body.print-code-slip-mode .festio-app-main,
  body.print-code-slip-mode .festio-modal-root,
  body.print-code-slip-mode .festio-modal-viewport,
  body.print-code-slip-mode .festio-modal-body,
  body.print-code-slip-mode [role="dialog"],
  body.print-code-slip-mode [role="dialog"] * {
    position: static !important;
    inset: auto !important;
    min-height: 0 !important;
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
    box-shadow: none !important;
  }
  body.print-code-slip-mode .festio-workspace-canvas,
  body.print-code-slip-mode .festio-app-main-col,
  body.print-code-slip-mode .festio-app-main,
  body.print-code-slip-mode .festio-modal-root,
  body.print-code-slip-mode .festio-modal-viewport,
  body.print-code-slip-mode .festio-modal-body,
  body.print-code-slip-mode [role="dialog"] {
    display: block !important;
    width: 100% !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    border-radius: 0 !important;
    background: transparent !important;
  }
  body.print-code-slip-mode #printable-code-slip {
    page: code-slip;
    margin: 0 auto !important;
    background: #ffffff !important;
    break-inside: avoid !important;
    page-break-inside: avoid !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
}`,
        }}
      />
    </Modal>
  );
};
