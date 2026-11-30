// Core inventory-adjustment preview logic. Three separate layers:
//   1. validateInput  - input validation (shape, types, SKU format, integer)
//   2. evaluate       - pure inventory logic (range, known, active, stock, capacity)
//   3. previewAdjustment - the exported entry point combining the two.
//
// No side effects. Never mutates fixtures or saves an adjustment. Strings are
// never coerced into numbers in the core function.

import { findItem, snapshotInventory, type InventoryItem } from './data.ts';

export interface AdjustmentInput {
  sku: string;
  delta: number;
}

export interface AdjustmentResult {
  ok: boolean;
  code: string;
  message: string;
  before: number | null;
  after: number | null;
}

const SKU_PATTERN = /^[A-Z0-9-]{1,32}$/;
const MIN_DELTA = -100;
const MAX_DELTA = 100;

// Canonical codes and exact messages (single source of truth).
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

function reject(code: string): AdjustmentResult {
  return { ok: false, code, message: MESSAGES[code], before: null, after: null };
}

function accept(before: number, after: number): AdjustmentResult {
  return { ok: true, code: CODES.ACCEPTED, message: MESSAGES[CODES.ACCEPTED], before, after };
}

// Layer 1: input validation. Rejects non-objects, arrays, null, wrong types,
// bad SKU format, and fractional/non-finite delta. Does NOT coerce strings.
// Returns the validated typed input or an INVALID_INPUT result.
export function validateInput(input: unknown): { valid: true; value: AdjustmentInput } | { valid: false; result: AdjustmentResult } {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return { valid: false, result: reject(CODES.INVALID_INPUT) };
  }
  const obj = input as Record<string, unknown>;
  const { sku, delta } = obj;

  if (typeof sku !== 'string' || typeof delta !== 'number') {
    return { valid: false, result: reject(CODES.INVALID_INPUT) };
  }
  if (!SKU_PATTERN.test(sku)) {
    return { valid: false, result: reject(CODES.INVALID_INPUT) };
  }
  if (!Number.isInteger(delta)) {
    return { valid: false, result: reject(CODES.INVALID_INPUT) };
  }

  return { valid: true, value: { sku, delta } };
}

// Layer 2: pure inventory logic. Assumes input already passed shape/type/SKU
// format and integer checks. Validation order continues:
//   delta range/nonzero -> known item -> active -> stock >= 0 -> capacity.
export function evaluate(sku: string, delta: number): AdjustmentResult {
  if (delta < MIN_DELTA || delta > MAX_DELTA || delta === 0) {
    return reject(CODES.INVALID_DELTA);
  }

  const item: InventoryItem | undefined = findItem(sku);
  if (!item) {
    return reject(CODES.UNKNOWN_ITEM);
  }
  if (!item.active) {
    return reject(CODES.INACTIVE_ITEM);
  }

  const after = item.stock + delta;
  if (after < 0) {
    return reject(CODES.INSUFFICIENT_STOCK);
  }
  if (after > item.capacity) {
    return reject(CODES.CAPACITY_EXCEEDED);
  }

  return accept(item.stock, after);
}

// Exported entry point: validate then evaluate. Additional properties on the
// input object do not affect the rules.
export function previewAdjustment(input: unknown): AdjustmentResult {
  const checked = validateInput(input);
  if (!checked.valid) {
    return checked.result;
  }
  return evaluate(checked.value.sku, checked.value.delta);
}

// Returns a defensive snapshot of the fixtures for before/after comparisons.
export function inventorySnapshot() {
  return snapshotInventory();
}
