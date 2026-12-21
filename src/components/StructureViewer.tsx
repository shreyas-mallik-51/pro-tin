import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as $3Dmol from '3dmol';
import { AlertCircle, Loader2, RotateCcw, Upload } from 'lucide-react';
import {
  COLORS,
  INTERFACE_RESIDUES,
  THREE_TO_ONE,
  getActiveResidues,
  getResidueColor,
  type ResidueSetMode,
} from '../data/interfaceData';

export interface StructureViewerHandle {
  resetView: () => void;
  exportPng: () => string | null;
}

interface StructureViewerProps {
  pdbData: string | null;
  activeSet: ResidueSetMode;
  focusedResi: number | null;
  showPd1Surface: boolean;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onTriggerUpload: () => void;
}

const RESIDUE_LOOKUP = new Map(INTERFACE_RESIDUES.map((r) => [r.resi, r]));

function getLabelText(viewer: $3Dmol.GLViewer, resi: number): string {
  const known = RESIDUE_LOOKUP.get(resi);
  if (known) {
    return `${known.oneLetter}${known.resi}`;
  }
  const atoms = viewer.selectedAtoms({ chain: 'A', resi });
  if (atoms.length > 0 && atoms[0].resn) {
    const resn = atoms[0].resn.toUpperCase();
    const one = THREE_TO_ONE[resn] ?? resn;
    return `${one}${resi}`;
  }
  return `${resi}`;
}

export const StructureViewer = forwardRef<StructureViewerHandle, StructureViewerProps>(
  function StructureViewer(
    {
      pdbData,
      activeSet,
      focusedResi,
      showPd1Surface,
      isLoading,
      error,
      onRetry,
      onTriggerUpload,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const viewerRef = useRef<$3Dmol.GLViewer | null>(null);
    const modelLoadedRef = useRef(false);
    const surfaceTokenRef = useRef(0);

    const applyStylesAndLabels = (
      viewer: $3Dmol.GLViewer,
      mode: ResidueSetMode,
      focused: number | null,
    ) => {
      viewer.setStyle({}, {});
      viewer.setStyle({ chain: 'A' }, { cartoon: { color: COLORS.chainA } });
      viewer.setStyle({ chain: 'B' }, { cartoon: { color: COLORS.chainB } });
      viewer.removeAllLabels();

      const setResidues = getActiveResidues(mode);
      const displayed = new Set<number>(setResidues);
      if (focused !== null) {
        displayed.add(focused);
      }

      for (const resi of displayed) {
        const isFocused = focused === resi;
        const color = getResidueColor(resi);
        const radius = isFocused ? 0.28 : 0.21;

        viewer.addStyle(
          { chain: 'A', resi },
          {
            stick: {
              color,
              radius,
            },
          },
        );

        const labelText = getLabelText(viewer, resi);
        const caAtoms = viewer.selectedAtoms({ chain: 'A', resi, atom: 'CA' });
        const labelSel = caAtoms.length > 0 ? { chain: 'A', resi, atom: 'CA' } : { chain: 'A', resi };

        viewer.addLabel(
          labelText,
          {
            font: 'IBM Plex Mono, monospace',
            fontSize: isFocused ? 13 : 12,
            fontColor: '#0f172a',
            backgroundColor: '#ffffff',
            backgroundOpacity: 0.9,
            borderThickness: isFocused ? 2 : 1,
            borderColor: color,
            borderOpacity: 0.95,
            inFront: true,
            showBackground: true,
          },
          labelSel,
        );
      }

      viewer.render();
    };

    const syncSurface = (viewer: $3Dmol.GLViewer, show: boolean) => {
      const token = ++surfaceTokenRef.current;
      viewer.removeAllSurfaces();

      if (!show) {
        viewer.render();
        return;
      }

      const chainBAtoms = viewer.selectedAtoms({ chain: 'B' });
      if (chainBAtoms.length === 0) {
        viewer.render();
        return;
      }

      const result = viewer.addSurface(
        $3Dmol.SurfaceType.SAS,
        {
          opacity: 0.42,
          color: COLORS.chainB,
        },
        { chain: 'B' },
        { chain: 'B' },
      );

      if (result && typeof result.then === 'function') {
        result.then((surfId: number) => {
          if (surfaceTokenRef.current !== token) {
            viewer.removeSurface(surfId);
          }
          viewer.render();
        });
      } else {
        viewer.render();
      }
    };

    useImperativeHandle(ref, () => ({
      resetView: () => {
        const viewer = viewerRef.current;
        if (!viewer || !modelLoadedRef.current) return;
        viewer.zoomTo({}, 350);
        viewer.render();
      },
      exportPng: () => {
        const viewer = viewerRef.current;
        if (!viewer || !modelLoadedRef.current) return null;
        viewer.render();
        return viewer.pngURI();
      },
    }));

    // Initialize 3Dmol.js WebGL viewer once
    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;

      const viewer = $3Dmol.createViewer(el, {
        backgroundColor: 'white',
        antialias: true,
      });
      viewerRef.current = viewer;
      viewer.render();

      const resizeObserver = new ResizeObserver(() => {
        if (viewerRef.current) {
          viewerRef.current.resize();
          viewerRef.current.render();
        }
      });
      resizeObserver.observe(el);

      return () => {
        resizeObserver.disconnect();
        surfaceTokenRef.current += 1;
        viewer.clear();
        viewerRef.current = null;
        modelLoadedRef.current = false;
      };
    }, []);

    // Load PDB structure when data updates
    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer) return;

      surfaceTokenRef.current += 1;
      viewer.removeAllSurfaces();
      viewer.removeAllLabels();
      viewer.removeAllModels();
      modelLoadedRef.current = false;

      if (!pdbData) {
        viewer.render();
        return;
      }

      viewer.addModel(pdbData, 'pdb');
      modelLoadedRef.current = true;
      applyStylesAndLabels(viewer, activeSet, focusedResi);
      viewer.zoomTo({}, 0);
      viewer.render();

      if (showPd1Surface) {
        syncSurface(viewer, true);
      }
      // Re-run only when a new PDB file/structure is loaded
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pdbData]);

    // Update residue sticks, colors, and labels whenever selection changes
    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || !modelLoadedRef.current) return;
      applyStylesAndLabels(viewer, activeSet, focusedResi);
    }, [activeSet, focusedResi]);

    // Zoom smoothly when user clicks a residue row in the table
    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || !modelLoadedRef.current || focusedResi === null) return;
      viewer.zoomTo({ chain: 'A', resi: focusedResi }, 400);
      viewer.render();
    }, [focusedResi]);

    // Toggle transparent PD-1 surface
    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || !modelLoadedRef.current) return;
      syncSurface(viewer, showPd1Surface);
    }, [showPd1Surface]);

    return (
      <div className="relative flex-1 min-h-[440px] lg:min-h-0 bg-white overflow-hidden">
        {/* 3Dmol WebGL stage */}
        <div
          ref={containerRef}
          className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
          aria-label="3D molecular viewer showing PD-L1 (Chain A) and PD-1 (Chain B) from PDB 4ZQK"
        />

        {/* Loading overlay */}
        {isLoading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/90 px-6 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-slate-600 mb-3" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-900">Loading PDB 4ZQK from RCSB</p>
            <p className="mt-1 text-xs text-slate-500">
              Stripping waters and ions (HOH, NA) and preserving original coordinates
            </p>
          </div>
        )}

        {/* Error overlay */}
        {!isLoading && error && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/95 p-6">
            <div className="max-w-md border border-red-200 bg-red-50/70 p-6 text-left">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-red-900">Unable to load PDB structure</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-red-800">{error}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={onRetry}
                      className="inline-flex items-center gap-1.5 border border-red-300 bg-white px-3.5 py-2 text-xs font-medium text-red-900 hover:bg-red-50 transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Retry RCSB download
                    </button>
                    <button
                      type="button"
                      onClick={onTriggerUpload}
                      className="inline-flex items-center gap-1.5 bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      Load PDB file
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Minimal inline color legend */}
        {!error && (
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-[5] flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border border-slate-200/90 bg-white/92 px-3 py-1.5 text-xs text-slate-700">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="inline-block h-2.5 w-2.5 border border-slate-400" style={{ backgroundColor: COLORS.chainA }} />
                Chain A: PD-L1
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="inline-block h-2.5 w-2.5 border border-purple-300" style={{ backgroundColor: COLORS.chainB }} />
                Chain B: PD-1
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="inline-block h-2.5 w-2.5" style={{ backgroundColor: COLORS.shared }} />
                123, 121, 115
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="inline-block h-2.5 w-2.5" style={{ backgroundColor: COLORS.res122 }} />
                122
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="inline-block h-2.5 w-2.5" style={{ backgroundColor: COLORS.res56 }} />
                56
              </span>
            </div>
            <span className="hidden sm:inline text-[11px] text-slate-500 whitespace-nowrap">
              Drag to rotate · Scroll to zoom · Shift-drag to pan
            </span>
          </div>
        )}
      </div>
    );
  },
);
