'use client';

import React from 'react';
import { RefreshCw } from 'lucide-react';

export function OfflineRetryButton() {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#2563EB] text-sm font-semibold text-white hover:from-[#4338CA] hover:to-[#1D4ED8] transition-all shadow-[0_10px_24px_-10px_rgba(79,70,229,0.55)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2"
    >
      <RefreshCw className="h-4 w-4" aria-hidden="true" />
      Try Again
    </button>
  );
}
