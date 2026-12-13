import React from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown, Merge } from 'lucide-react';
import type { DynamicRowData, DynamicTableColumn } from '../types/legal';
import { HindiInput } from './HindiInput';

interface DynamicTableProps {
  titleHindi: string;
  titleEnglish: string;
  columns: DynamicTableColumn[];
  rows: DynamicRowData[];
  supportsMerge: boolean;
  onChange: (nextRows: DynamicRowData[]) => void;
}

export const DynamicTable: React.FC<DynamicTableProps> = ({
  titleHindi,
  titleEnglish,
  columns,
  rows,
  supportsMerge,
  onChange,
}) => {
  const addRow = () => {
    const nextSerial = String(rows.length + 1);
    const values: Record<string, string> = {};
    for (const col of columns) {
      if (col.key === 'serial_no') {
        values[col.key] = nextSerial;
      } else if (col.inputType === 'select' && col.options?.length) {
        values[col.key] = col.options[0];
      } else {
        values[col.key] = '';
      }
    }
    onChange([
      ...rows,
      {
        id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        values,
        merges: {},
      },
    ]);
  };

  const removeRow = (index: number) => {
    const updated = rows
      .filter((_, i) => i !== index)
      .map((r, i) => ({
        ...r,
        values: { ...r.values, serial_no: String(i + 1) },
        merges: i === 0 ? {} : r.merges,
      }));
    onChange(updated);
  };

  const moveRow = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    const copy = [...rows];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChange(
      copy.map((r, i) => ({
        ...r,
        values: { ...r.values, serial_no: String(i + 1) },
        merges: i === 0 ? {} : r.merges,
      }))
    );
  };

  const updateCell = (rowIndex: number, colKey: string, nextVal: string) => {
    const updated = rows.map((r, i) =>
      i === rowIndex ? { ...r, values: { ...r.values, [colKey]: nextVal } } : r
    );
    onChange(updated);
  };

  const toggleMerge = (rowIndex: number, colKey: string) => {
    if (rowIndex === 0) return;
    const updated = rows.map((r, i) => {
      if (i !== rowIndex) return r;
      const current = Boolean(r.merges[colKey]);
      return {
        ...r,
        merges: { ...r.merges, [colKey]: !current },
      };
    });
    onChange(updated);
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div>
          <h3 className="font-hindi text-sm font-semibold text-slate-900">{titleHindi}</h3>
          <p className="text-xs text-slate-500">{titleEnglish}</p>
        </div>
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Row
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
              {columns.map((col) => (
                <th key={col.key} scope="col" className="px-3 py-2.5">
                  <div className="font-hindi text-slate-900">{col.labelHindi}</div>
                  <div className="font-normal text-slate-500">{col.labelEnglish}</div>
                </th>
              ))}
              <th scope="col" className="w-24 px-3 py-2.5 text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + 1}
                  className="px-4 py-6 text-center text-sm text-slate-500"
                >
                  No rows added yet. Click &ldquo;+ Add Row&rdquo; to begin.
                </td>
              </tr>
            ) : (
              rows.map((row, rowIdx) => (
                <tr key={row.id} className="align-top hover:bg-slate-50/40">
                  {columns.map((col) => {
                    const isMerged = rowIdx > 0 && Boolean(row.merges[col.key]);
                    const canMerge = supportsMerge && col.supportsMergeWithAbove && rowIdx > 0;

                    return (
                      <td key={col.key} className="px-3 py-2.5">
                        {isMerged ? (
                          <div className="flex items-center justify-between rounded-md border border-dashed border-amber-400 bg-amber-50/60 px-2.5 py-1.5 text-xs font-medium text-amber-900">
                            <span className="inline-flex items-center gap-1">
                              <Merge className="h-3.5 w-3.5" />
                              Merged with row above
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleMerge(rowIdx, col.key)}
                              className="text-amber-800 underline hover:text-amber-950"
                            >
                              Unmerge
                            </button>
                          </div>
                        ) : (
                          <div>
                            {col.inputType === 'hindi-text' ? (
                              <HindiInput
                                compact
                                value={row.values[col.key] ?? ''}
                                onChange={(val) => updateCell(rowIdx, col.key, val)}
                                placeholder={col.placeholder}
                              />
                            ) : col.inputType === 'select' ? (
                              <select
                                value={row.values[col.key] ?? ''}
                                onChange={(e) => updateCell(rowIdx, col.key, e.target.value)}
                                className="w-full font-hindi rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-700/15"
                              >
                                {(col.options ?? []).map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type="text"
                                value={row.values[col.key] ?? ''}
                                onChange={(e) => updateCell(rowIdx, col.key, e.target.value)}
                                placeholder={col.placeholder}
                                className={`w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-700/15 ${
                                  col.widthClass ?? ''
                                }`}
                              />
                            )}

                            {canMerge && (
                              <button
                                type="button"
                                onClick={() => toggleMerge(rowIdx, col.key)}
                                className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-amber-800"
                              >
                                <Merge className="h-3 w-3" />
                                Merge with row above
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    );
                  })}

                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveRow(rowIdx, -1)}
                        disabled={rowIdx === 0}
                        title="Move Row Up"
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveRow(rowIdx, 1)}
                        disabled={rowIdx === rows.length - 1}
                        title="Move Row Down"
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeRow(rowIdx)}
                        title="Remove Row"
                        className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
