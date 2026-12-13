import * as XLSX from 'xlsx';
import { save } from '@tauri-apps/plugin-dialog';
import { BaseDirectory, copyFile, writeFile } from '@tauri-apps/plugin-fs';
import { listCases } from '../db/database';

function formatTodayForFile(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export async function exportCaseRegisterToExcel(): Promise<string | null> {
  const cases = await listCases();

  const rows = cases.map((c, idx) => {
    const plaintiff = c.parties.find((p) => p.role === 'plaintiff' || p.role === 'applicant');
    const defendant = c.parties.find((p) => p.role === 'defendant' || p.role === 'respondent');

    return {
      'क्र. / S.No.': idx + 1,
      'मुकदमा नं. / Case No.': c.case_number || '',
      'न्यायालय / Court Name': c.court_name || '',
      'प्रकरण प्रकार / Case Type': c.case_type || '',
      'वादी / Plaintiff': plaintiff?.full_name || '',
      'प्रतिवादी / Defendant': defendant?.full_name || '',
      'अधिनियम व धारा / Act & Sections': c.act_sections || '',
      'थाना / Police Station': c.police_station || '',
      'अधिवक्ता / Advocate': c.advocate_name || '',
      'पंजीकरण क्र. / Enrollment No.': c.advocate_enrollment_no || '',
      'दायर दिनांक / Filing Date': c.filing_date || '',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(
    rows.length > 0
      ? rows
      : [
          {
            'क्र. / S.No.': '',
            'मुकदमा नं. / Case No.': '',
            'न्यायालय / Court Name': '',
          },
        ]
  );

  // Set readable column widths
  worksheet['!cols'] = [
    { wch: 10 },
    { wch: 20 },
    { wch: 34 },
    { wch: 20 },
    { wch: 26 },
    { wch: 26 },
    { wch: 24 },
    { wch: 20 },
    { wch: 24 },
    { wch: 20 },
    { wch: 16 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Case Register');

  const arrayBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const bytes = new Uint8Array(arrayBuffer);

  const selectedPath = await save({
    title: 'Export Case Register (.xlsx)',
    defaultPath: `Legal_Diary_Register_${formatTodayForFile()}.xlsx`,
    filters: [{ name: 'Excel Workbook', extensions: ['xlsx'] }],
  });

  if (!selectedPath) return null;

  await writeFile(selectedPath, bytes);
  return selectedPath;
}

export async function backupSqliteDatabase(): Promise<string | null> {
  const selectedPath = await save({
    title: 'Backup Legal Diary Database',
    defaultPath: `Legal_Diary_Backup_${formatTodayForFile()}.db`,
    filters: [{ name: 'SQLite Database', extensions: ['db'] }],
  });

  if (!selectedPath) return null;

  await copyFile('cases.db', selectedPath, {
    fromPathBaseDir: BaseDirectory.AppData,
  });

  return selectedPath;
}
