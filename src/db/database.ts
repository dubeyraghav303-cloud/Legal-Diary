import Database from '@tauri-apps/plugin-sql';
import type {
  CaseParty,
  CaseRecord,
  CaseWithParties,
  GeneratedDocumentRecord,
  LegalDictionaryEntry,
  TemplateKey,
} from '../types/legal';

let dbInstance: Database | null = null;

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function getDb(): Promise<Database> {
  if (!dbInstance) {
    dbInstance = await Database.load('sqlite:cases.db');
  }
  return dbInstance;
}

export async function listCases(): Promise<CaseWithParties[]> {
  if (!isTauriRuntime()) return [];
  const db = await getDb();
  const cases = await db.select<CaseRecord[]>(
    'SELECT * FROM cases ORDER BY updated_at DESC, id DESC'
  );
  const parties = await db.select<CaseParty[]>(
    'SELECT * FROM case_parties ORDER BY sort_order ASC, id ASC'
  );

  const partiesByCase = new Map<number, CaseParty[]>();
  for (const p of parties) {
    const cid = p.case_id ?? 0;
    const list = partiesByCase.get(cid) ?? [];
    list.push(p);
    partiesByCase.set(cid, list);
  }

  return cases.map((c) => ({
    ...c,
    parties: partiesByCase.get(c.id) ?? [],
  }));
}

export async function createCase(
  data: Omit<CaseRecord, 'id' | 'created_at' | 'updated_at'>,
  parties: Omit<CaseParty, 'id' | 'case_id'>[]
): Promise<number> {
  const db = await getDb();
  const result = await db.execute(
    `INSERT INTO cases (
      case_number, court_name, case_type, police_station, act_sections,
      advocate_name, advocate_enrollment_no, filing_date, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)`,
    [
      data.case_number,
      data.court_name,
      data.case_type,
      data.police_station,
      data.act_sections,
      data.advocate_name,
      data.advocate_enrollment_no,
      data.filing_date,
    ]
  );

  const caseId = result.lastInsertId ?? 0;
  await replaceCaseParties(caseId, parties);
  await learnDictionaryFromCase(data);
  return caseId;
}

export async function updateCase(
  caseId: number,
  data: Omit<CaseRecord, 'id' | 'created_at' | 'updated_at'>,
  parties: Omit<CaseParty, 'id' | 'case_id'>[]
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE cases SET
      case_number = $1,
      court_name = $2,
      case_type = $3,
      police_station = $4,
      act_sections = $5,
      advocate_name = $6,
      advocate_enrollment_no = $7,
      filing_date = $8,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = $9`,
    [
      data.case_number,
      data.court_name,
      data.case_type,
      data.police_station,
      data.act_sections,
      data.advocate_name,
      data.advocate_enrollment_no,
      data.filing_date,
      caseId,
    ]
  );

  await replaceCaseParties(caseId, parties);
  await learnDictionaryFromCase(data);
}

export async function deleteCase(caseId: number): Promise<void> {
  const db = await getDb();
  await db.execute('DELETE FROM case_parties WHERE case_id = $1', [caseId]);
  await db.execute('DELETE FROM generated_documents WHERE case_id = $1', [caseId]);
  await db.execute('DELETE FROM cases WHERE id = $1', [caseId]);
}

async function replaceCaseParties(
  caseId: number,
  parties: Omit<CaseParty, 'id' | 'case_id'>[]
): Promise<void> {
  const db = await getDb();
  await db.execute('DELETE FROM case_parties WHERE case_id = $1', [caseId]);
  for (let i = 0; i < parties.length; i++) {
    const p = parties[i];
    if (!p.full_name.trim()) continue;
    await db.execute(
      `INSERT INTO case_parties (
        case_id, role, full_name, father_or_husband_name, age, occupation, address, sort_order
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        caseId,
        p.role,
        p.full_name.trim(),
        p.father_or_husband_name?.trim() || '',
        p.age ?? null,
        p.occupation?.trim() || '',
        p.address?.trim() || '',
        i,
      ]
    );
  }
}

async function learnDictionaryFromCase(
  data: Pick<CaseRecord, 'court_name' | 'police_station'>
): Promise<void> {
  const entries: { category: string; value: string }[] = [];
  if (data.court_name?.trim()) {
    entries.push({ category: 'court', value: data.court_name.trim() });
  }
  if (data.police_station?.trim()) {
    entries.push({ category: 'police_station', value: data.police_station.trim() });
  }

  if (entries.length === 0) return;
  const db = await getDb();
  for (const item of entries) {
    const existing = await db.select<LegalDictionaryEntry[]>(
      'SELECT * FROM legal_dictionary WHERE hindi_value = $1 LIMIT 1',
      [item.value]
    );
    if (existing.length > 0) {
      await db.execute(
        'UPDATE legal_dictionary SET usage_count = usage_count + 1 WHERE id = $1',
        [existing[0].id]
      );
    } else {
      await db.execute(
        'INSERT INTO legal_dictionary (category, hinglish_key, hindi_value, usage_count) VALUES ($1, $2, $3, 1)',
        [item.category, item.value.toLowerCase(), item.value]
      );
    }
  }
}

export async function searchDictionary(query: string): Promise<LegalDictionaryEntry[]> {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed || !isTauriRuntime()) return [];
  const db = await getDb();
  const pattern = `%${trimmed}%`;
  return db.select<LegalDictionaryEntry[]>(
    `SELECT * FROM legal_dictionary
     WHERE LOWER(hinglish_key) LIKE $1 OR hindi_value LIKE $1
     ORDER BY usage_count DESC, id ASC
     LIMIT 8`,
    [pattern]
  );
}

export async function bumpDictionaryUsage(id: number): Promise<void> {
  if (!isTauriRuntime()) return;
  const db = await getDb();
  await db.execute(
    'UPDATE legal_dictionary SET usage_count = usage_count + 1 WHERE id = $1',
    [id]
  );
}

export async function saveGeneratedDocument(params: {
  caseId: number;
  templateKey: TemplateKey;
  documentTitle: string;
  payload: unknown;
  outputFilePath: string | null;
}): Promise<number> {
  const db = await getDb();
  const result = await db.execute(
    `INSERT INTO generated_documents (
      case_id, template_key, document_title, form_payload_json, output_file_path
    ) VALUES ($1, $2, $3, $4, $5)`,
    [
      params.caseId,
      params.templateKey,
      params.documentTitle,
      JSON.stringify(params.payload),
      params.outputFilePath,
    ]
  );
  return result.lastInsertId ?? 0;
}

export async function listGeneratedDocuments(
  caseId: number
): Promise<GeneratedDocumentRecord[]> {
  if (!isTauriRuntime()) return [];
  const db = await getDb();
  return db.select<GeneratedDocumentRecord[]>(
    'SELECT * FROM generated_documents WHERE case_id = $1 ORDER BY created_at DESC, id DESC',
    [caseId]
  );
}
