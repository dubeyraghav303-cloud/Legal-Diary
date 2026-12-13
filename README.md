# Legal Diary — हिंदी विधिक दस्तावेज़ ऑटोमेशन

A 100% local, zero-cost Windows desktop application built with **Tauri v2 + React + TypeScript + SQLite + `.docx`** for Indian advocates who do not know Hindi typing.

## One-Click Windows Download (`.exe`)
Download the latest Windows installer directly from the **[GitHub Releases](../../releases/latest)** page (`Legal.Diary_1.0.0_x64-setup.exe`).

## Included A4 Court Templates
1. **Nakal Arji** (`प्रमाणित प्रतिलिपि प्राप्त करने हेतु आवेदन-पत्र`) — `src-tauri/resources/templates/nakal_arji.docx`
2. **Fehrist Form** (`फेहरिस्त फार्म`) — `src-tauri/resources/templates/fehrist_form.docx`

See [docs/FORM_ANALYSIS.md](docs/FORM_ANALYSIS.md) for the complete extracted Hindi schema, field mapping, and table merge specification.

## Key Features
- **Local-First SQLite Database:** Case profiles, multiple plaintiffs/defendants/witnesses, generated document history, and a seeded 55+ term Indian court Hindi/Urdu legal dictionary.
- **Guided Hindi Input (No Hindi Keyboard Required):**
  1. Instant offline legal dictionary autocomplete from SQLite.
  2. Automatic English-to-Hindi phonetic transliteration on `Space` (Google Input Tools, 800ms timeout).
  3. Inline Hindi voice dictation (`hi-IN` Web Speech API).
  4. Built-in 4-step Windows Offline Hindi Phonetic (`Win + Space`) setup guide.
- **Zero-Cost `.docx` Engine + Dynamic Vertical Cell Merging:** Uses `pizzip` + `docxtemplater` core + custom `word/document.xml` `<w:vMerge>` post-processor so lawyers can merge consecutive table rows (e.g., in Fehrist Form) without any paid plugins.
- **Direct MS Word Launch:** Saves generated `.docx` files to `Documents/LegalCases/<Case_or_Client>/` and immediately opens them in MS Word ready for `Ctrl + P`.
- **1-Click Excel Case Register Export & Database Backup:** Export all cases to `.xlsx` or copy `cases.db` to a backup folder / USB drive.

## Local Development
```bash
npm install
npm run generate:templates
npm run tauri dev
```
