import { useMemo, useState } from 'react';
import { INVENTORY } from '@/lib/data';
import { previewAdjustment, type AdjustmentResult } from '@/lib/stockcheck';
import { runSharedTests, type CaseResult } from '@/lib/sharedTests';

// Render every scalar explicitly as text so booleans and null render visibly
// in the DOM (React omits false/null/true in interpolation). Numbers, including
// 0, already render, but routing through fmt keeps formatting uniform.
function fmt(value: boolean | number | string | null): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return String(value);
}

function App() {
  const [sku, setSku] = useState<string>('PEN-01');
  const [deltaText, setDeltaText] = useState<string>('5');
  const [result, setResult] = useState<AdjustmentResult | null>(null);
  const [sharedResults, setSharedResults] = useState<CaseResult[] | null>(null);
  const [sharedSummary, setSharedSummary] = useState<{ passed: number; total: number } | null>(null);

  const inventory = useMemo(() => INVENTORY, []);

  function handlePreview() {
    // Treat blank input as invalid rather than Number('') === 0.
    const trimmed = deltaText.trim();
    if (trimmed === '') {
      setResult(previewAdjustment({ sku, delta: NaN })); // NaN triggers INVALID_INPUT via non-integer check
      return;
    }
    const parsed = Number(trimmed);
    // Do not coerce strings inside the core function; parse here at the UI boundary.
    if (Number.isNaN(parsed)) {
      setResult(previewAdjustment({ sku, delta: NaN }));
      return;
    }
    setResult(previewAdjustment({ sku, delta: parsed }));
  }

  function handleClear() {
    setResult(null);
    setSharedResults(null);
    setSharedSummary(null);
  }

  function handleRunShared() {
    const summary = runSharedTests();
    setSharedResults(summary.results);
    setSharedSummary({ passed: summary.passed, total: summary.total });
  }

  // Clear stale result whenever the inputs change.
  function onSkuChange(value: string) {
    setSku(value);
    setResult(null);
    setSharedResults(null);
    setSharedSummary(null);
  }

  function onDeltaChange(value: string) {
    setDeltaText(value);
    setResult(null);
    setSharedResults(null);
    setSharedSummary(null);
  }

  const selectedItem = inventory.find((i) => i.sku === sku);

  return (
    <div className="min-h-screen bg-white text-black font-mono">
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <header className="border-b border-black pb-4 mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">StockCheck</h1>
          <p className="mt-2 text-sm text-black">
            Inventory adjustment preview for a fixed sample inventory. This tool computes what an
            adjustment <em>would</em> do; it never changes real stock and stores nothing.
          </p>
        </header>

        <section className="mb-8">
          <h2 className="text-lg font-semibold mb-3">Sample inventory (read-only)</h2>
          <div className="overflow-x-auto border border-black">
            <table className="w-full text-sm border-collapse">
              <thead className="bg-black text-white">
                <tr>
                  <th className="text-left px-3 py-2 border-r border-white">SKU</th>
                  <th className="text-left px-3 py-2 border-r border-white">Name</th>
                  <th className="text-right px-3 py-2 border-r border-white">Stock</th>
                  <th className="text-right px-3 py-2 border-r border-white">Capacity</th>
                  <th className="text-left px-3 py-2">Active</th>
                </tr>
              </thead>
              <tbody>
                {inventory.map((item) => (
                  <tr key={item.sku} className="border-b border-black last:border-b-0">
                    <td className="px-3 py-2 border-r border-black">{item.sku}</td>
                    <td className="px-3 py-2 border-r border-black">{item.name}</td>
                    <td className="px-3 py-2 border-r border-black text-right">{item.stock}</td>
                    <td className="px-3 py-2 border-r border-black text-right">{item.capacity}</td>
                    <td className="px-3 py-2">{item.active ? 'yes' : 'no'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-semibold mb-3">Preview an adjustment</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sku-select" className="block text-sm font-semibold mb-1">
                Item
              </label>
              <select
                id="sku-select"
                value={sku}
                onChange={(e) => onSkuChange(e.target.value)}
                className="w-full border border-black px-3 py-2 text-sm bg-white text-black focus:outline-none focus:ring-1 focus:ring-black"
              >
                {inventory.map((item) => (
                  <option key={item.sku} value={item.sku}>
                    {item.sku} — {item.name} {item.active ? '' : '(inactive)'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="delta-input" className="block text-sm font-semibold mb-1">
                Adjustment (signed units, whole number between -100 and 100, not zero)
              </label>
              <input
                id="delta-input"
                type="text"
                inputMode="decimal"
                value={deltaText}
                onChange={(e) => onDeltaChange(e.target.value)}
                placeholder="e.g. 5 or -5"
                className="w-full border border-black px-3 py-2 text-sm bg-white text-black focus:outline-none focus:ring-1 focus:ring-black"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handlePreview}
              className="border border-black px-4 py-2 text-sm font-semibold bg-black text-white hover:bg-white hover:text-black transition-colors"
            >
              Preview adjustment
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="border border-black px-4 py-2 text-sm font-semibold bg-white text-black hover:bg-black hover:text-white transition-colors"
            >
              Clear result
            </button>
            <button
              type="button"
              onClick={handleRunShared}
              className="border border-black px-4 py-2 text-sm font-semibold bg-white text-black hover:bg-black hover:text-white transition-colors"
            >
              Run 12 shared tests
            </button>
          </div>

          {selectedItem && (
            <p className="mt-3 text-xs text-black">
              Selected {selectedItem.sku}: stock {selectedItem.stock}, capacity {selectedItem.capacity},{' '}
              {selectedItem.active ? 'active' : 'inactive'}.
            </p>
          )}

          {result && (
            <div
              className={`mt-5 border px-4 py-3 text-sm ${result.ok ? 'border-black bg-white' : 'border-black bg-black text-white'}`}
              aria-live="polite"
            >
              <p className="font-semibold">
                {result.ok ? 'ACCEPTED' : 'REJECTED'} — {result.code}
              </p>
              <p className="mt-1">{result.message}</p>
              {result.ok && (
                <p className="mt-2">
                  Before: {result.before} → After: {result.after}
                </p>
              )}
              {!result.ok && (
                <p className="mt-2">Before: null → After: null</p>
              )}
            </div>
          )}
        </section>

        {sharedResults && (
          <section className="mb-8">
            <h2 className="text-lg font-semibold mb-3">Shared test results</h2>
            {sharedSummary && (
              <p id="shared-tests-summary" className="text-sm mb-3">
                {sharedSummary.passed}/{sharedSummary.total} passed —{' '}
                {sharedSummary.passed === sharedSummary.total ? 'ALL PASS' : 'FAILURES PRESENT'}
              </p>
            )}
            <div className="overflow-x-auto border border-black">
              <table className="w-full text-xs border-collapse" aria-describedby="shared-tests-summary">
                <caption className="sr-only">
                  Shared test results: expected versus observed output for each case.
                </caption>
                <thead className="bg-black text-white">
                  <tr>
                    <th className="text-left px-2 py-2 border-r border-white">ID</th>
                    <th className="text-left px-2 py-2 border-r border-white">Case</th>
                    <th className="text-center px-2 py-2 border-r border-white">Result</th>
                    <th className="text-left px-2 py-2 border-r border-white">Expected</th>
                    <th className="text-left px-2 py-2">Actual</th>
                  </tr>
                </thead>
                <tbody>
                  {sharedResults.map((r) => (
                    <tr key={r.id} className="border-b border-black last:border-b-0">
                      <td className="px-2 py-2 border-r border-black">{r.id}</td>
                      <td className="px-2 py-2 border-r border-black">{r.label}</td>
                      <td className="px-2 py-2 border-r border-black text-center font-semibold">
                        {r.passed ? 'PASS' : 'FAIL'}
                      </td>
                      <td className="px-2 py-2 border-r border-black">
                        ok={fmt(r.expected.ok)} code={r.expected.code} before={fmt(r.expected.before)} after={fmt(r.expected.after)}
                      </td>
                      <td className="px-2 py-2">
                        ok={fmt(r.actual.ok)} code={r.actual.code} before={fmt(r.actual.before)} after={fmt(r.actual.after)}
                        {r.failures.length > 0 && (
                          <span className="block mt-1 text-[10px]">
                            {r.failures.join('; ')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <footer className="border-t border-black pt-4 mt-10 text-xs">
          <p>
            StockCheck — Assignment 06. Preview only; no stock is changed and nothing is stored.
          </p>
        </footer>
      </div>
    </div>
  );
}

export default App;
