# Court Form Analysis & Extracted Schemas

This document records the exact Hindi text, layout structure, variable classification, and table/merge mapping extracted from the **2 uploaded court form images**:

1. **Nakal Arji** — `प्रमाणित प्रतिलिपि प्राप्त करने हेतु आवेदन-पत्र` (Application for Certified Copy)
2. **Fehrist Form** — `फेहरिस्त फार्म` (List of Documents Filed in Court)

---

## Form 1: Nakal Arji (`nakal_arji`)

- **Hindi Title:** `प्रमाणित प्रतिलिपि प्राप्त करने हेतु आवेदन-पत्र`
- **English Title:** Application for Certified Copy (Nakal Arji)
- **Template File:** `src-tauri/resources/templates/nakal_arji.docx`
- **Paper Size:** A4 (`210mm × 297mm`), Portrait

### Static Header & Boilerplate
- Title (centered, bold): `प्रमाणित प्रतिलिपि प्राप्त करने हेतु आवेदन-पत्र`
- Addressee:
  - `मुख्य प्रतिलिपिकार`
  - `प्रतिलिपि विभाग, {copying_department} तहसील/जिला {tehsil_district}`
- Lead-in line: `निम्नलिखित विवरण के प्रलेखों की प्रमाणित प्रति प्रदान करने का कष्ट करें -`

### Table Structure & Cell Merges
Full bordered grid table (4-column underlying grid: ~25% | ~33% | ~24% | ~18%):

| Row | Static Label (Devanagari) | Variable Placeholder(s) | Merge Type |
| --- | --- | --- | --- |
| 1 | `न्यायाधीश का नाम` | `{judge_name}` | Static horizontal merge (Cols 2–4) |
| 2 | `न्यायालय का पद नाम` | `{court_name}` | Static horizontal merge (Cols 2–4) |
| 3 | `प्रकरण सिविल/क्रिमिनल` / `प्रकरण का प्रकार` | `{case_category}`, `{case_type}` | Static horizontal merge (Cols 2–4) |
| 4 | `प्रकरण दिनांक एवं वर्ष` / `अंतिम आदेश/निर्णय दिनांक` | `{case_date_year}`, `{final_order_date}` | Col 3–4 merged for right field |
| 5 | `अग्रिम पेशी दिनांक (लंबित प्रकरण)` / `वर्ष` | `{next_hearing_date}`, `{case_year}` | Col 2–3 merged for date value |
| 6 | `Centralized Filing No. & Year` | `{centralized_filing_no}` | Static horizontal merge (Cols 2–4) |
| 7 | `अर्जेन्ट / साधारण` / `प्रयोजन` | `{urgency_type}`, `{purpose}` | Static horizontal merge (Cols 2–4) |
| 8–10 | `पक्षकारों का नाम` (Col 1) / `विरुद्ध` (Row 9) | `{plaintiff_names}`, `{defendant_names}` | **Static vertical merge** on Col 1 across Rows 8–10; horizontal merge Cols 2–4 on each row |
| 11 | `वांछित प्रलेखों का विवरण जिसकी प्रमाणित प्रति चाही गई है (तिथि सहित)` | Repeatable list `{#documents}` (`serial_no`, `doc_description`, `doc_date`) | Static horizontal merge (Cols 2–4); repeatable numbered rows inside |
| 12 | `वांछित प्रलेखों के कुल पृष्ठों की संख्या` / `प्रस्तावित शुल्क (पृष्ठ संख्या सामान्य 2 रु. एवं अर्जेंट 4 रु.)` | `{total_pages}`, `{proposed_fee}` | Static horizontal merge (Cols 2–4) |
| 13 | `क्या आवेदक संबंधित प्रकरण में पक्षकार या पक्षकार का अधिकृत प्रतिनिधि है, हां या नहीं` | `{is_party_or_rep}` | Static horizontal merge (Cols 1–3) for question, Col 4 for answer |
| 14 | `यदि हां तो पक्षकार का नाम` | `{party_name_if_yes}` | Full-row horizontal merge (Cols 1–4) |
| 15 | `यदि पक्षकार नहीं है तो क्या संबंधित पीठासीन अधिकारी अनुमति प्राप्त कर ली है, हां या नहीं` | `{presiding_officer_permission}` | Full-row horizontal merge (Cols 1–4) |
| 16 | `आवेदक का नाम एवं पूर्ण पता :` | `{applicant_name_address}` | Full-row horizontal merge (Cols 1–4) |
| 17 | `मोबाईल नं./ फोन नं. :` / `ईमेल एवं फेक्स :` | `{mobile_number}`, `{email_fax}` | Full-row horizontal merge (Cols 1–4) |
| 18 | `यदि आवेदन वादी/ प्रतिवादी का अधिवक्ता है तो अपना रजिस्ट्रेशन नंबर लिखें :-` | `{advocate_registration_no}` | Full-row horizontal merge (Cols 1–4) |

### Static Footer & Signature Block
- Declaration: `उपरोक्त समस्त विवरण मेरी जानकारी में सत्य एवं पूर्ण है। उक्त जानकारी असत्य अथवा अपूर्ण पाये जाने की दशा में प्रतिलिपि उपलब्ध कराए जाने में विलंब का दायित्व मुझ पर रहेगा।`
- Left column: `स्थान : {place}` / `दिनांक : {application_date}`
- Center column: `अधिवक्ता वास्ते वादी / आवेदन` / `अधिवक्ता वास्ते वादी / अनावेदक` (plus selected `{advocate_for_role}`)
- Right column: `(आवेदक के हस्ताक्षर)`
- Office Note:
  - `अभिलेख देख। प्रस्तावित सत्यप्रतिलिपि कुल पृष्ठ ....................... की अनुमति दी जाती है।`
  - `Centralized Filing No. एवं Year आवश्यक रूप से भरें।`

> **OCR Audit Notes (Nakal Arji):**
> - The scanned physical print contains two minor print typos: `"Centralized Filling no & Year"` (corrected to `"Centralized Filing No. & Year"`) and `"Centralized living no एवं Year"` in the footer (corrected to `"Centralized Filing No. एवं Year"`).

### Variable Classification (Nakal Arji)
- **Case-Level (Shared / Auto-filled):** `court_name`, `case_type`, `plaintiff_names`, `defendant_names`, `advocate_registration_no` (from `advocate_enrollment_no`), `applicant_name_address` (defaults from advocate or primary party).
- **Form-Specific:** `copying_department`, `tehsil_district`, `judge_name`, `case_category` (`सिविल` / `क्रिमिनल`), `case_date_year`, `final_order_date`, `next_hearing_date`, `case_year`, `centralized_filing_no`, `urgency_type` (`अर्जेन्ट` / `साधारण`), `purpose`, `documents[]` (repeatable list with `serial_no`, `doc_description`, `doc_date`), `total_pages`, `proposed_fee`, `is_party_or_rep`, `party_name_if_yes`, `presiding_officer_permission`, `mobile_number`, `email_fax`, `place`, `application_date`.

---

## Form 2: Fehrist Form (`fehrist_form`)

- **Hindi Title:** `फेहरिस्त फार्म`
- **English Title:** List of Documents (Fehrist Form)
- **Template File:** `src-tauri/resources/templates/fehrist_form.docx`
- **Paper Size:** A4 (`210mm × 297mm`), Portrait

### Static Header & Boilerplate
- Top Invocation (centered): `॥ श्री ॥`
- Title (centered, large bold): `फेहरिस्त फार्म`
- Case Number (right-aligned): `मुकदमा नं. {case_number}`
- Court Line: `न्यायालय श्रीमान {court_name} इन्हों के न्यायालय में`
- Plaintiff Block: `{plaintiff_details}` (left) — `वादी` (right)
- Separator (centered): `विरुद्ध`
- Defendant Block: `{defendant_details}` (left) — `प्रतिवादी` (right)
- Claim Valuation (centered): `दावा रुपये {claim_amount}`
- Filing Statement: `इसमें मैं {filing_party_and_purpose} पुराने के लिए नीचे मुजब कागजात पेश करता हूँ।`

### Table Structure & Cell Merges
5-column table with full header horizontal rules, vertical column dividers, and bottom closing border:

| Col | Width | Header Row 1 | Header Row 2 | Placeholder | Dynamic Vertical Merge? |
| --- | --- | --- | --- | --- | --- |
| 1 | 10% | `अ.क्र.` | `1` | `{serial_no}` | No |
| 2 | 52% | `दस्तावेज का वर्णन` | `2` | `{doc_description}` | Yes (optional) |
| 3 | 13% | `मिति या तारीख` | `3` | `{doc_date}` | **Yes** (`mergeWithAbove` supported) |
| 4 | 14% | `असल या नकल` | `4` | `{original_or_copy}` | **Yes** (`mergeWithAbove` supported) |
| 5 | 11% | `नहीं` | `5` | `{remarks}` | **Yes** (`mergeWithAbove` supported) |

- **Dynamic Merged Cells:** When multiple consecutive documents share the same date (`मिति या तारीख`), copy status (`असल या नकल`), or remark (`नहीं`), the lawyer can toggle **"Merge with row above"** on those cells. The `docxEngine.ts` XML post-processor injects `<w:vMerge w:val="restart"/>` / `<w:vMerge/>` cleanly in `word/document.xml`.

### Static Footer & Signature Block
- Left-aligned:
  - `स्थान - {place}`
  - `दिनांक - {filing_date}`
- Right-aligned:
  - `हस्ताक्षर`

> **OCR Audit Notes (Fehrist Form):**
> - The scanned physical form prints `"कामजात"` (a regional press typo for `"कागजात"` — corrected to `"कागजात"`).
> - Column 5 header is printed literally as `"नहीं"` on the physical form (commonly used for `नत्थी` / remarks); preserved as `"नहीं"` in the `.docx` template to match the court form verbatim.

### Variable Classification (Fehrist Form)
- **Case-Level (Shared / Auto-filled):** `case_number`, `court_name`, `plaintiff_details`, `defendant_details`, `filing_date`.
- **Form-Specific:** `claim_amount`, `filing_party_and_purpose`, `place`, `rows[]` (`serial_no`, `doc_description`, `doc_date`, `original_or_copy`, `remarks` with per-column `mergeWithAbove` flags).
