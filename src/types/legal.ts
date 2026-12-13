export type PartyRole = 'plaintiff' | 'defendant' | 'applicant' | 'respondent' | 'witness';

export interface CaseRecord {
  id: number;
  case_number: string;
  court_name: string;
  case_type: string;
  police_station: string;
  act_sections: string;
  advocate_name: string;
  advocate_enrollment_no: string;
  filing_date: string;
  created_at: string;
  updated_at: string;
}

export interface CaseParty {
  id?: number;
  case_id?: number;
  role: PartyRole;
  full_name: string;
  father_or_husband_name: string;
  age: number | null;
  occupation: string;
  address: string;
  sort_order: number;
}

export interface CaseWithParties extends CaseRecord {
  parties: CaseParty[];
}

export interface GeneratedDocumentRecord {
  id: number;
  case_id: number;
  template_key: TemplateKey;
  document_title: string;
  form_payload_json: string;
  output_file_path: string | null;
  created_at: string;
}

export interface LegalDictionaryEntry {
  id: number;
  category: string;
  hinglish_key: string;
  hindi_value: string;
  usage_count: number;
}

export type TemplateKey = 'nakal_arji' | 'fehrist_form';

export interface FormFieldDefinition {
  name: string;
  labelHindi: string;
  labelEnglish: string;
  type: 'hindi-text' | 'hindi-textarea' | 'select' | 'date' | 'text';
  options?: { value: string; label: string }[];
  placeholder?: string;
  autoFillFrom?: string;
  colSpan?: 1 | 2;
}

export interface DynamicTableColumn {
  key: string;
  labelHindi: string;
  labelEnglish: string;
  widthClass?: string;
  inputType: 'hindi-text' | 'text' | 'select';
  options?: string[];
  supportsMergeWithAbove?: boolean;
  placeholder?: string;
}

export interface DynamicRowData {
  id: string;
  values: Record<string, string>;
  merges: Record<string, boolean>; // columnKey -> mergeWithAbove
}

export interface TemplateDefinition {
  key: TemplateKey;
  titleHindi: string;
  titleEnglish: string;
  subtitle: string;
  templateFileName: string;
  fields: FormFieldDefinition[];
  tableConfig: {
    tableKey: string;
    titleHindi: string;
    titleEnglish: string;
    columns: DynamicTableColumn[];
    supportsMerge: boolean;
  };
  buildInitialValues: (caseData: CaseWithParties) => Record<string, string>;
  buildInitialRows: () => DynamicRowData[];
}
