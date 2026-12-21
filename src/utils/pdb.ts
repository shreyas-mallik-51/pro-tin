import { EXPECTED_CHAIN_A_NUMBERING } from '../data/interfaceData';

export interface ResidueCheck {
  resi: number;
  expected: string;
  actual: string | null;
  match: boolean;
}

export interface VerificationResult {
  verified: boolean;
  checks: ResidueCheck[];
  hasChainA: boolean;
  hasChainB: boolean;
  atomCount: number;
  removedCount: number;
}

const REMOVED_RESNAMES = new Set(['HOH', 'NA']);

/**
 * Removes water (HOH) and sodium ion (NA) records from raw PDB text while
 * leaving all remaining ATOM/HETATM coordinate lines completely untouched.
 * Also filters CONECT records referencing any removed atom serial numbers.
 */
export function stripWatersAndIons(rawPdb: string): {
  cleanedPdb: string;
  removedCount: number;
  atomCount: number;
} {
  const lines = rawPdb.split(/\r?\n/);
  const removedSerials = new Set<number>();
  const keptLines: string[] = [];
  let removedCount = 0;
  let atomCount = 0;

  for (const line of lines) {
    const record = line.slice(0, 6).trim();

    if (record === 'ATOM' || record === 'HETATM') {
      const resn = line.slice(17, 20).trim().toUpperCase();
      if (REMOVED_RESNAMES.has(resn)) {
        const serial = Number.parseInt(line.slice(6, 11).trim(), 10);
        if (!Number.isNaN(serial)) {
          removedSerials.add(serial);
        }
        removedCount += 1;
        continue;
      }
      atomCount += 1;
      keptLines.push(line);
      continue;
    }

    if (record === 'CONECT' && removedSerials.size > 0) {
      const serials: number[] = [];
      for (let pos = 6; pos < Math.min(line.length, 31); pos += 5) {
        const token = line.slice(pos, pos + 5).trim();
        if (token) {
          const parsed = Number.parseInt(token, 10);
          if (!Number.isNaN(parsed)) {
            serials.push(parsed);
          }
        }
      }
      if (serials.some((s) => removedSerials.has(s))) {
        continue;
      }
    }

    keptLines.push(line);
  }

  return {
    cleanedPdb: keptLines.join('\n'),
    removedCount,
    atomCount,
  };
}

/**
 * Checks that Chain A contains the expected residue identities at original
 * PDB residue numbers 123 (TYR), 121 (ALA), 115 (MET), 122 (ASP), and 56 (TYR).
 */
export function verifyChainANumbering(
  cleanedPdb: string,
  removedCount = 0,
): VerificationResult {
  const lines = cleanedPdb.split(/\r?\n/);
  const chainAResidues = new Map<number, string>();
  let hasChainA = false;
  let hasChainB = false;
  let atomCount = 0;

  for (const line of lines) {
    const record = line.slice(0, 6).trim();
    if (record !== 'ATOM' && record !== 'HETATM') {
      continue;
    }

    atomCount += 1;
    const chain = line.slice(21, 22).trim();
    if (chain === 'A') {
      hasChainA = true;
      const resi = Number.parseInt(line.slice(22, 26).trim(), 10);
      const resn = line.slice(17, 20).trim().toUpperCase();
      if (!Number.isNaN(resi) && !chainAResidues.has(resi)) {
        chainAResidues.set(resi, resn);
      }
    } else if (chain === 'B') {
      hasChainB = true;
    }
  }

  const checks: ResidueCheck[] = EXPECTED_CHAIN_A_NUMBERING.map((item) => {
    const actual = chainAResidues.get(item.resi) ?? null;
    return {
      resi: item.resi,
      expected: item.resn,
      actual,
      match: actual === item.resn,
    };
  });

  const verified = hasChainA && checks.every((c) => c.match);

  return {
    verified,
    checks,
    hasChainA,
    hasChainB,
    atomCount,
    removedCount,
  };
}

export function isValidPdbText(text: string): boolean {
  return /(?:^|\n)(?:ATOM  |HETATM)/m.test(text);
}
