import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import { BaseDirectory, mkdir, readFile, writeFile } from '@tauri-apps/plugin-fs';
import { documentDir, join } from '@tauri-apps/api/path';
import { openPath } from '@tauri-apps/plugin-opener';
import type { CaseWithParties, DynamicRowData, TemplateDefinition } from '../types/legal';
import { saveGeneratedDocument } from '../db/database';

const MERGE_SENTINEL = '[[MERGE_DOWN]]';
const WORD_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

function sanitizeFileSegment(input: string): string {
  const cleaned = input
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 60);
  return cleaned || 'Unnamed_Case';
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
 * Dynamic Vertical Merge Post-Processor (Free, Zero Paid Plugins):
 * Locates every <w:tc> containing [[MERGE_DOWN]], clears its text, injects <w:vMerge/>,
 * and marks the corresponding cell in the immediately preceding <w:tr> with <w:vMerge w:val="restart"/>
 * if it does not already carry a <w:vMerge> element.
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

        // 2. Ensure <w:tcPr> exists and add <w:vMerge/> (continuation)
        ensureVMerge(doc, tc, false);

        // 3. Ensure corresponding cell in previous row has <w:vMerge w:val="restart"/> if not already merging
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
    // Already part of a vertical merge (either restart or continue); preserve it
    return;
  }

  const vMerge = doc.createElementNS(WORD_NS, 'w:vMerge');
  if (isRestart) {
    vMerge.setAttributeNS(WORD_NS, 'w:val', 'restart');
  }
  tcPr.appendChild(vMerge);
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
}

export async function generateAndSaveDocx(
  params: GenerateDocxParams
): Promise<GenerateDocxResult> {
  const { caseData, template, fieldValues, rows, openInWord } = params;

  // 1. Read bundled master template from Tauri Resource directory
  const templateBytes = await readFile(
    `resources/templates/${template.templateFileName}`,
    { baseDir: BaseDirectory.Resource }
  );

  // 2. Build docxtemplater payload with [[MERGE_DOWN]] sentinels where requested
  const renderedRows = rows.map((row, index) => {
    const out: Record<string, string> = {};
    for (const col of template.tableConfig.columns) {
      const shouldMerge = index > 0 && Boolean(row.merges[col.key]);
      out[col.key] = shouldMerge ? MERGE_SENTINEL : (row.values[col.key] ?? '');
    }
    // Helper display string for Nakal Arji document dates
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

  // 3. Render with PizZip + Docxtemplater (open-source core only)
  const zip = new PizZip(templateBytes);
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: () => '',
  });
  doc.render(payload);

  // 4. Post-process word/document.xml for dynamic vertical cell merges
  const outZip = doc.getZip();
  const docXmlFile = outZip.file('word/document.xml');
  if (docXmlFile) {
    const originalXml = docXmlFile.asText();
    const patchedXml = applyDynamicVerticalMerges(originalXml);
    outZip.file('word/document.xml', patchedXml);
  }

  const outputBytes = outZip.generate({
    type: 'uint8array',
    compression: 'DEFLATE',
  });

  // 5. Compute folder: Documents/LegalCases/<Sanitized_CaseNo_or_ClientName>/<TemplateKey>_<YYYY-MM-DD_HHmm>.docx
  const primaryParty = caseData.parties.find(
    (p) => p.role === 'plaintiff' || p.role === 'applicant'
  );
  const folderLabel = sanitizeFileSegment(
    caseData.case_number?.trim() || primaryParty?.full_name || `Case_${caseData.id}`
  );
  const fileName = `${template.key}_${formatTimestamp()}.docx`;

  const relativeFolder = `LegalCases/${folderLabel}`;
  await mkdir(relativeFolder, { baseDir: BaseDirectory.Document, recursive: true });

  const relativeFilePath = `${relativeFolder}/${fileName}`;
  await writeFile(relativeFilePath, outputBytes, { baseDir: BaseDirectory.Document });

  const docDir = await documentDir();
  const savedFilePath = await join(docDir, 'LegalCases', folderLabel, fileName);

  // 6. Persist record in SQLite
  const documentId = await saveGeneratedDocument({
    caseId: caseData.id,
    templateKey: template.key,
    documentTitle: template.titleHindi,
    payload: { fieldValues, rows },
    outputFilePath: savedFilePath,
  });

  // 7. Launch directly in MS Word (or default .docx viewer)
  if (openInWord) {
    await openPath(savedFilePath);
  }

  return { savedFilePath, documentId };
}
