import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { InterfaceTable } from './components/InterfaceTable';
import { StructureViewer, type StructureViewerHandle } from './components/StructureViewer';
import { PDB_URL, type ResidueSetMode } from './data/interfaceData';
import {
  isValidPdbText,
  stripWatersAndIons,
  verifyChainANumbering,
  type VerificationResult,
} from './utils/pdb';

const SET_OPTIONS: ReadonlyArray<{ mode: ResidueSetMode; label: string }> = [
  { mode: 'A', label: 'Set A' },
  { mode: 'B', label: 'Set B' },
  { mode: 'Both', label: 'Both' },
  { mode: 'None', label: 'None' },
];

export default function App() {
  const viewerRef = useRef<StructureViewerHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [pdbData, setPdbData] = useState<string | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string>('RCSB 4ZQK.pdb');
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const [activeSet, setActiveSet] = useState<ResidueSetMode>('Both');
  const [focusedResi, setFocusedResi] = useState<number | null>(null);
  const [showPd1Surface, setShowPd1Surface] = useState<boolean>(false);

  const processPdbContent = useCallback((rawText: string, label: string) => {
    if (!isValidPdbText(rawText)) {
      throw new Error(
        'The loaded file does not contain valid PDB ATOM or HETATM coordinate records.',
      );
    }

    const { cleanedPdb, removedCount, atomCount } = stripWatersAndIons(rawText);
    if (atomCount === 0) {
      throw new Error(
        'No coordinates remained after removing waters and ions (HOH, NA).',
      );
    }

    const result = verifyChainANumbering(cleanedPdb, removedCount);
    setPdbData(cleanedPdb);
    setSourceLabel(label);
    setVerification(result);
    setFocusedResi(null);
    setError(null);
  }, []);

  const loadFromRcsb = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(PDB_URL, {
        method: 'GET',
        cache: 'default',
      });
      if (!response.ok) {
        throw new Error(
          `RCSB returned HTTP ${response.status} while downloading 4ZQK.pdb. You can load a local copy with "Load PDB file".`,
        );
      }

      const rawText = await response.text();
      processPdbContent(rawText, 'RCSB 4ZQK.pdb');
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Network error while downloading 4ZQK.pdb from RCSB.';
      setError(
        `${message.includes('Load PDB file') ? message : `${message} Please check your connection or use "Load PDB file" as a fallback.`}`,
      );
    } finally {
      setIsLoading(false);
    }
  }, [processPdbContent]);

  useEffect(() => {
    void loadFromRcsb();
  }, [loadFromRcsb]);

  const handleTriggerUpload = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setIsLoading(true);
    setError(null);

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : '';
        processPdbContent(text, file.name);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Could not parse the selected PDB file.';
        setError(msg);
      } finally {
        setIsLoading(false);
      }
    };
    reader.onerror = () => {
      setError('Failed to read the selected local PDB file.');
      setIsLoading(false);
    };
    reader.readAsText(file);
  };

  const handleSetChange = (mode: ResidueSetMode) => {
    setActiveSet(mode);
    setFocusedResi(null);
  };

  const handleResetView = () => {
    setFocusedResi(null);
    viewerRef.current?.resetView();
  };

  const handleSelectResidue = (resi: number) => {
    setFocusedResi(resi);
  };

  const handleSavePng = () => {
    const uri = viewerRef.current?.exportPng();
    if (!uri) {
      setExportNotice('Load a structure before exporting PNG.');
      window.setTimeout(() => setExportNotice(null), 2600);
      return;
    }

    const link = document.createElement('a');
    link.href = uri;
    link.download = '4zqk-interface.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setExportNotice(null);
  };

  const mismatchedChecks = verification?.checks.filter((c) => !c.match) ?? [];

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Hidden local PDB file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdb,.ent,text/plain"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Choose local PDB file"
      />

      {/* Top header */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
          <h1 className="text-base sm:text-lg font-semibold tracking-tight text-slate-950 whitespace-nowrap">
            PD-L1 / PD-1 interface explorer (PDB 4ZQK)
          </h1>

          {/* Verification Badge */}
          {verification && verification.verified && (
            <span
              className="inline-flex items-center gap-1.5 border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 whitespace-nowrap"
              role="status"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
              Numbering verified
            </span>
          )}

          {verification && !verification.verified && (
            <span
              className="inline-flex items-center gap-1.5 border border-red-300 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-800 whitespace-nowrap"
              role="alert"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-red-700 shrink-0" aria-hidden="true" />
              Numbering mismatch
            </span>
          )}
        </div>

        {/* File & export actions */}
        <div className="flex items-center gap-2 shrink-0">
          {exportNotice && (
            <span className="text-xs text-red-700 mr-1 whitespace-nowrap" role="alert">
              {exportNotice}
            </span>
          )}
          <button
            type="button"
            onClick={handleTriggerUpload}
            className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
            Load PDB file
          </button>
          <button
            type="button"
            onClick={handleSavePng}
            disabled={!pdbData || isLoading}
            className="inline-flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            Save PNG
          </button>
        </div>
      </header>

      {/* Optional mismatch warning details */}
      {verification && !verification.verified && (
        <div
          className="shrink-0 border-b border-red-200 bg-red-50 px-5 py-2 text-xs text-red-900"
          role="alert"
        >
          <span className="font-semibold">Warning:</span> Chain A residue numbering check failed for{' '}
          {sourceLabel}.{' '}
          {mismatchedChecks.map((check, idx) => (
            <span key={check.resi} className="font-mono">
              {idx > 0 ? '; ' : ''}
              {check.resi} expected {check.expected}, found {check.actual ?? 'missing'}
            </span>
          ))}
          .
          {!verification.hasChainB && ' Chain B (PD-1) was not found in this file.'}
        </div>
      )}

      {/* Main workspace split: 3D viewer + interactive table */}
      <main className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Left / primary 3D viewer pane */}
        <section className="flex-1 flex flex-col min-w-0 min-h-[500px] lg:min-h-0">
          {/* Viewer controls toolbar */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center border border-slate-300 bg-white p-0.5"
                role="group"
                aria-label="Highlight residue sets"
              >
                {SET_OPTIONS.map((opt) => {
                  const isActive = activeSet === opt.mode;
                  return (
                    <button
                      key={opt.mode}
                      type="button"
                      onClick={() => handleSetChange(opt.mode)}
                      aria-pressed={isActive}
                      className={`px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleResetView}
                disabled={!pdbData || isLoading}
                className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-950 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                Reset view
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={showPd1Surface}
                onChange={(e) => setShowPd1Surface(e.target.checked)}
                disabled={!pdbData || isLoading}
                className="h-4 w-4 accent-slate-900 cursor-pointer disabled:cursor-not-allowed"
              />
              Show PD-1 as transparent surface
            </label>
          </div>

          {/* 3Dmol.js viewer stage */}
          <StructureViewer
            ref={viewerRef}
            pdbData={pdbData}
            activeSet={activeSet}
            focusedResi={focusedResi}
            showPd1Surface={showPd1Surface}
            isLoading={isLoading}
            error={error}
            onRetry={() => void loadFromRcsb()}
            onTriggerUpload={handleTriggerUpload}
          />
        </section>

        {/* Right / interface residues data table */}
        <InterfaceTable
          activeSet={activeSet}
          focusedResi={focusedResi}
          onSelectResidue={handleSelectResidue}
          disabled={!pdbData || isLoading}
        />
      </main>

      {/* Required footer */}
      <footer className="shrink-0 border-t border-slate-200 bg-white px-5 py-2.5 text-[11px] leading-relaxed text-slate-600">
        Source: PDB 4ZQK, resolution 2.45 A. Interface = chain A residue with a heavy atom within 4.5 A of chain B. Surface values from FreeSASA (1.4 A probe). For exploration only; report figures are made in UCSF ChimeraX.
      </footer>
    </div>
  );
}
