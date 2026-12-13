import React, { useEffect, useState } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown, Save, Users, Briefcase } from 'lucide-react';
import type { CaseParty, CaseRecord, CaseWithParties, PartyRole } from '../types/legal';
import { HindiInput } from './HindiInput';

interface CaseProfileTabProps {
  selectedCase: CaseWithParties | null;
  onSaveCase: (
    caseData: Omit<CaseRecord, 'id' | 'created_at' | 'updated_at'>,
    parties: Omit<CaseParty, 'id' | 'case_id'>[],
    existingCaseId?: number
  ) => Promise<void>;
  onDeleteCase?: (caseId: number) => Promise<void>;
  saving: boolean;
}

const ROLE_OPTIONS: { value: PartyRole; label: string }[] = [
  { value: 'plaintiff', label: 'वादी (Plaintiff)' },
  { value: 'defendant', label: 'प्रतिवादी (Defendant)' },
  { value: 'applicant', label: 'आवेदक (Applicant)' },
  { value: 'respondent', label: 'अनावेदक (Respondent)' },
  { value: 'witness', label: 'साक्षी (Witness)' },
];

function createEmptyCaseForm(): Omit<CaseRecord, 'id' | 'created_at' | 'updated_at'> {
  return {
    case_number: '',
    court_name: '',
    case_type: '',
    police_station: '',
    act_sections: '',
    advocate_name: '',
    advocate_enrollment_no: '',
    filing_date: '',
  };
}

function createEmptyParty(role: PartyRole, sortOrder: number): Omit<CaseParty, 'id' | 'case_id'> {
  return {
    role,
    full_name: '',
    father_or_husband_name: '',
    age: null,
    occupation: '',
    address: '',
    sort_order: sortOrder,
  };
}

export const CaseProfileTab: React.FC<CaseProfileTabProps> = ({
  selectedCase,
  onSaveCase,
  onDeleteCase,
  saving,
}) => {
  const [form, setForm] = useState(createEmptyCaseForm());
  const [parties, setParties] = useState<Omit<CaseParty, 'id' | 'case_id'>[]>([
    createEmptyParty('plaintiff', 0),
    createEmptyParty('defendant', 1),
  ]);

  useEffect(() => {
    if (selectedCase) {
      setForm({
        case_number: selectedCase.case_number || '',
        court_name: selectedCase.court_name || '',
        case_type: selectedCase.case_type || '',
        police_station: selectedCase.police_station || '',
        act_sections: selectedCase.act_sections || '',
        advocate_name: selectedCase.advocate_name || '',
        advocate_enrollment_no: selectedCase.advocate_enrollment_no || '',
        filing_date: selectedCase.filing_date || '',
      });
      setParties(
        selectedCase.parties.length > 0
          ? selectedCase.parties.map((p, idx) => ({
              role: p.role,
              full_name: p.full_name,
              father_or_husband_name: p.father_or_husband_name || '',
              age: p.age ?? null,
              occupation: p.occupation || '',
              address: p.address || '',
              sort_order: idx,
            }))
          : [createEmptyParty('plaintiff', 0), createEmptyParty('defendant', 1)]
      );
    } else {
      setForm(createEmptyCaseForm());
      setParties([createEmptyParty('plaintiff', 0), createEmptyParty('defendant', 1)]);
    }
  }, [selectedCase]);

  const updateField = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateParty = (
    index: number,
    patch: Partial<Omit<CaseParty, 'id' | 'case_id'>>
  ) => {
    setParties((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  };

  const addParty = (role: PartyRole = 'plaintiff') => {
    setParties((prev) => [...prev, createEmptyParty(role, prev.length)]);
  };

  const removeParty = (index: number) => {
    setParties((prev) =>
      prev.filter((_, i) => i !== index).map((p, idx) => ({ ...p, sort_order: idx }))
    );
  };

  const moveParty = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= parties.length) return;
    setParties((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy.map((p, idx) => ({ ...p, sort_order: idx }));
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.court_name.trim()) return;
    await onSaveCase(form, parties, selectedCase?.id);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-8">
      {/* Core Case Details Card */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-amber-700" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {selectedCase ? 'Case Details (प्रकरण विवरण)' : 'Create New Case (नया प्रकरण दर्ज करें)'}
              </h2>
              <p className="text-xs text-slate-500">
                Type in English &amp; press Space for automatic Hindi transliteration, or pick from legal dictionary suggestions.
              </p>
            </div>
          </div>
          {selectedCase && onDeleteCase && (
            <button
              type="button"
              onClick={() => onDeleteCase(selectedCase.id)}
              className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Case
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              <span className="font-hindi text-sm text-slate-900">न्यायालय का नाम</span>{' '}
              <span className="font-normal text-slate-500">• Court Name *</span>
            </label>
            <HindiInput
              value={form.court_name}
              onChange={(val) => updateField('court_name', val)}
              placeholder="जैसे: माननीय व्यवहार न्यायाधीश वर्ग-1, भोपाल"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              <span className="font-hindi text-sm text-slate-900">मुकदमा / प्रकरण क्रमांक</span>{' '}
              <span className="font-normal text-slate-500">• Case Number</span>
            </label>
            <input
              type="text"
              value={form.case_number}
              onChange={(e) => updateField('case_number', e.target.value)}
              placeholder="e.g. RCS A/124/2026"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-700/15"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              <span className="font-hindi text-sm text-slate-900">प्रकरण का प्रकार</span>{' '}
              <span className="font-normal text-slate-500">• Case Type</span>
            </label>
            <HindiInput
              value={form.case_type}
              onChange={(val) => updateField('case_type', val)}
              placeholder="जैसे: दीवानी वाद / आपराधिक प्रकरण"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              <span className="font-hindi text-sm text-slate-900">अधिनियम एवं धारा</span>{' '}
              <span className="font-normal text-slate-500">• Act / Sections</span>
            </label>
            <HindiInput
              value={form.act_sections}
              onChange={(val) => updateField('act_sections', val)}
              placeholder="जैसे: अंतर्गत धारा 138 N.I. Act / आदेश 7 नियम 11 CPC"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              <span className="font-hindi text-sm text-slate-900">थाना</span>{' '}
              <span className="font-normal text-slate-500">• Police Station</span>
            </label>
            <HindiInput
              value={form.police_station}
              onChange={(val) => updateField('police_station', val)}
              placeholder="जैसे: थाना कोतवाली"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              <span className="font-hindi text-sm text-slate-900">अधिवक्ता का नाम</span>{' '}
              <span className="font-normal text-slate-500">• Advocate Name</span>
            </label>
            <HindiInput
              value={form.advocate_name}
              onChange={(val) => updateField('advocate_name', val)}
              placeholder="जैसे: श्री राघव दुबे, अधिवक्ता"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              <span className="font-hindi text-sm text-slate-900">अधिवक्ता पंजीकरण क्र.</span>{' '}
              <span className="font-normal text-slate-500">• Enrollment No.</span>
            </label>
            <input
              type="text"
              value={form.advocate_enrollment_no}
              onChange={(e) => updateField('advocate_enrollment_no', e.target.value)}
              placeholder="e.g. MP/1234/2018"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-700/15"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              <span className="font-hindi text-sm text-slate-900">दायर दिनांक</span>{' '}
              <span className="font-normal text-slate-500">• Filing Date</span>
            </label>
            <input
              type="text"
              value={form.filing_date}
              onChange={(e) => updateField('filing_date', e.target.value)}
              placeholder="DD/MM/YYYY"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-700/15"
            />
          </div>
        </div>
      </section>

      {/* Parties Section */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-amber-700" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Parties &amp; Witnesses (पक्षकारों का विवरण)
              </h2>
              <p className="text-xs text-slate-500">
                Auto-fills वादी / प्रतिवादी blocks across Nakal Arji and Fehrist Form.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => addParty('plaintiff')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add वादी / Plaintiff
            </button>
            <button
              type="button"
              onClick={() => addParty('defendant')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add प्रतिवादी / Defendant
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-200">
          {parties.map((party, idx) => (
            <div key={idx} className="space-y-3 p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                    #{idx + 1}
                  </span>
                  <select
                    value={party.role}
                    onChange={(e) => updateParty(idx, { role: e.target.value as PartyRole })}
                    className="font-hindi rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-900 focus:border-amber-700 focus:outline-none"
                  >
                    {ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveParty(idx, -1)}
                    disabled={idx === 0}
                    className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                    title="Move Up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveParty(idx, 1)}
                    disabled={idx === parties.length - 1}
                    className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                    title="Move Down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeParty(idx)}
                    className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
                    title="Remove Party"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs text-slate-600">
                    <span className="font-hindi font-medium text-slate-800">पूरा नाम</span> • Full Name
                  </label>
                  <HindiInput
                    compact
                    value={party.full_name}
                    onChange={(val) => updateParty(idx, { full_name: val })}
                    placeholder="जैसे: रमेश कुमार शर्मा"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs text-slate-600">
                    <span className="font-hindi font-medium text-slate-800">पिता / पति का नाम</span> • Father/Husband Name
                  </label>
                  <HindiInput
                    compact
                    value={party.father_or_husband_name}
                    onChange={(val) => updateParty(idx, { father_or_husband_name: val })}
                    placeholder="जैसे: स्व. महेश शर्मा"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">
                    <span className="font-hindi font-medium text-slate-800">उम्र</span> • Age
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={party.age ?? ''}
                    onChange={(e) =>
                      updateParty(idx, {
                        age: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    placeholder="42"
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-amber-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">
                    <span className="font-hindi font-medium text-slate-800">व्यवसाय</span> • Occupation
                  </label>
                  <HindiInput
                    compact
                    value={party.occupation}
                    onChange={(val) => updateParty(idx, { occupation: val })}
                    placeholder="जैसे: कृषि / व्यापार"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs text-slate-600">
                    <span className="font-hindi font-medium text-slate-800">पता</span> • Address
                  </label>
                  <HindiInput
                    compact
                    value={party.address}
                    onChange={(val) => updateParty(idx, { address: val })}
                    placeholder="जैसे: ग्राम/मोहल्ला, तहसील, जिला"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Sticky Save Action Bar */}
      <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
        <button
          type="submit"
          disabled={saving || !form.court_name.trim()}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving
            ? 'Saving...'
            : selectedCase
            ? 'Save Case Profile'
            : 'Create Case Profile'}
        </button>
      </div>
    </form>
  );
};
