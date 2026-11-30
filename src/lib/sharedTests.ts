// Pure test runner for the shared cases + edge cases. Independent of React so
// it can be imported by the CLI runner and the UI's "Run 12 shared tests"
// button alike. Computes PASS/FAIL by comparing actual output against the
// expected fields defined in sharedCases.ts. Never hardcodes success.

import { previewAdjustment, inventorySnapshot, type AdjustmentResult } from './stockcheck.ts';
import { SHARED_CASES, EDGE_CASES, MESSAGES } from './sharedCases.ts';
import { INVENTORY, findItem, snapshotInventory, type InventoryItem, type MutableInventoryItem } from './data.ts';

export interface CaseResult {
  id: string;
  label: string;
  passed: boolean;
  actual: { ok: boolean; code: string; message: string; before: number | null; after: number | null };
  expected: { ok: boolean; code: string; before: number | null; after: number | null };
  failures: string[];
}

export interface RunSummary {
  total: number;
  passed: number;
  failed: number;
  results: CaseResult[];
}

function compareCase(c: { id: string; label: string; input: unknown; expected: { ok: boolean; code: string; before: number | null; after: number | null } }, actual: AdjustmentResult): CaseResult {
  const failures: string[] = [];
  if (actual.ok !== c.expected.ok) failures.push(`ok: expected ${c.expected.ok}, got ${actual.ok}`);
  if (actual.code !== c.expected.code) failures.push(`code: expected ${c.expected.code}, got ${actual.code}`);
  if (actual.before !== c.expected.before) failures.push(`before: expected ${c.expected.before}, got ${actual.before}`);
  if (actual.after !== c.expected.after) failures.push(`after: expected ${c.expected.after}, got ${actual.after}`);
  // Message must always match the canonical text for the returned code.
  const expectedMessage = MESSAGES[actual.code] ?? '';
  if (actual.message !== expectedMessage) failures.push(`message: expected "${expectedMessage}", got "${actual.message}"`);

  return {
    id: c.id,
    label: c.label,
    passed: failures.length === 0,
    actual: { ok: actual.ok, code: actual.code, message: actual.message, before: actual.before, after: actual.after },
    expected: c.expected,
    failures,
  };
}

// Captures a deep field-by-field snapshot comparison for the T12 invariant.
function inventoryEquals(a: MutableInventoryItem[], b: MutableInventoryItem[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (x.sku !== y.sku || x.name !== y.name || x.stock !== y.stock || x.capacity !== y.capacity || x.active !== y.active) {
      return false;
    }
  }
  return true;
}

// Runs the 12 shared cases (T1-T12), including the before/after inventory
// invariant check. Pure: returns a summary, prints nothing.
export function runSharedTests(): RunSummary {
  const results: CaseResult[] = [];

  const beforeAll = inventorySnapshot();

  for (const c of SHARED_CASES.slice(0, 11)) {
    const actual = previewAdjustment(c.input);
    results.push(compareCase(c, actual));
  }

  // T12: run every shared case again (repeated checks), then compare inventory.
  for (const c of SHARED_CASES.slice(0, 11)) {
    previewAdjustment(c.input);
  }
  const afterAll = inventorySnapshot();
  const unchanged = inventoryEquals(beforeAll, afterAll);

  const t12 = SHARED_CASES[11];
  // T12 is an invariant check, not an accepted adjustment: ok is always false
  // and code is INVENTORY_UNCHANGED when (and only when) the fixtures were not
  // mutated across all cases and repeated checks.
  const t12Actual: AdjustmentResult = {
    ok: false,
    code: unchanged ? 'INVENTORY_UNCHANGED' : 'INVENTORY_CHANGED',
    message: unchanged ? 'Inventory fixtures unchanged across all cases and repeated checks.' : 'Inventory fixtures were mutated.',
    before: null,
    after: null,
  };
  // T12 expected ok=false, code=INVENTORY_UNCHANGED, before=null, after=null.
  const t12Failures: string[] = [];
  if (t12Actual.ok !== t12.expected.ok) t12Failures.push(`ok: expected ${t12.expected.ok}, got ${t12Actual.ok}`);
  if (t12Actual.code !== t12.expected.code) t12Failures.push(`code: expected ${t12.expected.code}, got ${t12Actual.code}`);
  if (t12Actual.before !== t12.expected.before) t12Failures.push(`before: expected ${t12.expected.before}, got ${t12Actual.before}`);
  if (t12Actual.after !== t12.expected.after) t12Failures.push(`after: expected ${t12.expected.after}, got ${t12Actual.after}`);
  if (!unchanged) t12Failures.push('inventory: fixtures were mutated across repeated checks');

  results.push({
    id: t12.id,
    label: t12.label,
    passed: t12Failures.length === 0,
    actual: { ok: t12Actual.ok, code: t12Actual.code, message: t12Actual.message, before: t12Actual.before, after: t12Actual.after },
    expected: t12.expected,
    failures: t12Failures,
  });

  const passed = results.filter((r) => r.passed).length;
  return { total: results.length, passed, failed: results.length - passed, results };
}

// Runs the extra edge cases (null, missing fields, array, empty SKU, string
// delta, injection-like SKU, etc.). Pure.
export function runEdgeTests(): RunSummary {
  const results: CaseResult[] = [];
  for (const c of EDGE_CASES) {
    const actual = previewAdjustment(c.input);
    results.push(compareCase(c, actual));
  }
  const passed = results.filter((r) => r.passed).length;
  return { total: results.length, passed, failed: results.length - passed, results };
}

// Immutability regression checks (F2). These exercise the runtime-immutable
// fixture guarantee: a caller mutating a findItem() reference, the INVENTORY
// array, or a snapshot must not change future previews or the fixtures.
// Uses Node's built-in assert; no new dependency.
function runImmutabilityChecks(): { total: number; passed: number; failed: number; results: CaseResult[] } {
  const results: CaseResult[] = [];
  const rejectShape = (label: string, failures: string[]): CaseResult => ({
    id: 'I',
    label,
    passed: failures.length === 0,
    actual: { ok: false, code: 'IMMUTABILITY_OK', message: failures.length === 0 ? 'fixture integrity preserved' : 'fixture integrity broken', before: null, after: null },
    expected: { ok: false, code: 'IMMUTABILITY_OK', before: null, after: null },
    failures,
  });

  // I1: mutating a findItem() reference must not affect a later preview and
  // must not alter the fixture. In strict mode the assignment throws; we treat
  // either outcome (throw or silent no-op) as integrity preserved as long as
  // the fixture and a later preview are unchanged.
  {
    const before = snapshotInventory();
    const failures: string[] = [];
    const item = findItem('PEN-01');
    if (!item) {
      failures.push('findItem(PEN-01) returned undefined');
    } else {
      try {
        // Assignment to a frozen property throws in strict mode.
        (item as { stock: number }).stock = 99;
      } catch {
        // Expected when frozen + strict mode.
      }
    }
    const after = snapshotInventory();
    if (!inventoryEquals(before, after)) failures.push('fixture changed after findItem() reference mutation attempt');
    const preview = previewAdjustment({ sku: 'PEN-01', delta: 1 });
    if (preview.before !== 20 || preview.after !== 21) {
      failures.push(`preview after mutation attempt: expected before=20 after=21, got before=${preview.before} after=${preview.after}`);
    }
    results.push(rejectShape('I1: findItem() reference mutation cannot change fixtures/previews', failures));
  }

  // I2: attempting to mutate the INVENTORY array (push/pop/splice) must fail or
  // have no effect, and the fixtures must remain unchanged.
  {
    const before = snapshotInventory();
    const failures: string[] = [];
    try {
      // Array.prototype.push on a frozen array throws in strict mode.
      (INVENTORY as InventoryItem[]).push({ sku: 'X', name: 'x', stock: 1, capacity: 2, active: true });
    } catch {
      // Expected when frozen + strict mode.
    }
    const after = snapshotInventory();
    if (after.length !== 3) failures.push(`INVENTORY length changed: expected 3, got ${after.length}`);
    if (!inventoryEquals(before, after)) failures.push('fixtures changed after INVENTORY array mutation attempt');
    results.push(rejectShape('I2: INVENTORY array mutation cannot change fixtures', failures));
  }

  // I3: modifying a snapshot copy must not affect later previews or fixtures.
  {
    const before = snapshotInventory();
    const failures: string[] = [];
    const snap = snapshotInventory();
    const pen = snap.find((i) => i.sku === 'PEN-01');
    if (!pen) {
      failures.push('snapshot missing PEN-01');
    } else {
      pen.stock = 999; // snapshots are mutable copies; this is allowed and isolated
    }
    const after = snapshotInventory();
    if (!inventoryEquals(before, after)) failures.push('fixtures changed after snapshot mutation');
    const preview = previewAdjustment({ sku: 'PEN-01', delta: 1 });
    if (preview.before !== 20 || preview.after !== 21) {
      failures.push(`preview after snapshot mutation: expected before=20 after=21, got before=${preview.before} after=${preview.after}`);
    }
    results.push(rejectShape('I3: snapshot mutation cannot affect fixtures or later previews', failures));
  }

  const passed = results.filter((r) => r.passed).length;
  return { total: results.length, passed, failed: results.length - passed, results };
}

// Combined runner used by the CLI. Returns a single merged summary.
export function runAll(): RunSummary {
  const shared = runSharedTests();
  const edge = runEdgeTests();
  const immut = runImmutabilityChecks();
  return {
    total: shared.total + edge.total + immut.total,
    passed: shared.passed + edge.passed + immut.passed,
    failed: shared.failed + edge.failed + immut.failed,
    results: [...shared.results, ...edge.results, ...immut.results],
  };
}
