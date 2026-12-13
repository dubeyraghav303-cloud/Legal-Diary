import React, { useEffect, useState } from 'react';
import {
  FileText,
  ExternalLink,
  FolderOpen,
  Save,
  ChevronLeft,
  Clock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type {
  CaseWithParties,
  DynamicRowData,
  GeneratedDocumentRecord,
  TemplateDefinition,
  TemplateKey,
} from '../types/legal';
import { TEMPLATE_LIST, TEMPLATE_REGISTRY } from '../templates/registry';
import {
  generateAndSaveDocx,
  openDocxInWord,
  revealDocxInFolder,
} from '../engines/docxEngine';
import { listGeneratedDocuments, saveGeneratedDocument } from '../db/database';
import { HindiInput } from './HindiInput';
import { DynamicTable } from './DynamicTable';

interface GenerateDocumentsTabProps {
  caseData: CaseWithParties;
}

interface FeedbackState {
  type: 'success' | 'warning' | 'error';
  title: string;
  message: string;
  savedFilePath?: string;
}

export const GenerateDocumentsTab: React.FC<GenerateDocumentsTabProps> = ({ caseData }) => {
  const [activeTemplateKey, setActiveTemplateKey] = useState<TemplateKey | null>(null);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [rows, setRows] = useState<DynamicRowData[]>([]);
  const [history, setHistory] = useState<GeneratedDocumentRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const loadHistory = async () => {
    try {
      const docs = await listGeneratedDocuments(caseData.id);
      setHistory(docs);
    } catch {
      setHistory([]);
    }
  };

  useEffect(() => {
    setActiveTemplateKey(null);
    setFeedback(null);
    void loadHistory();
  }, [caseData.id]);

  const openTemplate = (template: TemplateDefinition, restoreFrom?: GeneratedDocumentRecord) => {
    setFeedback(null);
    if (restoreFrom) {
      try {
        const parsed = JSON.parse(restoreFrom.form_payload_json) as {
          fieldValues?: Record<string, string>;
          rows?: DynamicRowData[];
        };
        setFieldValues(parsed.fieldValues ?? template.buildInitialValues(caseData));
        setRows(parsed.rows ?? template.buildInitialRows());
      } catch {
        setFieldValues(template.buildInitialValues(caseData));
        setRows(template.buildInitialRows());
      }
    } else {
      setFieldValues(template.buildInitialValues(caseData));
      setRows(template.buildInitialRows());
    }
    setActiveTemplateKey(template.key);
  };

  const activeTemplate = activeTemplateKey ? TEMPLATE_REGISTRY[activeTemplateKey] : null;

  const handleOpenExistingInWord = async (filePath: string) => {
    try {
      await openDocxInWord(filePath);
    } catch (err) {
      setFeedback({
        type: 'warning',
        title: 'Saved file, but could not launch MS Word',
        message: err instanceof Error ? err.message : String(err),
        savedFilePath: filePath,
      });
    }
  };

  const handleOpenFolder = async (filePath: string) => {
    try {
      await revealDocxInFolder(filePath);
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'Could not open Explorer folder',
        message: err instanceof Error ? err.message : String(err),
        savedFilePath: filePath,
      });
    }
  };

  const handleSaveDraft = async () => {
    if (!activeTemplate) return;
    setBusy(true);
    setFeedback(null);
    try {
      await saveGeneratedDocument({
        caseId: caseData.id,
        templateKey: activeTemplate.key,
        documentTitle: `${activeTemplate.titleHindi} (Draft)`,
        payload: { fieldValues, rows },
        outputFilePath: null,
      });
      await loadHistory();
      setFeedback({
        type: 'success',
        title: 'Draft saved',
        message: 'Form draft saved locally in SQLite.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'Draft save failed',
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateAndOpen = async () => {
    if (!activeTemplate) return;
    setBusy(true);
    setFeedback(null);
    try {
      const result = await generateAndSaveDocx({
        caseData,
        template: activeTemplate,
        fieldValues,
        rows,
        openInWord: true,
      });
      await loadHistory();

      if (result.openError) {
        setFeedback({
          type: 'warning',
          title: 'Saved file, but could not launch MS Word automatically',
          message: `${result.savedFilePath} — (${result.openError})`,
          savedFilePath: result.savedFilePath,
        });
      } else {
        setFeedback({
          type: 'success',
          title: 'Document saved & opened in MS Word',
          message: result.savedFilePath,
          savedFilePath: result.savedFilePath,
        });
      }
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : String(err);
      let title = 'Document generation failed';
      if (rawMsg.startsWith('Template read failed')) title = 'Template read failed';
      else if (rawMsg.startsWith('Template render failed')) title = 'Template render failed';
      else if (rawMsg.startsWith('File write failed')) title = 'File write failed';

      setFeedback({
        type: 'error',
        title,
        message: rawMsg,
      });
    } finally {
      setBusy(false);
    }
  };

  const renderFeedbackBanner = () => {
    if (!feedback) return null;

    const styles =
      feedback.type === 'success'
        ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
        : feedback.type === 'warning'
        ? 'border-amber-400 bg-amber-50 text-amber-950'
        : 'border-red-300 bg-red-50 text-red-950';

    const iconColor =
      feedback.type === 'success'
        ? 'text-emerald-700'
        : feedback.type === 'warning'
        ? 'text-amber-700'
        : 'text-red-700';

    return (
      <div
        role="alert"
        className={`flex flex-col gap-3 rounded-xl border px-4 py-3.5 text-xs shadow-sm ${styles}`}
      >
        <div className="flex items-start gap-2.5">
          {feedback.type === 'success' ? (
            <CheckCircle2 className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
          ) : (
            <AlertCircle className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{feedback.title}</p>
            <p className="mt-0.5 break-all font-mono text-[11px] opacity-90">
              {feedback.message}
            </p>
          </div>
        </div>

        {feedback.savedFilePath && (
          <div className="flex flex-wrap items-center gap-2 pl-6">
            <button
              type="button"
              onClick={() => handleOpenExistingInWord(feedback.savedFilePath!)}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open in MS Word
            </button>
            <button
              type="button"
              onClick={() => handleOpenFolder(feedback.savedFilePath!)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Open Folder
            </button>
          </div>
        )}
      </div>
    );
  };

  if (!activeTemplate) {
    return (
      <div className="space-y-6 pb-8">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Select Court Form Template (दस्तावेज़ चुनें)
          </h2>
          <p className="text-xs text-slate-500">
            All fields auto-fill from the active Case Profile. Output is formatted for A4 court printing in MS Word (including Word 2007+).
          </p>
        </div>

        {renderFeedbackBanner()}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {TEMPLATE_LIST.map((tpl) => (
            <button
              key={tpl.key}
              type="button"
              onClick={() => openTemplate(tpl)}
              className="group flex flex-col items-start rounded-xl border border-slate-200 bg-white p-5 text-left transition-all hover:border-amber-700 hover:shadow-sm"
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-800 group-hover:bg-amber-700 group-hover:text-white">
                <FileText className="h-5 w-5" />
              </div>
              <h3 className="font-hindi text-base font-semibold text-slate-900">
                {tpl.titleHindi}
              </h3>
              <p className="mt-0.5 text-xs font-medium text-amber-800">{tpl.titleEnglish}</p>
              <p className="font-hindi mt-2 text-xs text-slate-500">{tpl.subtitle}</p>
              <span className="mt-4 inline-flex items-center text-xs font-semibold text-slate-900 group-hover:text-amber-800">
                Open &amp; Pre-fill Form &rarr;
              </span>
            </button>
          ))}
        </div>

        {/* History of generated documents & drafts for this case */}
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3">
            <Clock className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900">
              Recent Generated Documents &amp; Drafts ({history.length})
            </h3>
          </div>
          {history.length === 0 ? (
            <p className="px-5 py-6 text-xs text-slate-500">
              No documents generated for this case yet. Select a template above to create one.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {history.map((doc) => {
                const tpl = TEMPLATE_REGISTRY[doc.template_key];
                return (
                  <li
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-hindi font-medium text-slate-900">
                        {doc.document_title}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {doc.created_at}
                        {doc.output_file_path ? ` • ${doc.output_file_path}` : ' • Draft only'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {tpl && (
                        <button
                          type="button"
                          onClick={() => openTemplate(tpl, doc)}
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Edit Copy
                        </button>
                      )}
                      {doc.output_file_path && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenFolder(doc.output_file_path!)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <FolderOpen className="h-3 w-3" />
                            Folder
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenExistingInWord(doc.output_file_path!)}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Open in Word
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveTemplateKey(null)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            All Forms
          </button>
          <div>
            <h2 className="font-hindi text-base font-semibold text-slate-900">
              {activeTemplate.titleHindi}
            </h2>
            <p className="text-xs text-slate-500">{activeTemplate.titleEnglish}</p>
          </div>
        </div>
      </div>

      {/* Form Fields */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {activeTemplate.fields.map((field) => {
            const val = fieldValues[field.name] ?? '';
            const setVal = (next: string) =>
              setFieldValues((prev) => ({ ...prev, [field.name]: next }));

            return (
              <div
                key={field.name}
                className={field.colSpan === 2 ? 'md:col-span-2' : undefined}
              >
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  <span className="font-hindi text-sm text-slate-900">{field.labelHindi}</span>{' '}
                  <span className="font-normal text-slate-500">• {field.labelEnglish}</span>
                </label>

                {field.type === 'hindi-text' && (
                  <HindiInput
                    value={val}
                    onChange={setVal}
                    placeholder={field.placeholder}
                  />
                )}

                {field.type === 'hindi-textarea' && (
                  <HindiInput
                    multiline
                    rows={2}
                    value={val}
                    onChange={setVal}
                    placeholder={field.placeholder}
                  />
                )}

                {field.type === 'select' && (
                  <select
                    value={val}
                    onChange={(e) => setVal(e.target.value)}
                    className="font-hindi w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-700/15"
                  >
                    {(field.options ?? []).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}

                {(field.type === 'text' || field.type === 'date') && (
                  <input
                    type="text"
                    value={val}
                    onChange={(e) => setVal(e.target.value)}
                    placeholder={field.placeholder}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-700/15"
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Dynamic Repeatable Table */}
      <DynamicTable
        titleHindi={activeTemplate.tableConfig.titleHindi}
        titleEnglish={activeTemplate.tableConfig.titleEnglish}
        columns={activeTemplate.tableConfig.columns}
        rows={rows}
        supportsMerge={activeTemplate.tableConfig.supportsMerge}
        onChange={setRows}
      />

      {/* Sticky Bottom Status Banner + Action Bar (always visible right where user clicks) */}
      <div className="sticky bottom-0 z-10 space-y-2.5">
        {renderFeedbackBanner()}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 px-5 py-3.5 shadow-sm backdrop-blur">
          <p className="text-xs text-slate-500">
            Saves to <code className="rounded bg-slate-100 px-1.5 py-0.5">Documents\LegalCases\</code> and opens in MS Word for <kbd className="rounded border px-1">Ctrl + P</kbd>.
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveDraft}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              Save Draft
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleGenerateAndOpen}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-amber-800 disabled:opacity-50"
            >
              <ExternalLink className="h-4 w-4" />
              {busy ? 'Generating .docx...' : 'Save & Open in MS Word'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
