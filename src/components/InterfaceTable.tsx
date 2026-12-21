import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import {
  COLORS,
  INTERFACE_RESIDUES,
  MAX_HIDDEN_SURFACE,
  getActiveResidues,
  getResidueColor,
  type InterfaceResidue,
  type ResidueSetMode,
} from '../data/interfaceData';

type SortKey = 'hiddenSurface' | 'exposedSurface' | 'atomContacts' | 'resi';
type SortDirection = 'asc' | 'desc';

interface InterfaceTableProps {
  activeSet: ResidueSetMode;
  focusedResi: number | null;
  onSelectResidue: (resi: number) => void;
  disabled?: boolean;
}

function getRowHighlightStyle(inSet: boolean, isFocused: boolean, resi: number) {
  if (isFocused) {
    return {
      backgroundColor: '#f1f5f9',
      boxShadow: `inset 3px 0 0 ${getResidueColor(resi)}`,
    };
  }
  if (!inSet) {
    return undefined;
  }
  if (resi === 123 || resi === 121 || resi === 115) {
    return {
      backgroundColor: 'rgba(0, 0, 128, 0.065)',
      boxShadow: `inset 3px 0 0 ${COLORS.shared}`,
    };
  }
  if (resi === 56) {
    return {
      backgroundColor: 'rgba(34, 139, 34, 0.085)',
      boxShadow: `inset 3px 0 0 ${COLORS.res56}`,
    };
  }
  if (resi === 122) {
    return {
      backgroundColor: 'rgba(255, 140, 0, 0.11)',
      boxShadow: `inset 3px 0 0 ${COLORS.res122}`,
    };
  }
  return undefined;
}

export function InterfaceTable({
  activeSet,
  focusedResi,
  onSelectResidue,
  disabled = false,
}: InterfaceTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('hiddenSurface');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const activeResidueSet = useMemo(() => new Set(getActiveResidues(activeSet)), [activeSet]);

  const sortedRows = useMemo<InterfaceResidue[]>(() => {
    const copy = [...INTERFACE_RESIDUES];
    copy.sort((a, b) => {
      const diff = a[sortKey] - b[sortKey];
      if (diff !== 0) {
        return sortDir === 'desc' ? -diff : diff;
      }
      return b.hiddenSurface - a.hiddenSurface;
    });
    return copy;
  }, [sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'resi' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return null;
    return sortDir === 'desc' ? (
      <ArrowDown className="inline h-3 w-3 ml-1 text-slate-700" aria-hidden="true" />
    ) : (
      <ArrowUp className="inline h-3 w-3 ml-1 text-slate-700" aria-hidden="true" />
    );
  };

  const activeLabel =
    activeSet === 'A'
      ? 'Set A: Y123, A121, M115, D122'
      : activeSet === 'B'
        ? 'Set B: Y123, A121, M115, Y56'
        : activeSet === 'Both'
          ? 'Both sets: Y123, A121, M115, D122, Y56'
          : 'No preset highlighted';

  return (
    <aside className="flex flex-col border-t lg:border-t-0 lg:border-l border-slate-200 bg-white lg:w-[460px] xl:w-[490px] shrink-0 lg:h-full overflow-hidden">
      {/* Table section heading */}
      <div className="px-4 py-3 border-b border-slate-200 shrink-0">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">PD-L1 interface residues (Chain A)</h2>
          <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
            18 residues
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          {activeLabel} · Click a row to zoom
        </p>
      </div>

      {/* Scrollable table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse text-left">
          <thead className="sticky top-0 z-[2] bg-slate-50 border-b border-slate-200 text-[11px] font-medium text-slate-600">
            <tr>
              <th scope="col" className="py-2.5 pl-4 pr-2 font-medium">
                <button
                  type="button"
                  onClick={() => handleSort('resi')}
                  className="inline-flex items-center hover:text-slate-900 transition-colors whitespace-nowrap"
                >
                  Residue
                  {renderSortIcon('resi')}
                </button>
              </th>
              <th scope="col" className="py-2.5 px-2 text-right font-medium">
                <button
                  type="button"
                  onClick={() => handleSort('hiddenSurface')}
                  className="inline-flex items-center justify-end hover:text-slate-900 transition-colors leading-tight text-right"
                >
                  <span>
                    Surface hidden by PD-1 (A<sup>2</sup>)
                  </span>
                  {renderSortIcon('hiddenSurface')}
                </button>
              </th>
              <th scope="col" className="py-2.5 px-2 text-right font-medium">
                <button
                  type="button"
                  onClick={() => handleSort('exposedSurface')}
                  className="inline-flex items-center justify-end hover:text-slate-900 transition-colors leading-tight text-right"
                >
                  <span>
                    Surface still exposed (A<sup>2</sup>)
                  </span>
                  {renderSortIcon('exposedSurface')}
                </button>
              </th>
              <th scope="col" className="py-2.5 pl-2 pr-4 text-right font-medium">
                <button
                  type="button"
                  onClick={() => handleSort('atomContacts')}
                  className="inline-flex items-center justify-end hover:text-slate-900 transition-colors leading-tight text-right"
                >
                  <span>Atom contacts</span>
                  {renderSortIcon('atomContacts')}
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {sortedRows.map((row) => {
              const inSet = activeResidueSet.has(row.resi);
              const isFocused = focusedResi === row.resi;
              const barPct = Math.max(0, (row.hiddenSurface / MAX_HIDDEN_SURFACE) * 100);
              const rowStyle = getRowHighlightStyle(inSet, isFocused, row.resi);

              return (
                <tr
                  key={row.resi}
                  onClick={() => {
                    if (!disabled) onSelectResidue(row.resi);
                  }}
                  onKeyDown={(e) => {
                    if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      onSelectResidue(row.resi);
                    }
                  }}
                  tabIndex={disabled ? -1 : 0}
                  aria-selected={isFocused || inSet}
                  style={rowStyle}
                  className={`transition-colors ${
                    disabled
                      ? 'opacity-60 cursor-default'
                      : 'cursor-pointer hover:bg-slate-50 focus-visible:outline-none focus-visible:bg-slate-100'
                  }`}
                >
                  <td className="py-2.5 pl-4 pr-2 font-mono tabular-nums whitespace-nowrap">
                    <span className={inSet || isFocused ? 'font-semibold text-slate-950' : 'text-slate-800'}>
                      {row.resi} {row.resn}
                    </span>
                    {row.noteSymbol && (
                      <sup
                        className="ml-0.5 text-[11px] font-semibold text-slate-700"
                        title={row.noteText}
                      >
                        {row.noteSymbol}
                      </sup>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                    <div className="flex flex-col items-end gap-1">
                      <span className={inSet || isFocused ? 'font-semibold text-slate-950' : 'text-slate-800'}>
                        {row.hiddenSurface.toFixed(2)}
                      </span>
                      <div className="h-[3px] w-20 bg-slate-100 overflow-hidden" aria-hidden="true">
                        <div
                          className="h-full"
                          style={{
                            width: `${barPct}%`,
                            backgroundColor:
                              inSet || isFocused ? getResidueColor(row.resi) : '#94a3b8',
                            opacity: inSet || isFocused ? 0.7 : 0.45,
                          }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {row.exposedSurface.toFixed(2)}
                  </td>
                  <td className="py-2.5 pl-2 pr-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {row.atomContacts}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Crystallographic caveats footnotes */}
      <div className="shrink-0 border-t border-slate-200 bg-slate-50/70 px-4 py-2.5 text-[11px] leading-relaxed text-slate-600 space-y-0.5">
        <p>
          <span className="font-mono font-semibold text-slate-800">*</span> ILE54 touches a crystal lattice copy.
        </p>
        <p>
          <span className="font-mono font-semibold text-slate-800">†</span> ARG125 side chain truncated in the crystal.
        </p>
      </div>
    </aside>
  );
}
