// Shared typed test-case definitions, independent of React and of any runner.
// Each case carries the raw input fed to previewAdjustment and the expected
// AdjustmentResult fields. The runner in sharedTests.ts compares the actual
// output against these expectations and computes PASS/FAIL without hardcoding.

import type { AdjustmentResult } from './stockcheck.ts';

export interface SharedCase {
  id: string;
  label: string;
  input: unknown;
  expected: {
    ok: boolean;
    code: string;
    before: number | null;
    after: number | null;
  };
}

export const SHARED_CASES: SharedCase[] = [
  { id: 'T1', label: 'PEN-01 +5 -> 25', input: { sku: 'PEN-01', delta: 5 }, expected: { ok: true, code: 'ACCEPTED', before: 20, after: 25 } },
  { id: 'T2', label: 'PEN-01 -5 -> 15', input: { sku: 'PEN-01', delta: -5 }, expected: { ok: true, code: 'ACCEPTED', before: 20, after: 15 } },
  { id: 'T3', label: 'PEN-01 -20 -> 0', input: { sku: 'PEN-01', delta: -20 }, expected: { ok: true, code: 'ACCEPTED', before: 20, after: 0 } },
  { id: 'T4', label: 'PEN-01 +80 -> 100', input: { sku: 'PEN-01', delta: 80 }, expected: { ok: true, code: 'ACCEPTED', before: 20, after: 100 } },
  { id: 'T5', label: 'PEN-01 -21 -> negative', input: { sku: 'PEN-01', delta: -21 }, expected: { ok: false, code: 'INSUFFICIENT_STOCK', before: null, after: null } },
  { id: 'T6', label: 'PEN-01 +81 -> over capacity', input: { sku: 'PEN-01', delta: 81 }, expected: { ok: false, code: 'CAPACITY_EXCEEDED', before: null, after: null } },
  { id: 'T7', label: 'PEN-01 0 -> zero delta', input: { sku: 'PEN-01', delta: 0 }, expected: { ok: false, code: 'INVALID_DELTA', before: null, after: null } },
  { id: 'T8', label: 'PEN-01 101 -> out of range', input: { sku: 'PEN-01', delta: 101 }, expected: { ok: false, code: 'INVALID_DELTA', before: null, after: null } },
  { id: 'T9', label: 'PEN-01 1.5 -> fractional', input: { sku: 'PEN-01', delta: 1.5 }, expected: { ok: false, code: 'INVALID_INPUT', before: null, after: null } },
  { id: 'T10', label: 'BOX-01 +1 -> inactive', input: { sku: 'BOX-01', delta: 1 }, expected: { ok: false, code: 'INACTIVE_ITEM', before: null, after: null } },
  { id: 'T11', label: 'MISSING +1 -> unknown', input: { sku: 'MISSING', delta: 1 }, expected: { ok: false, code: 'UNKNOWN_ITEM', before: null, after: null } },
  { id: 'T12', label: 'inventory unchanged after all cases', input: null, expected: { ok: false, code: 'INVENTORY_UNCHANGED', before: null, after: null } },
];

// Extra edge-case inputs beyond the shared 12, exercised in the extended suite.
export interface EdgeCase {
  id: string;
  label: string;
  input: unknown;
  expected: { ok: boolean; code: string; before: number | null; after: number | null };
}

export const EDGE_CASES: EdgeCase[] = [
  { id: 'E1', label: 'null input', input: null, expected: { ok: false, code: 'INVALID_INPUT', before: null, after: null } },
  { id: 'E2', label: 'missing fields (empty object)', input: {}, expected: { ok: false, code: 'INVALID_INPUT', before: null, after: null } },
  { id: 'E3', label: 'array input', input: ['PEN-01', 5], expected: { ok: false, code: 'INVALID_INPUT', before: null, after: null } },
  { id: 'E4', label: 'empty SKU', input: { sku: '', delta: 5 }, expected: { ok: false, code: 'INVALID_INPUT', before: null, after: null } },
  { id: 'E5', label: 'string delta (not coerced)', input: { sku: 'PEN-01', delta: '5' }, expected: { ok: false, code: 'INVALID_INPUT', before: null, after: null } },
  { id: 'E6', label: 'injection-like SKU', input: { sku: "PEN-01'; DROP TABLE--", delta: 5 }, expected: { ok: false, code: 'INVALID_INPUT', before: null, after: null } },
  { id: 'E7', label: 'lowercase SKU', input: { sku: 'pen-01', delta: 5 }, expected: { ok: false, code: 'INVALID_INPUT', before: null, after: null } },
  { id: 'E8', label: 'NaN delta', input: { sku: 'PEN-01', delta: NaN }, expected: { ok: false, code: 'INVALID_INPUT', before: null, after: null } },
  { id: 'E9', label: 'Infinity delta', input: { sku: 'PEN-01', delta: Infinity }, expected: { ok: false, code: 'INVALID_INPUT', before: null, after: null } },
  { id: 'E10', label: 'extra props ignored', input: { sku: 'PEN-01', delta: 5, evil: true }, expected: { ok: true, code: 'ACCEPTED', before: 20, after: 25 } },
];

// Canonical codes and exact messages, mirrored from stockcheck.ts for asserts.
export const CODES = {
  INVALID_INPUT: 'INVALID_INPUT',
  INVALID_DELTA: 'INVALID_DELTA',
  UNKNOWN_ITEM: 'UNKNOWN_ITEM',
  INACTIVE_ITEM: 'INACTIVE_ITEM',
  INSUFFICIENT_STOCK: 'INSUFFICIENT_STOCK',
  CAPACITY_EXCEEDED: 'CAPACITY_EXCEEDED',
  ACCEPTED: 'ACCEPTED',
} as const;

export const MESSAGES: Record<string, string> = {
  INVALID_INPUT: 'Enter a valid item SKU and a whole-number adjustment.',
  INVALID_DELTA: 'Adjustment must be between -100 and 100 and cannot be zero.',
  UNKNOWN_ITEM: 'Choose an item from the sample inventory.',
  INACTIVE_ITEM: 'This item is inactive and cannot be adjusted.',
  INSUFFICIENT_STOCK: 'The adjustment would make stock negative.',
  CAPACITY_EXCEEDED: 'The adjustment would exceed item capacity.',
  ACCEPTED: 'Adjustment preview is valid. No stock was changed.',
};

// Typed helper so result fields stay in sync with AdjustmentResult.
export function expectResult(r: AdjustmentResult): { ok: boolean; code: string; before: number | null; after: number | null } {
  return { ok: r.ok, code: r.code, before: r.before, after: r.after };
}
