import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import { exists, mkdir, readFile, stat, writeFile } from '@tauri-apps/plugin-fs';
import { documentDir, join, resourceDir } from '@tauri-apps/api/path';
import { invoke } from '@tauri-apps/api/core';
import { openPath, revealItemInDir } from '@tauri-apps/plugin-opener';
import type { CaseWithParties, DynamicRowData, TemplateDefinition } from '../types/legal';
import { saveGeneratedDocument } from '../db/database';

const MERGE_SENTINEL = '[[MERGE_DOWN]]';
const WORD_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

// Strict OOXML CT_TcPr element order before vMerge (Word 2007 validates element sequence strictly)
const TCPR_BEFORE_VMERGE = new Set([
  'cnfStyle',
  'tcW',
  'gridSpan',
  'hMerge',
]);

const WINDOWS_RESERVED_NAMES = new Set([
  'CON',
  'PRN',
  'AUX',
  'NUL',
  'COM1',
  'COM2',
  'COM3',
  'COM4',
  'COM5',
  'COM6',
  'COM7',
  'COM8',
  'COM9',
  'LPT1',
  'LPT2',
  'LPT3',
  'LPT4',
  'LPT5',
  'LPT6',
  'LPT7',
  'LPT8',
  'LPT9',
]);

/**
 * Aggressively sanitizes a folder name for Windows NTFS + MS Word 2007 compatibility.
 * Strips Windows-illegal characters, control chars, trailing dots/spaces, and falls back
 * to ASCII-safe `Case_<id>` when the input is empty or contains non-ASCII/tricky text.
 */
export function sanitizeWindowsFolderName(input: string, fallbackId: number): string {
  const asciiOnly = input
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/[^\x20-\x7E]/g, '') // Keep ASCII-safe characters for Word 2007 shell paths
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._]+|[._]+$/g, '') // Strip leading/trailing dots and underscores
    .slice(0, 48);

  if (!asciiOnly || WINDOWS_RESERVED_NAMES.has(asciiOnly.toUpperCase())) {
    return `Case_${fallbackId}`;
  }

  return asciiOnly;
}

function formatTimestamp(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}_${hh}${min}`;
}

function isElementNamed(node: ChildNode, localName: string): node is Element {
  return node.nodeType === Node.ELEMENT_NODE && (node as Element).localName === localName;
}

/**
 * Dynamic Vertical Merge Post-Processor (Free, Zero Paid Plugins, MS Word 2007 strict OOXML):
 * Locates every <w:tc> containing [[MERGE_DOWN]], clears its text, injects <w:vMerge/>
 * in valid CT_TcPr order using strict WordprocessingML namespaces, and ensures the corresponding
 * cell in the immediately preceding <w:tr> has <w:vMerge w:val="restart"/>.
 */
export function applyDynamicVerticalMerges(xmlString: string): string {
  if (!xmlString.includes(MERGE_SENTINEL)) {
    return xmlString;
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, 'application/xml');
  const parseError = doc.getElementsByTagName('parsererror');
  if (parseError.length > 0) {
    console.warn('XML parse error during merge post-processing; returning unmodified XML.');
    return xmlString;
  }

  const tables = Array.from(doc.getElementsByTagNameNS(WORD_NS, 'tbl'));

  for (const tbl of tables) {
    const trs = Array.from(tbl.childNodes).filter((n): n is Element =>
      isElementNamed(n, 'tr')
    );

    for (let rowIdx = 1; rowIdx < trs.length; rowIdx++) {
      const currentRow = trs[rowIdx];
      const prevRow = trs[rowIdx - 1];

      const currentCells = Array.from(currentRow.childNodes).filter((n): n is Element =>
        isElementNamed(n, 'tc')
      );
      const prevCells = Array.from(prevRow.childNodes).filter((n): n is Element =>
        isElementNamed(n, 'tc')
      );

      for (let colIdx = 0; colIdx < currentCells.length; colIdx++) {
        const tc = currentCells[colIdx];
        const cellText = tc.textContent ?? '';
        if (!cellText.includes(MERGE_SENTINEL)) continue;

        // 1. Clear all text nodes inside this merged cell
        const textNodes = Array.from(tc.getElementsByTagNameNS(WORD_NS, 't'));
        for (const tNode of textNodes) {
          tNode.textContent = '';
        }

        // 2. Ensure <w:tcPr> exists and insert <w:vMerge/> in strict CT_TcPr order
        ensureVMerge(doc, tc, false);

        // 3. Ensure corresponding cell in previous row has <w:vMerge w:val="restart"/>
        const prevTc = prevCells[colIdx];
        if (prevTc) {
          ensureVMerge(doc, prevTc, true);
        }
      }
    }
  }

  const serializer = new XMLSerializer();
  return serializer.serializeToString(doc);
}

function ensureVMerge(doc: Document, tc: Element, isRestart: boolean): void {
  let tcPr = Array.from(tc.childNodes).find((n): n is Element =>
    isElementNamed(n, 'tcPr')
  );

  if (!tcPr) {
    tcPr = doc.createElementNS(WORD_NS, 'w:tcPr');
    tc.insertBefore(tcPr, tc.firstChild);
  }

  const existingVMerge = Array.from(tcPr.childNodes).find((n): n is Element =>
    isElementNamed(n, 'vMerge')
  );

  if (existingVMerge) {
    return;
  }

  const vMerge = doc.createElementNS(WORD_NS, 'w:vMerge');
  if (isRestart) {
    vMerge.setAttributeNS(WORD_NS, 'w:val', 'restart');
  }

  // Insert after cnfStyle / tcW / gridSpan / hMerge and before tcBorders / shd / tcMar / vAlign
  const insertBeforeNode = Array.from(tcPr.childNodes).find(
    (n) => n.nodeType === Node.ELEMENT_NODE && !TCPR_BEFORE_VMERGE.has((n as Element).localName)
  );

  if (insertBeforeNode) {
    tcPr.insertBefore(vMerge, insertBeforeNode);
  } else {
    tcPr.appendChild(vMerge);
  }
}

/**
 * Loads the bundled master .docx template using Tauri's resourceDir() + join().
 * Checks both `resources/templates/<file>` and `templates/<file>` for cross-platform safety.
 */
async function readBundledTemplateBytes(templateFileName: string): Promise<Uint8Array> {
  const resDir = await resourceDir();
  const candidates = [
    await join(resDir, 'resources', 'templates', templateFileName),
    await join(resDir, 'templates', templateFileName),
  ];

  const errors: string[] = [];
  for (const candidate of candidates) {
    try {
      if (await exists(candidate)) {
        const bytes = await readFile(candidate);
        if (bytes && bytes.length > 0) {
          return bytes;
        }
      }
    } catch (err) {
      errors.push(`${candidate}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  throw new Error(
    `Template read failed (${templateFileName}). Checked: ${candidates.join(' | ')}${
      errors.length ? ` — Details: ${errors.join('; ')}` : ''
    }`
  );
}

/**
 * Opens a generated .docx file in MS Word.
 * Tries `@tauri-apps/plugin-opener` first, then falls back to the Rust `open_docx_windows`
 * command (which uses Windows `cmd /C start "" "<path>"` with CREATE_NO_WINDOW).
 */
export async function openDocxInWord(savedFilePath: string): Promise<void> {
  try {
    await openPath(savedFilePath);
    return;
  } catch (openerErr) {
    console.warn('plugin-opener openPath failed, falling back to open_docx_windows:', openerErr);
    try {
      await invoke('open_docx_windows', { path: savedFilePath });
      return;
    } catch (fallbackErr) {
      const msg1 = openerErr instanceof Error ? openerErr.message : String(openerErr);
      const msg2 = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
      throw new Error(`${msg1} | Fallback failed: ${msg2}`);
    }
  }
}

/**
 * Reveals the saved .docx file in Windows Explorer / macOS Finder.
 */
export async function revealDocxInFolder(savedFilePath: string): Promise<void> {
  await revealItemInDir(savedFilePath);
}

export interface GenerateDocxParams {
  caseData: CaseWithParties;
  template: TemplateDefinition;
  fieldValues: Record<string, string>;
  rows: DynamicRowData[];
  openInWord: boolean;
}

export interface GenerateDocxResult {
  savedFilePath: string;
  documentId: number;
  openError?: string;
}

export async function generateAndSaveDocx(
  params: GenerateDocxParams
): Promise<GenerateDocxResult> {
  const { caseData, template, fieldValues, rows, openInWord } = params;

  // 1. Read bundled master template using resourceDir() + join()
  const templateBytes = await readBundledTemplateBytes(template.templateFileName);

  // 2. Build docxtemplater payload with [[MERGE_DOWN]] sentinels where requested
  const renderedRows = rows.map((row, index) => {
    const out: Record<string, string> = {};
    for (const col of template.tableConfig.columns) {
      const shouldMerge = index > 0 && Boolean(row.merges[col.key]);
      out[col.key] = shouldMerge ? MERGE_SENTINEL : (row.values[col.key] ?? '');
    }
    if (template.key === 'nakal_arji') {
      const d = (row.values.doc_date ?? '').trim();
      out.doc_date_display = d ? ` (तिथि: ${d})` : '';
    }
    return out;
  });

  const payload: Record<string, unknown> = {
    ...fieldValues,
    [template.tableConfig.tableKey]: renderedRows,
  };

  // 3. Render with PizZip + Docxtemplater + Word 2007 XML merge patcher
  let outputBytes: Uint8Array;
  try {
    const zip = new PizZip(templateBytes);
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      nullGetter: () => '',
    });
    doc.render(payload);

    const outZip = doc.getZip();
    const docXmlFile = outZip.file('word/document.xml');
    if (docXmlFile) {
      const originalXml = docXmlFile.asText();
      const patchedXml = applyDynamicVerticalMerges(originalXml);
      outZip.file('word/document.xml', patchedXml);
    }

    outputBytes = outZip.generate({
      type: 'uint8array',
      compression: 'DEFLATE',
    });

    if (!outputBytes || outputBytes.length === 0) {
      throw new Error('Generated .docx buffer is empty.');
    }
  } catch (err) {
    throw new Error(
      `Template render failed: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  // 4. Compute Windows-safe output path using documentDir() + join()
  let savedFilePath: string;
  try {
    const primaryParty = caseData.parties.find(
      (p) => p.role === 'plaintiff' || p.role === 'applicant'
    );
    const folderLabel = sanitizeWindowsFolderName(
      caseData.case_number?.trim() || primaryParty?.full_name || '',
      caseData.id
    );
    const fileName = `${template.key}_${formatTimestamp()}.docx`;

    const docDir = await documentDir();
    const targetFolderPath = await join(docDir, 'LegalCases', folderLabel);
    await mkdir(targetFolderPath, { recursive: true });

    savedFilePath = await join(targetFolderPath, fileName);
    await writeFile(savedFilePath, outputBytes);

    // Verify file was written and is non-empty before attempting to launch MS Word
    const fileInfo = await stat(savedFilePath);
    if (!fileInfo || fileInfo.size === 0) {
      throw new Error(`Written file is 0 bytes at ${savedFilePath}`);
    }
  } catch (err) {
    throw new Error(
      `File write failed: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  // 5. Persist record in SQLite
  let documentId = 0;
  try {
    documentId = await saveGeneratedDocument({
      caseId: caseData.id,
      templateKey: template.key,
      documentTitle: template.titleHindi,
      payload: { fieldValues, rows },
      outputFilePath: savedFilePath,
    });
  } catch (err) {
    console.error('SQLite history save failed (file was still saved):', err);
  }

  // 6. Launch directly in MS Word (if this fails, return openError so UI still shows saved path + Open Folder)
  let openError: string | undefined;
  if (openInWord) {
    try {
      await openDocxInWord(savedFilePath);
    } catch (err) {
      openError = err instanceof Error ? err.message : String(err);
    }
  }

  return { savedFilePath, documentId, openError };
}
