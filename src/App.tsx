import React, { useEffect, useMemo, useState } from 'react';
import {
  Scale,
  Plus,
  Search,
  FileSpreadsheet,
  DatabaseBackup,
  Keyboard,
  FolderOpen,
  FileText,
  UserCheck,
} from 'lucide-react';
import type { CaseParty, CaseRecord, CaseWithParties } from './types/legal';
import { createCase, deleteCase, listCases, updateCase } from './db/database';
import { backupSqliteDatabase, exportCaseRegisterToExcel } from './engines/excelExport';
import { CaseProfileTab } from './components/CaseProfileTab';
import { GenerateDocumentsTab } from './components/GenerateDocumentsTab';
import { HindiSetupModal } from './components/HindiSetupModal';

type WorkspaceTab = 'profile' | 'documents';

export const App: React.FC = () => {
  const [cases, setCases] = useState<CaseWithParties[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('profile');
  const [saving, setSaving] = useState(false);
  const [showHindiGuide, setShowHindiGuide] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4000);
  };

  const refreshCases = async (selectId?: number | null) => {
    try {
      const list = await listCases();
      setCases(list);
      if (selectId !== undefined) {
        setSelectedCaseId(selectId);
      } else if (list.length > 0 && selectedCaseId === null) {
        setSelectedCaseId(list[0].id);
      }
    } catch (err) {
      console.error('Failed to load cases:', err);
    }
  };

  useEffect(() => {
    void refreshCases();
  }, []);

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return cases;
    return cases.filter((c) => {
      const partyText = c.parties.map((p) => p.full_name).join(' ').toLowerCase();
      return (
        (c.case_number ?? '').toLowerCase().includes(q) ||
        (c.court_name ?? '').toLowerCase().includes(q) ||
        (c.case_type ?? '').toLowerCase().includes(q) ||
        partyText.includes(q)
      );
    });
  }, [cases, searchQuery]);

  const selectedCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) ?? null,
    [cases, selectedCaseId]
  );

  const handleSaveCase = async (
    data: Omit<CaseRecord, 'id' | 'created_at' | 'updated_at'>,
    parties: Omit<CaseParty, 'id' | 'case_id'>[],
    existingCaseId?: number
  ) => {
    setSaving(true);
    try {
      if (existingCaseId) {
        await updateCase(existingCaseId, data, parties);
        await refreshCases(existingCaseId);
        showToast('Case profile updated.');
      } else {
        const newId = await createCase(data, parties);
        await refreshCases(newId);
        showToast('New case created.');
      }
    } catch (err) {
      showToast(`Save failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCase = async (caseId: number) => {
    const confirmed = window.confirm(
      'Delete this case and its saved party records? Generated Word files in Documents/LegalCases will remain untouched.'
    );
    if (!confirmed) return;
    try {
      await deleteCase(caseId);
      await refreshCases(null);
      setActiveTab('profile');
      showToast('Case deleted.');
    } catch (err) {
      showToast(`Delete failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleExportExcel = async () => {
    try {
      const path = await exportCaseRegisterToExcel();
      if (path) showToast(`Case register exported: ${path}`);
    } catch (err) {
      showToast(`Export failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleBackupDb = async () => {
    try {
      const path = await backupSqliteDatabase();
      if (path) showToast(`Database backed up: ${path}`);
    } catch (err) {
      showToast(`Backup failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white text-slate-900">
      {/* Left Sidebar */}
      <aside className="flex w-72 shrink-0 flex-col border-r border-slate-200 bg-slate-50">
        {/* Brand Header */}
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-amber-500">
            <Scale className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-slate-900">Legal Diary</h1>
            <p className="font-hindi text-[11px] text-slate-500">
              हिंदी विधिक दस्तावेज़ ऑटोमेशन
            </p>
          </div>
        </div>

        {/* New Case CTA + Search */}
        <div className="space-y-2.5 border-b border-slate-200 p-3">
          <button
            type="button"
            onClick={() => {
              setSelectedCaseId(null);
              setActiveTab('profile');
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            New Case (नया प्रकरण)
          </button>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search case, party, court..."
              className="w-full rounded-md border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-amber-700 focus:outline-none"
            />
          </div>
        </div>

        {/* Case List */}
        <div className="flex-1 overflow-y-auto p-2">
          {filteredCases.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-slate-500">
              <FolderOpen className="mx-auto mb-2 h-6 w-6 text-slate-300" />
              {cases.length === 0
                ? 'No cases yet. Click "+ New Case" to start.'
                : 'No matching cases found.'}
            </div>
          ) : (
            <ul className="space-y-1">
              {filteredCases.map((c) => {
                const isSelected = c.id === selectedCaseId;
                const plaintiff = c.parties.find(
                  (p) => p.role === 'plaintiff' || p.role === 'applicant'
                );
                const defendant = c.parties.find(
                  (p) => p.role === 'defendant' || p.role === 'respondent'
                );
                const titleLine =
                  plaintiff && defendant
                    ? `${plaintiff.full_name} बनाम ${defendant.full_name}`
                    : plaintiff?.full_name || c.case_number || `Case #${c.id}`;

                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedCaseId(c.id)}
                      className={`w-full rounded-lg px-3 py-2.5 text-left transition-colors ${
                        isSelected
                          ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200'
                          : 'text-slate-700 hover:bg-slate-100/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] font-semibold text-amber-800">
                          {c.case_number || `Case #${c.id}`}
                        </span>
                        {c.filing_date && (
                          <span className="shrink-0 text-[10px] text-slate-400">
                            {c.filing_date}
                          </span>
                        )}
                      </div>
                      <p className="font-hindi mt-0.5 truncate text-xs font-medium text-slate-900">
                        {titleLine}
                      </p>
                      <p className="font-hindi mt-0.5 truncate text-[11px] text-slate-500">
                        {c.court_name}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Bottom Utility Actions */}
        <div className="space-y-1 border-t border-slate-200 bg-slate-50 p-3">
          <button
            type="button"
            onClick={handleExportExcel}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200/60"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            Export Case Register (.xlsx)
          </button>
          <button
            type="button"
            onClick={handleBackupDb}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200/60"
          >
            <DatabaseBackup className="h-3.5 w-3.5 text-slate-600" />
            Backup Database (.db)
          </button>
          <button
            type="button"
            onClick={() => setShowHindiGuide(true)}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50"
          >
            <Keyboard className="h-3.5 w-3.5" />
            Hindi Typing Setup Guide
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="flex flex-1 flex-col overflow-hidden bg-white">
        {/* Top Workspace Header & Tabs */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-3.5">
          <div>
            <h2 className="font-hindi text-base font-semibold text-slate-900">
              {selectedCase
                ? selectedCase.case_number
                  ? `${selectedCase.case_number} — ${selectedCase.court_name}`
                  : selectedCase.court_name
                : 'New Case Profile'}
            </h2>
            <p className="text-xs text-slate-500">
              100% Local SQLite Storage • Offline-Ready A4 Court Document Generator
            </p>
          </div>

          <nav className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'profile'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" />
              Case Profile &amp; Parties
            </button>
            <button
              type="button"
              disabled={!selectedCase}
              onClick={() => setActiveTab('documents')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                activeTab === 'documents'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Generate Documents
            </button>
          </nav>
        </header>

        {/* Scrollable Workspace Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          <div className="mx-auto max-w-5xl">
            {activeTab === 'profile' || !selectedCase ? (
              <CaseProfileTab
                selectedCase={selectedCase}
                onSaveCase={handleSaveCase}
                onDeleteCase={handleDeleteCase}
                saving={saving}
              />
            ) : (
              <GenerateDocumentsTab caseData={selectedCase} />
            )}
          </div>
        </div>
      </main>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 max-w-md rounded-lg border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}

      {/* Windows Offline Hindi Setup Modal */}
      <HindiSetupModal open={showHindiGuide} onClose={() => setShowHindiGuide(false)} />
    </div>
  );
};

export default App;
