'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import {
  BackupMigrationService,
  DryRunMigrationReport,
} from '@/services/backupMigrationService';
import { useFest } from '@/context/FestContext';
import { auth, db } from '@/lib/firebase/client';
import {
  Download,
  Database,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ShieldCheck,
  FileJson,
  Upload,
} from 'lucide-react';

interface DataBackupMigrationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DataBackupMigrationModal: React.FC<DataBackupMigrationModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { festivalScope, festivalId, scopedHeaders } = useFest();

  const [cloudExporting, setCloudExporting] = useState(false);
  const [cloudRestoring, setCloudRestoring] = useState(false);
  const [restoreConfirmId, setRestoreConfirmId] = useState('');
  const [restoreFilePayload, setRestoreFilePayload] = useState<unknown | null>(null);
  const [restoreFileName, setRestoreFileName] = useState('');

  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [report, setReport] = useState<DryRunMigrationReport | null>(null);
  const [migrating, setMigrating] = useState(false);
  const [migrationSuccess, setMigrationSuccess] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleDownloadCloudBackup = async () => {
    const user = auth?.currentUser;
    if (!user || cloudExporting) return;
    setCloudExporting(true);
    setError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/admin/backup', {
        headers: scopedHeaders({ Authorization: `Bearer ${token}` }),
        cache: 'no-store',
      });
      const pkg = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(pkg.error || 'Could not export festival backup.');

      const jsonStr = JSON.stringify(pkg, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `festival-backup-${festivalScope.slug || festivalId}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      const totalDocs = Object.values(pkg.counts || {}).reduce((acc: number, v) => acc + Number(v || 0), 0);
      setDownloadNotice(`Exported isolated festival cloud backup (${totalDocs} documents).`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to export cloud backup.');
    } finally {
      setCloudExporting(false);
    }
  };

  const handleSelectRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setMigrationSuccess(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      setRestoreFilePayload(parsed);
      setRestoreFileName(file.name);
    } catch {
      setError('Invalid JSON backup file.');
      setRestoreFilePayload(null);
      setRestoreFileName('');
    }
  };

  const handleExecuteCloudRestore = async () => {
    const user = auth?.currentUser;
    if (!user || !restoreFilePayload || cloudRestoring) return;
    setCloudRestoring(true);
    setError(null);
    setMigrationSuccess(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/admin/backup', {
        method: 'POST',
        headers: scopedHeaders({
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        }),
        body: JSON.stringify({
          action: 'RESTORE',
          confirmFestivalId: restoreConfirmId.trim(),
          backup: restoreFilePayload,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Restore failed.');

      const total = Object.values(data.restoredCounts || {}).reduce((acc: number, v) => acc + Number(v || 0), 0);
      setMigrationSuccess(`Restored ${total} documents strictly into festival "${festivalId}".`);
      setRestoreFilePayload(null);
      setRestoreFileName('');
      setRestoreConfirmId('');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Cloud restore failed.');
    } finally {
      setCloudRestoring(false);
    }
  };

  const handleDownloadBackup = () => {
    try {
      const result = BackupMigrationService.downloadLocalBackup();
      setDownloadNotice(`Downloaded ${result.filename} (${(result.sizeBytes / 1024).toFixed(1)} KB) successfully.`);
      setTimeout(() => setDownloadNotice(null), 5000);
    } catch (e: unknown) {
      setError('Could not export local backup: ' + (e instanceof Error ? e.message : String(e)));
    }
  };

  const handleRunDryRun = async () => {
    if (!db) {
      setError('Firestore client is not available to run dry-run inspection.');
      return;
    }
    setAnalyzing(true);
    setError(null);
    setMigrationSuccess(null);
    try {
      const plan = await BackupMigrationService.planDryRunMigration(db);
      setReport(plan);
    } catch (e: unknown) {
      setError('Dry-run analysis failed: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleExecuteMigration = async () => {
    if (!db || !report) return;
    if (confirmText.trim().toUpperCase() !== 'MIGRATE') {
      setError('Please type MIGRATE in the confirmation field to proceed.');
      return;
    }
    setMigrating(true);
    setError(null);
    try {
      const outcome = await BackupMigrationService.executeApprovedMigration(db, report);
      const totalMigrated = Object.values(outcome.migratedCounts).reduce((a, b) => a + b, 0);
      setMigrationSuccess(`Successfully migrated ${totalMigrated} items to live Firestore. Pre-migration snapshot saved as ${outcome.snapshotKey}.`);
      setReport(null);
      setConfirmText('');
    } catch (e: unknown) {
      setError('Migration execution failed: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setMigrating(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Festival Backup, Restore & Migration"
      maxWidth="lg"
    >
      <div className="space-y-5">
        {downloadNotice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{downloadNotice}</span>
          </div>
        )}

        {migrationSuccess && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{migrationSuccess}</span>
          </div>
        )}

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Scoped Firestore Export */}
        <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-2xl space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Database className="w-4 h-4 text-blue-600" />
                <span>Scoped Festival Cloud Backup ({festivalScope.slug || festivalId})</span>
              </h4>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Exports all isolated categories, teams, participants, results, points ledger, scoring profiles, and theme settings for this festival only.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              isLoading={cloudExporting}
              leftIcon={<Download className="w-3.5 h-3.5" />}
              onClick={handleDownloadCloudBackup}
            >
              Export Cloud JSON
            </Button>
          </div>

          <div className="border-t border-blue-200/70 pt-3 space-y-2.5">
            <p className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-blue-600" />
              <span>Restore from Scoped JSON Backup</span>
            </p>
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleSelectRestoreFile}
              className="block w-full text-xs text-slate-700 bg-white border border-slate-300 rounded-lg p-2"
            />
            {restoreFilePayload !== null && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={restoreConfirmId}
                  onChange={e => setRestoreConfirmId(e.target.value)}
                  placeholder={`Type "${festivalId}" to confirm`}
                  className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono flex-1 min-w-[200px]"
                />
                <Button
                  variant="outline"
                  size="sm"
                  isLoading={cloudRestoring}
                  disabled={restoreConfirmId.trim() !== festivalId}
                  onClick={handleExecuteCloudRestore}
                >
                  Restore ({restoreFileName})
                </Button>
              </div>
            )}
          </div>
        </div>

        {festivalScope.isLegacyRoot && (
          <div className="space-y-4 pt-2 border-t border-slate-200">
            <div className="p-4 bg-[#F8FAFC] border border-[#E1E7EF] rounded-2xl flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <FileJson className="w-4 h-4 text-[#2563EB]" />
                  <h4 className="text-xs font-bold text-[#111111]">Legacy Local JSON Backup</h4>
                </div>
                <p className="text-[11px] text-[#526070] mt-0.5">
                  Exports local demo browser storage records cleanly.
                </p>
              </div>
              <Button variant="outline" size="sm" leftIcon={<Download className="w-3.5 h-3.5" />} onClick={handleDownloadBackup}>
                Download JSON
              </Button>
            </div>

            <div className="p-4 bg-[#F8FAFC] border border-[#E1E7EF] rounded-2xl space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-[#2563EB]" />
                    <h4 className="text-xs font-bold text-[#111111]">Legacy Firestore Migration Dry-Run</h4>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${analyzing ? 'animate-spin' : ''}`} />}
                  onClick={handleRunDryRun}
                  isLoading={analyzing}
                >
                  Analyze Differences
                </Button>
              </div>

              {report && (
                <div className="space-y-4 pt-2 border-t border-[#E1E7EF]">
                  {report.hasItemsToMigrate ? (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-3">
                      <div className="flex items-center gap-2 text-amber-900 text-xs font-bold">
                        <ShieldCheck className="w-4 h-4 text-amber-600" />
                        <span>Type MIGRATE to migrate {report.totalToMigrateCount} non-duplicate records</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={confirmText}
                          onChange={e => setConfirmText(e.target.value)}
                          placeholder="Type MIGRATE"
                          className="px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-xs font-mono font-bold w-40 uppercase"
                        />
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={handleExecuteMigration}
                          isLoading={migrating}
                          disabled={confirmText.trim().toUpperCase() !== 'MIGRATE'}
                        >
                          Confirm &amp; Migrate
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 text-xs rounded-xl flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>All local records already exist in live Firestore.</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex justify-end pt-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};
