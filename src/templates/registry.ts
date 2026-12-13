import type {
  CaseParty,
  CaseWithParties,
  DynamicRowData,
  TemplateDefinition,
  TemplateKey,
} from '../types/legal';

function todayIndianDate(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function formatPartyShort(parties: CaseParty[], roles: CaseParty['role'][]): string {
  const matched = parties.filter((p) => roles.includes(p.role));
  if (matched.length === 0) return '';
  return matched
    .map((p, idx) => {
      const prefix = matched.length > 1 ? `${idx + 1}. ` : '';
      const father = p.father_or_husband_name ? ` पिता/पति ${p.father_or_husband_name}` : '';
      return `${prefix}${p.full_name}${father}`;
    })
    .join(', ');
}

function formatPartyDetailed(parties: CaseParty[], roles: CaseParty['role'][]): string {
  const matched = parties.filter((p) => roles.includes(p.role));
  if (matched.length === 0) return '';
  return matched
    .map((p, idx) => {
      const prefix = matched.length > 1 ? `${idx + 1}. ` : '';
      const parts = [p.full_name];
      if (p.father_or_husband_name) parts.push(`पिता/पति ${p.father_or_husband_name}`);
      if (p.age) parts.push(`उम्र ${p.age} वर्ष`);
      if (p.occupation) parts.push(`व्यवसाय ${p.occupation}`);
      if (p.address) parts.push(`निवासी ${p.address}`);
      return `${prefix}${parts.join(', ')}`;
    })
    .join('\n');
}

function makeRowId(): string {
  return `row_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export const TEMPLATE_REGISTRY: Record<TemplateKey, TemplateDefinition> = {
  nakal_arji: {
    key: 'nakal_arji',
    titleHindi: 'नकल अर्जी (प्रमाणित प्रतिलिपि आवेदन-पत्र)',
    titleEnglish: 'Nakal Arji — Certified Copy Application',
    subtitle: 'प्रमाणित प्रतिलिपि प्राप्त करने हेतु आवेदन-पत्र (A4 कोर्ट फॉर्म)',
    templateFileName: 'nakal_arji.docx',
    fields: [
      {
        name: 'copying_department',
        labelHindi: 'प्रतिलिपि विभाग / न्यायालय स्थान',
        labelEnglish: 'Copying Department',
        type: 'hindi-text',
        placeholder: 'जैसे: जिला न्यायालय, भोपाल',
      },
      {
        name: 'tehsil_district',
        labelHindi: 'तहसील / जिला',
        labelEnglish: 'Tehsil / District',
        type: 'hindi-text',
        placeholder: 'जैसे: भोपाल (म.प्र.)',
      },
      {
        name: 'judge_name',
        labelHindi: 'न्यायाधीश का नाम',
        labelEnglish: 'Judge Name',
        type: 'hindi-text',
        placeholder: 'श्रीमान ...',
      },
      {
        name: 'court_name',
        labelHindi: 'न्यायालय का पद नाम',
        labelEnglish: 'Court Designation',
        type: 'hindi-text',
        autoFillFrom: 'court_name',
      },
      {
        name: 'case_category',
        labelHindi: 'प्रकरण सिविल / क्रिमिनल',
        labelEnglish: 'Case Category',
        type: 'select',
        options: [
          { value: 'सिविल', label: 'सिविल (Civil)' },
          { value: 'क्रिमिनल', label: 'क्रिमिनल (Criminal)' },
        ],
      },
      {
        name: 'case_type',
        labelHindi: 'प्रकरण का प्रकार',
        labelEnglish: 'Case Type',
        type: 'hindi-text',
        autoFillFrom: 'case_type',
      },
      {
        name: 'case_date_year',
        labelHindi: 'प्रकरण दिनांक एवं वर्ष',
        labelEnglish: 'Case Date & Year',
        type: 'hindi-text',
        placeholder: 'जैसे: 12/04/2025',
      },
      {
        name: 'final_order_date',
        labelHindi: 'अंतिम आदेश / निर्णय दिनांक',
        labelEnglish: 'Final Order / Judgment Date',
        type: 'hindi-text',
        placeholder: 'यदि निराकृत हो तो दिनांक',
      },
      {
        name: 'next_hearing_date',
        labelHindi: 'अग्रिम पेशी दिनांक (लंबित प्रकरण)',
        labelEnglish: 'Next Hearing Date (Pending)',
        type: 'hindi-text',
        placeholder: 'जैसे: 25/01/2026',
      },
      {
        name: 'case_year',
        labelHindi: 'वर्ष',
        labelEnglish: 'Year',
        type: 'text',
        placeholder: '2026',
      },
      {
        name: 'centralized_filing_no',
        labelHindi: 'Centralized Filing No. & Year',
        labelEnglish: 'Centralized Filing No. & Year',
        type: 'text',
        autoFillFrom: 'case_number',
        placeholder: 'जैसे: 232301 / 2026',
      },
      {
        name: 'urgency_type',
        labelHindi: 'अर्जेन्ट / साधारण',
        labelEnglish: 'Urgent / Ordinary',
        type: 'select',
        options: [
          { value: 'साधारण', label: 'साधारण (2 रु. / पृष्ठ)' },
          { value: 'अर्जेन्ट', label: 'अर्जेन्ट (4 रु. / पृष्ठ)' },
        ],
      },
      {
        name: 'purpose',
        labelHindi: 'प्रयोजन',
        labelEnglish: 'Purpose',
        type: 'hindi-text',
        placeholder: 'जैसे: अपील / रिकॉर्ड / जानकारी हेतु',
        colSpan: 2,
      },
      {
        name: 'plaintiff_names',
        labelHindi: 'वादी / आवेदक का नाम',
        labelEnglish: 'Plaintiff / Applicant',
        type: 'hindi-textarea',
        autoFillFrom: 'parties.plaintiff',
        colSpan: 2,
      },
      {
        name: 'defendant_names',
        labelHindi: 'प्रतिवादी / अनावेदक का नाम',
        labelEnglish: 'Defendant / Respondent',
        type: 'hindi-textarea',
        autoFillFrom: 'parties.defendant',
        colSpan: 2,
      },
      {
        name: 'total_pages',
        labelHindi: 'वांछित प्रलेखों के कुल पृष्ठों की संख्या',
        labelEnglish: 'Estimated Total Pages',
        type: 'text',
        placeholder: 'जैसे: 10',
      },
      {
        name: 'proposed_fee',
        labelHindi: 'प्रस्तावित शुल्क (रु.)',
        labelEnglish: 'Proposed Fee (INR)',
        type: 'text',
        placeholder: 'जैसे: 20 रु.',
      },
      {
        name: 'is_party_or_rep',
        labelHindi: 'क्या आवेदक पक्षकार या अधिकृत प्रतिनिधि है?',
        labelEnglish: 'Is Party or Authorized Rep?',
        type: 'select',
        options: [
          { value: 'हां', label: 'हां (Yes)' },
          { value: 'नहीं', label: 'नहीं (No)' },
        ],
      },
      {
        name: 'party_name_if_yes',
        labelHindi: 'यदि हां तो पक्षकार का नाम',
        labelEnglish: 'Party Name (if Yes)',
        type: 'hindi-text',
      },
      {
        name: 'presiding_officer_permission',
        labelHindi: 'यदि पक्षकार नहीं है तो पीठासीन अधिकारी की अनुमति प्राप्त है?',
        labelEnglish: 'Presiding Officer Permission?',
        type: 'select',
        options: [
          { value: 'लागू नहीं', label: 'लागू नहीं (N/A)' },
          { value: 'हां', label: 'हां (Yes)' },
          { value: 'नहीं', label: 'नहीं (No)' },
        ],
      },
      {
        name: 'advocate_registration_no',
        labelHindi: 'अधिवक्ता रजिस्ट्रेशन नंबर',
        labelEnglish: 'Advocate Enrollment / Registration No.',
        type: 'text',
        autoFillFrom: 'advocate_enrollment_no',
      },
      {
        name: 'applicant_name_address',
        labelHindi: 'आवेदक का नाम एवं पूर्ण पता',
        labelEnglish: 'Applicant Name & Full Address',
        type: 'hindi-textarea',
        colSpan: 2,
      },
      {
        name: 'mobile_number',
        labelHindi: 'मोबाईल नं. / फोन नं.',
        labelEnglish: 'Mobile / Phone No.',
        type: 'text',
      },
      {
        name: 'email_fax',
        labelHindi: 'ईमेल एवं फेक्स',
        labelEnglish: 'Email & Fax',
        type: 'text',
      },
      {
        name: 'advocate_for_role',
        labelHindi: 'अधिवक्ता वास्ते (पक्ष)',
        labelEnglish: 'Advocate Appearing For',
        type: 'select',
        options: [
          { value: 'अधिवक्ता वास्ते वादी / आवेदक', label: 'अधिवक्ता वास्ते वादी / आवेदक' },
          { value: 'अधिवक्ता वास्ते प्रतिवादी / अनावेदक', label: 'अधिवक्ता वास्ते प्रतिवादी / अनावेदक' },
        ],
      },
      {
        name: 'place',
        labelHindi: 'स्थान',
        labelEnglish: 'Place',
        type: 'hindi-text',
      },
      {
        name: 'application_date',
        labelHindi: 'दिनांक',
        labelEnglish: 'Date',
        type: 'text',
      },
    ],
    tableConfig: {
      tableKey: 'documents',
      titleHindi: 'वांछित प्रलेखों का विवरण जिसकी प्रमाणित प्रति चाही गई है (तिथि सहित)',
      titleEnglish: 'Requested Certified Documents',
      supportsMerge: false,
      columns: [
        {
          key: 'serial_no',
          labelHindi: 'क्र.',
          labelEnglish: 'S.No.',
          widthClass: 'w-16',
          inputType: 'text',
          placeholder: '1',
        },
        {
          key: 'doc_description',
          labelHindi: 'प्रलेख का विवरण',
          labelEnglish: 'Document Description',
          widthClass: 'flex-1',
          inputType: 'hindi-text',
          placeholder: 'जैसे: आदेश पत्रिका / वाद पत्र / अंतिम आदेश',
        },
        {
          key: 'doc_date',
          labelHindi: 'तिथि',
          labelEnglish: 'Date',
          widthClass: 'w-36',
          inputType: 'text',
          placeholder: 'DD/MM/YYYY',
        },
      ],
    },
    buildInitialValues: (caseData: CaseWithParties) => {
      const plaintiffNames = formatPartyShort(caseData.parties, ['plaintiff', 'applicant']);
      const defendantNames = formatPartyShort(caseData.parties, ['defendant', 'respondent']);
      const yearMatch = caseData.filing_date?.match(/\d{4}/);
      return {
        copying_department: caseData.court_name || '',
        tehsil_district: '',
        judge_name: '',
        court_name: caseData.court_name || '',
        case_category: 'सिविल',
        case_type: caseData.case_type || '',
        case_date_year: caseData.filing_date || '',
        final_order_date: '',
        next_hearing_date: '',
        case_year: yearMatch ? yearMatch[0] : String(new Date().getFullYear()),
        centralized_filing_no: caseData.case_number || '',
        urgency_type: 'साधारण',
        purpose: 'न्यायालयीन कार्यवाही एवं रिकॉर्ड हेतु',
        plaintiff_names: plaintiffNames,
        defendant_names: defendantNames,
        total_pages: '',
        proposed_fee: '',
        is_party_or_rep: 'हां',
        party_name_if_yes: plaintiffNames,
        presiding_officer_permission: 'लागू नहीं',
        applicant_name_address: caseData.advocate_name
          ? `अधिवक्ता ${caseData.advocate_name}`
          : plaintiffNames,
        mobile_number: '',
        email_fax: '',
        advocate_registration_no: caseData.advocate_enrollment_no || '',
        advocate_for_role: 'अधिवक्ता वास्ते वादी / आवेदक',
        place: '',
        application_date: todayIndianDate(),
      };
    },
    buildInitialRows: (): DynamicRowData[] => [
      {
        id: makeRowId(),
        values: { serial_no: '1', doc_description: 'आदेश पत्रिका की प्रमाणित प्रति', doc_date: '' },
        merges: {},
      },
      {
        id: makeRowId(),
        values: { serial_no: '2', doc_description: '', doc_date: '' },
        merges: {},
      },
    ],
  },

  fehrist_form: {
    key: 'fehrist_form',
    titleHindi: 'फेहरिस्त फार्म (दस्तावेज़ सूची)',
    titleEnglish: 'Fehrist Form — List of Documents',
    subtitle: 'न्यायालय में प्रस्तुत किए जाने वाले कागजात की सूची (A4 कोर्ट फॉर्म)',
    templateFileName: 'fehrist_form.docx',
    fields: [
      {
        name: 'case_number',
        labelHindi: 'मुकदमा नं.',
        labelEnglish: 'Case Number',
        type: 'text',
        autoFillFrom: 'case_number',
      },
      {
        name: 'court_name',
        labelHindi: 'न्यायालय श्रीमान',
        labelEnglish: 'Court Name',
        type: 'hindi-text',
        autoFillFrom: 'court_name',
      },
      {
        name: 'plaintiff_details',
        labelHindi: 'वादी का विवरण',
        labelEnglish: 'Plaintiff Details',
        type: 'hindi-textarea',
        autoFillFrom: 'parties.plaintiff',
        colSpan: 2,
      },
      {
        name: 'defendant_details',
        labelHindi: 'प्रतिवादी का विवरण',
        labelEnglish: 'Defendant Details',
        type: 'hindi-textarea',
        autoFillFrom: 'parties.defendant',
        colSpan: 2,
      },
      {
        name: 'claim_amount',
        labelHindi: 'दावा रुपये',
        labelEnglish: 'Suit / Claim Valuation (Rs.)',
        type: 'hindi-text',
        placeholder: 'जैसे: 5,00,000/- रुपये',
      },
      {
        name: 'filing_party_and_purpose',
        labelHindi: 'प्रस्तुतकर्ता एवं प्रयोजन ("इसमें मैं ... पुराने के लिए")',
        labelEnglish: 'Filing Party & Purpose',
        type: 'hindi-text',
        placeholder: 'जैसे: वादी अपना दावा',
      },
      {
        name: 'place',
        labelHindi: 'स्थान',
        labelEnglish: 'Place',
        type: 'hindi-text',
      },
      {
        name: 'filing_date',
        labelHindi: 'दिनांक',
        labelEnglish: 'Date',
        type: 'text',
        autoFillFrom: 'filing_date',
      },
    ],
    tableConfig: {
      tableKey: 'rows',
      titleHindi: 'दस्तावेजों की सूची (फेहरिस्त तालिका)',
      titleEnglish: 'Document List Table (supports Merge with Row Above)',
      supportsMerge: true,
      columns: [
        {
          key: 'serial_no',
          labelHindi: 'अ.क्र. (1)',
          labelEnglish: 'S.No.',
          widthClass: 'w-16',
          inputType: 'text',
          placeholder: '1',
        },
        {
          key: 'doc_description',
          labelHindi: 'दस्तावेज का वर्णन (2)',
          labelEnglish: 'Document Description',
          widthClass: 'flex-1',
          inputType: 'hindi-text',
          supportsMergeWithAbove: true,
          placeholder: 'जैसे: विक्रय पत्र की प्रमाणित प्रति / आधार कार्ड',
        },
        {
          key: 'doc_date',
          labelHindi: 'मिति या तारीख (3)',
          labelEnglish: 'Date',
          widthClass: 'w-36',
          inputType: 'text',
          supportsMergeWithAbove: true,
          placeholder: 'DD/MM/YYYY',
        },
        {
          key: 'original_or_copy',
          labelHindi: 'असल या नकल (4)',
          labelEnglish: 'Original / Copy',
          widthClass: 'w-36',
          inputType: 'select',
          options: ['मूल प्रति (असल)', 'छायाप्रति (नकल)', 'प्रमाणित प्रति'],
          supportsMergeWithAbove: true,
        },
        {
          key: 'remarks',
          labelHindi: 'नहीं / रिमार्क (5)',
          labelEnglish: 'Remarks',
          widthClass: 'w-32',
          inputType: 'hindi-text',
          supportsMergeWithAbove: true,
          placeholder: 'नत्थी / संलग्न',
        },
      ],
    },
    buildInitialValues: (caseData: CaseWithParties) => ({
      case_number: caseData.case_number || '',
      court_name: caseData.court_name || '',
      plaintiff_details: formatPartyDetailed(caseData.parties, ['plaintiff', 'applicant']),
      defendant_details: formatPartyDetailed(caseData.parties, ['defendant', 'respondent']),
      claim_amount: '',
      filing_party_and_purpose: 'वादी अपना वाद',
      place: '',
      filing_date: caseData.filing_date || todayIndianDate(),
    }),
    buildInitialRows: (): DynamicRowData[] => [
      {
        id: makeRowId(),
        values: {
          serial_no: '1',
          doc_description: '',
          doc_date: '',
          original_or_copy: 'मूल प्रति (असल)',
          remarks: 'संलग्न',
        },
        merges: {},
      },
      {
        id: makeRowId(),
        values: {
          serial_no: '2',
          doc_description: '',
          doc_date: '',
          original_or_copy: 'छायाप्रति (नकल)',
          remarks: 'संलग्न',
        },
        merges: {},
      },
    ],
  },
};

export const TEMPLATE_LIST: TemplateDefinition[] = [
  TEMPLATE_REGISTRY.nakal_arji,
  TEMPLATE_REGISTRY.fehrist_form,
];
