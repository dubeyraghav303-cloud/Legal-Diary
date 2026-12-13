import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  VerticalMergeType,
  WidthType,
  convertMillimetersToTwip,
} from 'docx';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_DIR = path.resolve(__dirname, '../src-tauri/resources/templates');

const FONT_NAME = 'Mangal';

const WORD_2007_STYLES = {
  default: {
    document: {
      run: {
        font: {
          name: FONT_NAME,
          ascii: FONT_NAME,
          hAnsi: FONT_NAME,
          cs: FONT_NAME,
          eastAsia: FONT_NAME,
        },
        size: 20,
      },
    },
  },
};

const THIN_BORDER = {
  style: BorderStyle.SINGLE,
  size: 6,
  color: '000000',
};

const NO_BORDER = {
  style: BorderStyle.NONE,
  size: 0,
  color: 'FFFFFF',
};

const ALL_BORDERS = {
  top: THIN_BORDER,
  bottom: THIN_BORDER,
  left: THIN_BORDER,
  right: THIN_BORDER,
};

const NO_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
};

function run(text, opts = {}) {
  return new TextRun({
    text,
    font: {
      name: FONT_NAME,
      ascii: FONT_NAME,
      hAnsi: FONT_NAME,
      cs: FONT_NAME,
      eastAsia: FONT_NAME,
    },
    size: opts.size ?? 20, // 10pt default (half-points)
    bold: opts.bold ?? false,
    italics: opts.italics ?? false,
    underline: opts.underline ? {} : undefined,
  });
}

function para(children, opts = {}) {
  const runs = typeof children === 'string' ? [run(children, opts)] : children;
  return new Paragraph({
    alignment: opts.alignment ?? AlignmentType.LEFT,
    spacing: {
      before: opts.spaceBefore ?? 30,
      after: opts.spaceAfter ?? 30,
      line: opts.line ?? 240,
    },
    children: runs,
  });
}

function cell(content, opts = {}) {
  const paragraphs = Array.isArray(content)
    ? content
    : [para(content, { size: opts.size ?? 19, bold: opts.bold ?? false, alignment: opts.alignment })];

  return new TableCell({
    children: paragraphs,
    columnSpan: opts.columnSpan,
    verticalMerge: opts.verticalMerge,
    verticalAlign: opts.verticalAlign ?? VerticalAlign.CENTER,
    width: opts.widthPct
      ? { size: opts.widthPct, type: WidthType.PERCENTAGE }
      : undefined,
    borders: opts.borders ?? ALL_BORDERS,
    margins: {
      top: opts.padY ?? 55,
      bottom: opts.padY ?? 55,
      left: opts.padX ?? 90,
      right: opts.padX ?? 90,
    },
  });
}

/**
 * Form 1: Nakal Arji (प्रमाणित प्रतिलिपि प्राप्त करने हेतु आवेदन-पत्र)
 * Exact 4-column underlying grid matching the physical court form.
 */
function buildNakalArjiDocument() {
  // Underlying 4-column grid percentages: 26% | 32% | 24% | 18%
  const rows = [
    // Row 1: न्यायाधीश का नाम
    new TableRow({
      children: [
        cell('न्यायाधीश का नाम', { widthPct: 26 }),
        cell('{judge_name}', { columnSpan: 3, widthPct: 74 }),
      ],
    }),
    // Row 2: न्यायालय का पद नाम
    new TableRow({
      children: [
        cell('न्यायालय का पद नाम', { widthPct: 26 }),
        cell('{court_name}', { columnSpan: 3, widthPct: 74 }),
      ],
    }),
    // Row 3: प्रकरण सिविल/क्रिमिनल | प्रकरण का प्रकार
    new TableRow({
      children: [
        cell([para([run('प्रकरण सिविल/क्रिमिनल : ', { size: 19 }), run('{case_category}', { size: 19, bold: true })])], {
          widthPct: 26,
        }),
        cell([para([run('प्रकरण का प्रकार : ', { size: 19 }), run('{case_type}', { size: 19 })])], {
          columnSpan: 3,
          widthPct: 74,
        }),
      ],
    }),
    // Row 4: प्रकरण दिनांक एवं वर्ष | value | अंतिम आदेश/निर्णय दिनांक
    new TableRow({
      children: [
        cell('प्रकरण दिनांक एवं वर्ष', { widthPct: 26 }),
        cell('{case_date_year}', { widthPct: 32 }),
        cell([para([run('अंतिम आदेश/निर्णय दिनांक : ', { size: 19 }), run('{final_order_date}', { size: 19 })])], {
          columnSpan: 2,
          widthPct: 42,
        }),
      ],
    }),
    // Row 5: अग्रिम पेशी दिनांक (लंबित प्रकरण) | value | वर्ष
    new TableRow({
      children: [
        cell(
          [
            para('अग्रिम पेशी दिनांक', { size: 19, alignment: AlignmentType.CENTER, spaceAfter: 0 }),
            para('(लंबित प्रकरण)', { size: 18, alignment: AlignmentType.CENTER, spaceBefore: 0 }),
          ],
          { widthPct: 26 }
        ),
        cell('{next_hearing_date}', { columnSpan: 2, widthPct: 56 }),
        cell([para([run('वर्ष : ', { size: 19 }), run('{case_year}', { size: 19 })])], { widthPct: 18 }),
      ],
    }),
    // Row 6: Centralized Filing No. & Year
    new TableRow({
      children: [
        cell(
          [
            para('Centralized', { size: 19, spaceAfter: 0 }),
            para('Filing No. & Year', { size: 19, spaceBefore: 0 }),
          ],
          { widthPct: 26 }
        ),
        cell('{centralized_filing_no}', { columnSpan: 3, widthPct: 74 }),
      ],
    }),
    // Row 7: अर्जेन्ट / साधारण | प्रयोजन
    new TableRow({
      children: [
        cell([para([run('अर्जेन्ट / साधारण : ', { size: 19 }), run('{urgency_type}', { size: 19, bold: true })])], {
          widthPct: 26,
        }),
        cell([para([run('प्रयोजन : ', { size: 19 }), run('{purpose}', { size: 19 })])], {
          columnSpan: 3,
          widthPct: 74,
        }),
      ],
    }),
    // Rows 8-10: पक्षकारों का नाम (static vertical merge across 3 rows)
    new TableRow({
      children: [
        cell('पक्षकारों का नाम', {
          widthPct: 26,
          verticalMerge: VerticalMergeType.RESTART,
          verticalAlign: VerticalAlign.TOP,
        }),
        cell('{plaintiff_names}', { columnSpan: 3, widthPct: 74 }),
      ],
    }),
    new TableRow({
      children: [
        cell('', { widthPct: 26, verticalMerge: VerticalMergeType.CONTINUE }),
        cell('विरुद्ध', { columnSpan: 3, widthPct: 74, alignment: AlignmentType.CENTER }),
      ],
    }),
    new TableRow({
      children: [
        cell('', { widthPct: 26, verticalMerge: VerticalMergeType.CONTINUE }),
        cell('{defendant_names}', { columnSpan: 3, widthPct: 74 }),
      ],
    }),
    // Row 11: वांछित प्रलेखों का विवरण जिसकी प्रमाणित प्रति चाही गई है (तिथि सहित)
    new TableRow({
      children: [
        cell(
          [
            para('वांछित प्रलेखों का विवरण जिसकी प्रमाणित प्रति चाही गई है (तिथि सहित)', {
              size: 19,
            }),
          ],
          { widthPct: 26, verticalAlign: VerticalAlign.TOP }
        ),
        cell(
          [
            para('{#documents}', { size: 18, spaceBefore: 0, spaceAfter: 0 }),
            para([
              run('{serial_no}. ', { size: 19, bold: true }),
              run('{doc_description}', { size: 19 }),
              run('{doc_date_display}', { size: 19 }),
            ], { spaceBefore: 20, spaceAfter: 20 }),
            para('{/documents}', { size: 18, spaceBefore: 0, spaceAfter: 0 }),
          ],
          { columnSpan: 3, widthPct: 74, verticalAlign: VerticalAlign.TOP }
        ),
      ],
    }),
    // Row 12: वांछित प्रलेखों के कुल पृष्ठों की संख्या | प्रस्तावित शुल्क
    new TableRow({
      children: [
        cell('वांछित प्रलेखों के कुल पृष्ठों की संख्या', { widthPct: 26 }),
        cell(
          [
            para([
              run('{total_pages}   ', { size: 19, bold: true }),
              run('प्रस्तावित शुल्क (पृष्ठ संख्या सामान्य 2 रु. एवं अर्जेंट 4 रु.) : ', { size: 18 }),
              run('{proposed_fee}', { size: 19, bold: true }),
            ]),
          ],
          { columnSpan: 3, widthPct: 74 }
        ),
      ],
    }),
    // Row 13: क्या आवेदक संबंधित प्रकरण में पक्षकार या पक्षकार का अधिकृत प्रतिनिधि है, हां या नहीं
    new TableRow({
      children: [
        cell('क्या आवेदक संबंधित प्रकरण में पक्षकार या पक्षकार का अधिकृत प्रतिनिधि है, हां या नहीं', {
          columnSpan: 3,
          widthPct: 82,
        }),
        cell('{is_party_or_rep}', { widthPct: 18, alignment: AlignmentType.CENTER }),
      ],
    }),
    // Row 14: यदि हां तो पक्षकार का नाम
    new TableRow({
      children: [
        cell([para([run('यदि हां तो पक्षकार का नाम : ', { size: 19 }), run('{party_name_if_yes}', { size: 19 })])], {
          columnSpan: 4,
          widthPct: 100,
        }),
      ],
    }),
    // Row 15: यदि पक्षकार नहीं है तो क्या संबंधित पीठासीन अधिकारी अनुमति प्राप्त कर ली है, हां या नहीं
    new TableRow({
      children: [
        cell(
          [
            para([
              run('यदि पक्षकार नहीं है तो क्या संबंधित पीठासीन अधिकारी अनुमति प्राप्त कर ली है, हां या नहीं : ', {
                size: 19,
              }),
              run('{presiding_officer_permission}', { size: 19 }),
            ]),
          ],
          { columnSpan: 4, widthPct: 100 }
        ),
      ],
    }),
    // Row 16: आवेदक का नाम एवं पूर्ण पता
    new TableRow({
      children: [
        cell(
          [para([run('आवेदक का नाम एवं पूर्ण पता : ', { size: 19 }), run('{applicant_name_address}', { size: 19 })])],
          { columnSpan: 4, widthPct: 100 }
        ),
      ],
    }),
    // Row 17: मोबाईल नं./ फोन नं. | ईमेल एवं फेक्स
    new TableRow({
      children: [
        cell(
          [
            para([
              run('मोबाईल नं./ फोन नं. : ', { size: 19 }),
              run('{mobile_number}', { size: 19 }),
              run('          ईमेल एवं फेक्स : ', { size: 19 }),
              run('{email_fax}', { size: 19 }),
            ]),
          ],
          { columnSpan: 4, widthPct: 100 }
        ),
      ],
    }),
    // Row 18: यदि आवेदन वादी/ प्रतिवादी का अधिवक्ता है तो अपना रजिस्ट्रेशन नंबर लिखें
    new TableRow({
      children: [
        cell(
          [
            para([
              run('यदि आवेदन वादी/ प्रतिवादी का अधिवक्ता है तो अपना रजिस्ट्रेशन नंबर लिखें :- ', { size: 19 }),
              run('{advocate_registration_no}', { size: 19, bold: true }),
            ]),
          ],
          { columnSpan: 4, widthPct: 100 }
        ),
      ],
    }),
  ];

  const mainTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows,
  });

  const signatureTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          cell(
            [
              para([run('स्थान : ', { size: 19 }), run('{place}', { size: 19 })], { spaceAfter: 60 }),
              para([run('दिनांक : ', { size: 19 }), run('{application_date}', { size: 19 })]),
            ],
            { widthPct: 33, borders: NO_BORDERS, padX: 20, padY: 40 }
          ),
          cell(
            [
              para('अधिवक्ता वास्ते वादी / आवेदक', { size: 19, alignment: AlignmentType.CENTER, spaceAfter: 40 }),
              para('अधिवक्ता वास्ते प्रतिवादी / अनावेदक', { size: 19, alignment: AlignmentType.CENTER }),
              para('{advocate_for_role}', { size: 18, alignment: AlignmentType.CENTER, bold: true }),
            ],
            { widthPct: 39, borders: NO_BORDERS, padX: 20, padY: 40 }
          ),
          cell([para('(आवेदक के हस्ताक्षर)', { size: 19, alignment: AlignmentType.RIGHT })], {
            widthPct: 28,
            borders: NO_BORDERS,
            verticalAlign: VerticalAlign.BOTTOM,
            padX: 20,
            padY: 40,
          }),
        ],
      }),
    ],
  });

  return new Document({
    styles: WORD_2007_STYLES,
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
            },
            margin: {
              top: convertMillimetersToTwip(12),
              bottom: convertMillimetersToTwip(12),
              left: convertMillimetersToTwip(14),
              right: convertMillimetersToTwip(14),
            },
          },
        },
        children: [
          para('प्रमाणित प्रतिलिपि प्राप्त करने हेतु आवेदन-पत्र', {
            size: 28,
            bold: true,
            alignment: AlignmentType.CENTER,
            spaceBefore: 0,
            spaceAfter: 100,
          }),
          para('मुख्य प्रतिलिपिकार', { size: 20, spaceAfter: 20 }),
          para(
            [
              run('प्रतिलिपि विभाग, ', { size: 20 }),
              run('{copying_department}', { size: 20 }),
              run('   तहसील/जिला ', { size: 20 }),
              run('{tehsil_district}', { size: 20 }),
            ],
            { spaceAfter: 80 }
          ),
          para('निम्नलिखित विवरण के प्रलेखों की प्रमाणित प्रति प्रदान करने का कष्ट करें -', {
            size: 20,
            spaceAfter: 80,
          }),
          mainTable,
          para(
            'उपरोक्त समस्त विवरण मेरी जानकारी में सत्य एवं पूर्ण है। उक्त जानकारी असत्य अथवा अपूर्ण पाये जाने की दशा में प्रतिलिपि उपलब्ध कराए जाने में विलंब का दायित्व मुझ पर रहेगा।',
            { size: 19, spaceBefore: 100, spaceAfter: 80 }
          ),
          signatureTable,
          para(
            'अभिलेख देख। प्रस्तावित सत्यप्रतिलिपि कुल पृष्ठ ................................. की अनुमति दी जाती है।',
            { size: 19, spaceBefore: 100, spaceAfter: 30 }
          ),
          para('Centralized Filing No. एवं Year आवश्यक रूप से भरें।', {
            size: 19,
            bold: true,
            spaceAfter: 0,
          }),
        ],
      },
    ],
  });
}

/**
 * Form 2: Fehrist Form (फेहरिस्त फार्म)
 * Exact 5-column table with header numbers row (1-5) and docxtemplater row loop {#rows}...{/rows}
 * supporting dynamic vertical merges via [[MERGE_DOWN]].
 */
function buildFehristFormDocument() {
  const partyTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          cell('{plaintiff_details}', { widthPct: 80, borders: NO_BORDERS, padX: 40, padY: 40, size: 21 }),
          cell('वादी', {
            widthPct: 20,
            borders: NO_BORDERS,
            alignment: AlignmentType.RIGHT,
            verticalAlign: VerticalAlign.BOTTOM,
            size: 21,
            bold: true,
          }),
        ],
      }),
      new TableRow({
        children: [
          cell('विरुद्ध', {
            columnSpan: 2,
            widthPct: 100,
            borders: NO_BORDERS,
            alignment: AlignmentType.CENTER,
            size: 21,
            bold: true,
            padY: 50,
          }),
        ],
      }),
      new TableRow({
        children: [
          cell('{defendant_details}', { widthPct: 80, borders: NO_BORDERS, padX: 40, padY: 40, size: 21 }),
          cell('प्रतिवादी', {
            widthPct: 20,
            borders: NO_BORDERS,
            alignment: AlignmentType.RIGHT,
            verticalAlign: VerticalAlign.BOTTOM,
            size: 21,
            bold: true,
          }),
        ],
      }),
    ],
  });

  const dataCellBorders = {
    top: THIN_BORDER,
    bottom: THIN_BORDER,
    left: THIN_BORDER,
    right: THIN_BORDER,
  };

  const docsTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      // Header Row 1: Column titles
      new TableRow({
        tableHeader: true,
        children: [
          cell('अ.क्र.', { widthPct: 10, alignment: AlignmentType.CENTER, bold: true, size: 20 }),
          cell('दस्तावेज का वर्णन', { widthPct: 52, alignment: AlignmentType.CENTER, bold: true, size: 20 }),
          cell('मिति या तारीख', { widthPct: 13, alignment: AlignmentType.CENTER, bold: true, size: 20 }),
          cell('असल या नकल', { widthPct: 14, alignment: AlignmentType.CENTER, bold: true, size: 20 }),
          cell('नहीं', { widthPct: 11, alignment: AlignmentType.CENTER, bold: true, size: 20 }),
        ],
      }),
      // Header Row 2: Column numbers 1..5
      new TableRow({
        tableHeader: true,
        children: [
          cell('1', { widthPct: 10, alignment: AlignmentType.CENTER, bold: true, size: 19, padY: 30 }),
          cell('2', { widthPct: 52, alignment: AlignmentType.CENTER, bold: true, size: 19, padY: 30 }),
          cell('3', { widthPct: 13, alignment: AlignmentType.CENTER, bold: true, size: 19, padY: 30 }),
          cell('4', { widthPct: 14, alignment: AlignmentType.CENTER, bold: true, size: 19, padY: 30 }),
          cell('5', { widthPct: 11, alignment: AlignmentType.CENTER, bold: true, size: 19, padY: 30 }),
        ],
      }),
      // Dynamic Row Loop: {#rows} ... {/rows}
      new TableRow({
        children: [
          cell('{#rows}{serial_no}', {
            widthPct: 10,
            alignment: AlignmentType.CENTER,
            size: 20,
            borders: dataCellBorders,
            padY: 80,
          }),
          cell('{doc_description}', {
            widthPct: 52,
            alignment: AlignmentType.LEFT,
            size: 20,
            borders: dataCellBorders,
            padY: 80,
          }),
          cell('{doc_date}', {
            widthPct: 13,
            alignment: AlignmentType.CENTER,
            size: 20,
            borders: dataCellBorders,
            padY: 80,
          }),
          cell('{original_or_copy}', {
            widthPct: 14,
            alignment: AlignmentType.CENTER,
            size: 20,
            borders: dataCellBorders,
            padY: 80,
          }),
          cell('{remarks}{/rows}', {
            widthPct: 11,
            alignment: AlignmentType.CENTER,
            size: 20,
            borders: dataCellBorders,
            padY: 80,
          }),
        ],
      }),
    ],
  });

  const footerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          cell(
            [
              para([run('स्थान - ', { size: 21 }), run('{place}', { size: 21 })], { spaceAfter: 60 }),
              para([run('दिनांक - ', { size: 21 }), run('{filing_date}', { size: 21 })]),
            ],
            { widthPct: 60, borders: NO_BORDERS, padX: 20, padY: 60 }
          ),
          cell([para('हस्ताक्षर', { size: 22, bold: true, alignment: AlignmentType.RIGHT })], {
            widthPct: 40,
            borders: NO_BORDERS,
            verticalAlign: VerticalAlign.BOTTOM,
            padX: 20,
            padY: 60,
          }),
        ],
      }),
    ],
  });

  return new Document({
    styles: WORD_2007_STYLES,
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
            },
            margin: {
              top: convertMillimetersToTwip(14),
              bottom: convertMillimetersToTwip(14),
              left: convertMillimetersToTwip(16),
              right: convertMillimetersToTwip(16),
            },
          },
        },
        children: [
          para('॥ श्री ॥', { size: 20, alignment: AlignmentType.CENTER, spaceBefore: 0, spaceAfter: 40 }),
          para('फेहरिस्त फार्म', {
            size: 36,
            bold: true,
            alignment: AlignmentType.CENTER,
            spaceBefore: 0,
            spaceAfter: 100,
          }),
          para([run('मुकदमा नं. ', { size: 21, bold: true }), run('{case_number}', { size: 21 })], {
            alignment: AlignmentType.RIGHT,
            spaceAfter: 100,
          }),
          para(
            [
              run('न्यायालय श्रीमान ', { size: 21 }),
              run('{court_name}', { size: 21, bold: true }),
              run(' इन्हों के न्यायालय में', { size: 21 }),
            ],
            { spaceAfter: 100 }
          ),
          partyTable,
          para([run('दावा रुपये ', { size: 21, bold: true }), run('{claim_amount}', { size: 21 })], {
            alignment: AlignmentType.CENTER,
            spaceBefore: 100,
            spaceAfter: 100,
          }),
          para(
            [
              run('इसमें मैं ', { size: 21 }),
              run('{filing_party_and_purpose}', { size: 21 }),
              run(' पुराने के लिए नीचे मुजब कागजात पेश करता हूँ।', { size: 21 }),
            ],
            { spaceAfter: 120 }
          ),
          docsTable,
          para('', { spaceBefore: 160, spaceAfter: 40 }),
          footerTable,
        ],
      },
    ],
  });
}

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const templates = [
    { fileName: 'nakal_arji.docx', doc: buildNakalArjiDocument() },
    { fileName: 'fehrist_form.docx', doc: buildFehristFormDocument() },
  ];

  for (const { fileName, doc } of templates) {
    const buffer = await Packer.toBuffer(doc);
    const outPath = path.join(OUTPUT_DIR, fileName);
    fs.writeFileSync(outPath, buffer);
    console.log(`Generated template: ${outPath} (${buffer.length} bytes)`);
  }
}

main().catch((err) => {
  console.error('Failed to generate templates:', err);
  process.exit(1);
});
