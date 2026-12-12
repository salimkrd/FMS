'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { buildAiAgentDemoReplyTemplates, buildDemoShowcaseLinks } from '@/lib/demoConfig';

interface DemoSandboxCardProps {
  currentUser: User | null;
  demoInitialized: boolean;
  onDemoReset?: () => Promise<void> | void;
}

export function DemoSandboxCard({
  currentUser,
  demoInitialized,
  onDemoReset,
}: DemoSandboxCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [templateLang, setTemplateLang] = useState<'ml' | 'en'>('ml');

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.festio.site';
  const links = buildDemoShowcaseLinks(origin);
  const templates = buildAiAgentDemoReplyTemplates(origin);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      setErrorMessage('Could not copy to clipboard.');
    }
  };

  const handleProvisionOrReset = async () => {
    if (!currentUser || resetting) return;
    setResetting(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const token = await currentUser.getIdToken();
      const res = await fetch('/api/super-admin/demo', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not reset demo sandbox.');
      }
      setStatusMessage(
        `Live Demo Sandbox ready (${data.counts?.teams ?? 4} teams, ${data.counts?.participants ?? 12} participants, ${data.counts?.publishedResults ?? 3} published results).`
      );
      if (onDemoReset) await onDemoReset();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Demo reset failed.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[#C7D2FE] bg-gradient-to-r from-[#EEF2FF]/90 via-[#F8FAFF] to-[#ECFDF5]/80 p-4 sm:p-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#0D9488] text-white shadow-xs">
            <Bot className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-[#0F172A]">Client &amp; AI Agent Live Demo Sandbox</h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                  demoInitialized
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                }`}
              >
                {demoInitialized ? 'Active (/demo)' : 'Not Seeded Yet'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#475569]">
              Share <span className="font-mono font-semibold text-[#4338CA]">{links.demoHubUrl}</span> with clients or your WhatsApp AI bot for instant 1-click demos.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleProvisionOrReset()}
            disabled={resetting || !currentUser}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] px-3.5 text-xs font-semibold text-white shadow-xs transition cursor-pointer disabled:opacity-60"
          >
            {resetting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{demoInitialized ? 'Reset Demo Data' : 'Setup Live Demo Now'}</span>
          </button>

          <Link
            href="/try-demo"
            target="_blank"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#C7D2FE] bg-white px-3 text-xs font-semibold text-[#1E1B4B] hover:bg-[#EEF2FF] transition"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
            <span>Open Demo Hub</span>
            <ExternalLink className="h-3 w-3 text-[#64748B]" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-slate-50 cursor-pointer"
          >
            <span>AI Bot Links</span>
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {statusMessage && (
        <div role="status" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-800">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
          {errorMessage}
        </div>
      )}

      {expanded && (
        <div className="mt-4 pt-4 border-t border-[#C7D2FE]/70 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#4338CA]">
              Quick Shareable Demo URLs
            </p>
            {[
              { key: 'hub', label: 'Interactive Demo Hub (1-Click All Portals)', url: links.demoHubUrl },
              { key: 'public', label: 'Public Festival Website (No Login)', url: links.publicHomeUrl },
              { key: 'results', label: 'Live Championship & Points', url: links.championshipUrl },
            ].map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE4F7] bg-white px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#0F172A]">{item.label}</p>
                  <p className="truncate font-mono text-[11px] text-[#475569]">{item.url}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy(item.key, item.url)}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#CBD5E1] bg-slate-50 px-2.5 text-[11px] font-semibold text-[#1E293B] hover:bg-[#EEF2FF] cursor-pointer"
                >
                  {copiedKey === item.key ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedKey === item.key ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                AI Sales Agent / WhatsApp Reply Template
              </p>
              <div className="inline-flex rounded-lg border border-[#CBD5E1] bg-white p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setTemplateLang('ml')}
                  className={`rounded-md px-2 py-0.5 cursor-pointer ${templateLang === 'ml' ? 'bg-[#0D9488] text-white' : 'text-[#475569]'}`}
                >
                  Malayalam
                </button>
                <button
                  type="button"
                  onClick={() => setTemplateLang('en')}
                  className={`rounded-md px-2 py-0.5 cursor-pointer ${templateLang === 'en' ? 'bg-[#0D9488] text-white' : 'text-[#475569]'}`}
                >
                  English
                </button>
              </div>
            </div>
            <pre className="whitespace-pre-wrap rounded-xl border border-[#DCE4F7] bg-white p-3 text-[11px] leading-relaxed text-[#334155] font-sans">
              {templateLang === 'ml' ? templates.malayalam : templates.english}
            </pre>
            <button
              type="button"
              onClick={() =>
                void handleCopy(
                  'ai-template',
                  templateLang === 'ml' ? templates.malayalam : templates.english
                )
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] px-3 text-xs font-semibold text-white cursor-pointer"
            >
              {copiedKey === 'ai-template' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedKey === 'ai-template' ? 'Template Copied' : 'Copy AI Bot Reply'}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
