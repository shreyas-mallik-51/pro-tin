export type ResidueSetMode = 'A' | 'B' | 'Both' | 'None';

export interface InterfaceResidue {
  resi: number;
  resn: string;
  oneLetter: string;
  hiddenSurface: number;
  exposedSurface: number;
  atomContacts: number;
  noteSymbol?: '*' | '†';
  noteText?: string;
}

export const PDB_URL = 'https://files.rcsb.org/download/4ZQK.pdb';

export const COLORS = {
  chainA: '#d3d3d3', // light grey (PD-L1)
  chainB: '#dda0dd', // plum (PD-1)
  shared: '#000080', // navy (123, 121, 115)
  res56: '#228b22', // forest green (56)
  res122: '#ff8c00', // dark orange (122)
  focusedOther: '#0f766e', // teal highlight when clicking non-set table row
} as const;

export const SET_A_RESIDUES = [123, 121, 115, 122] as const;
export const SET_B_RESIDUES = [123, 121, 115, 56] as const;
export const SHARED_RESIDUES = [123, 121, 115] as const;

export const EXPECTED_CHAIN_A_NUMBERING: ReadonlyArray<{ resi: number; resn: string; oneLetter: string }> = [
  { resi: 123, resn: 'TYR', oneLetter: 'Y' },
  { resi: 121, resn: 'ALA', oneLetter: 'A' },
  { resi: 115, resn: 'MET', oneLetter: 'M' },
  { resi: 122, resn: 'ASP', oneLetter: 'D' },
  { resi: 56, resn: 'TYR', oneLetter: 'Y' },
];

export const THREE_TO_ONE: Record<string, string> = {
  ALA: 'A',
  ARG: 'R',
  ASN: 'N',
  ASP: 'D',
  CYS: 'C',
  GLN: 'Q',
  GLU: 'E',
  GLY: 'G',
  HIS: 'H',
  ILE: 'I',
  LEU: 'L',
  LYS: 'K',
  MET: 'M',
  PHE: 'F',
  PRO: 'P',
  SER: 'S',
  THR: 'T',
  TRP: 'W',
  TYR: 'Y',
  VAL: 'V',
};

export const INTERFACE_RESIDUES: ReadonlyArray<InterfaceResidue> = [
  { resi: 123, resn: 'TYR', oneLetter: 'Y', hiddenSurface: 126.53, exposedSurface: 0.0, atomContacts: 55 },
  { resi: 121, resn: 'ALA', oneLetter: 'A', hiddenSurface: 68.03, exposedSurface: 2.08, atomContacts: 15 },
  { resi: 124, resn: 'LYS', oneLetter: 'K', hiddenSurface: 58.27, exposedSurface: 11.23, atomContacts: 27 },
  { resi: 113, resn: 'ARG', oneLetter: 'R', hiddenSurface: 57.8, exposedSurface: 44.11, atomContacts: 17 },
  {
    resi: 125,
    resn: 'ARG',
    oneLetter: 'R',
    hiddenSurface: 54.07,
    exposedSurface: 36.43,
    atomContacts: 16,
    noteSymbol: '†',
    noteText: 'Side chain truncated in the crystal',
  },
  { resi: 115, resn: 'MET', oneLetter: 'M', hiddenSurface: 49.04, exposedSurface: 0.0, atomContacts: 9 },
  { resi: 66, resn: 'GLN', oneLetter: 'Q', hiddenSurface: 46.21, exposedSurface: 1.49, atomContacts: 23 },
  { resi: 56, resn: 'TYR', oneLetter: 'Y', hiddenSurface: 41.5, exposedSurface: 6.78, atomContacts: 18 },
  {
    resi: 54,
    resn: 'ILE',
    oneLetter: 'I',
    hiddenSurface: 38.71,
    exposedSurface: 11.29,
    atomContacts: 4,
    noteSymbol: '*',
    noteText: 'Touches a crystal lattice copy',
  },
  { resi: 26, resn: 'ASP', oneLetter: 'D', hiddenSurface: 37.29, exposedSurface: 55.47, atomContacts: 7 },
  { resi: 122, resn: 'ASP', oneLetter: 'D', hiddenSurface: 33.85, exposedSurface: 0.0, atomContacts: 19 },
  { resi: 19, resn: 'PHE', oneLetter: 'F', hiddenSurface: 21.19, exposedSurface: 9.5, atomContacts: 7 },
  { resi: 76, resn: 'VAL', oneLetter: 'V', hiddenSurface: 20.08, exposedSurface: 55.93, atomContacts: 1 },
  { resi: 120, resn: 'GLY', oneLetter: 'G', hiddenSurface: 18.35, exposedSurface: 22.89, atomContacts: 3 },
  { resi: 117, resn: 'SER', oneLetter: 'S', hiddenSurface: 17.48, exposedSurface: 8.54, atomContacts: 4 },
  { resi: 119, resn: 'GLY', oneLetter: 'G', hiddenSurface: 6.93, exposedSurface: 72.97, atomContacts: 2 },
  { resi: 58, resn: 'GLU', oneLetter: 'E', hiddenSurface: 6.3, exposedSurface: 8.61, atomContacts: 2 },
  { resi: 23, resn: 'VAL', oneLetter: 'V', hiddenSurface: 4.55, exposedSurface: 28.06, atomContacts: 1 },
];

export const MAX_HIDDEN_SURFACE = 126.53;

export function getActiveResidues(mode: ResidueSetMode): number[] {
  switch (mode) {
    case 'A':
      return [...SET_A_RESIDUES];
    case 'B':
      return [...SET_B_RESIDUES];
    case 'Both':
      return [123, 121, 115, 122, 56];
    case 'None':
      return [];
  }
}

export function getResidueColor(resi: number): string {
  if (resi === 123 || resi === 121 || resi === 115) return COLORS.shared;
  if (resi === 56) return COLORS.res56;
  if (resi === 122) return COLORS.res122;
  return COLORS.focusedOther;
}

export function isResidueInSet(resi: number, mode: ResidueSetMode): boolean {
  return getActiveResidues(mode).includes(resi);
}
