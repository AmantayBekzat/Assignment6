// CLI entry point for the test runner. Executes runAll and prints expected vs
// observed results with PASS/FAIL, then exits non-zero on any failure.
// Invoked by: node --experimental-strip-types src/lib/runTests.ts
//   (or via the "test" npm script)

import { runAll } from './sharedTests.ts';

function main() {
  const summary = runAll();
  const lines: string[] = [];
  lines.push(`StockCheck test runner — ${summary.passed}/${summary.total} passed`);
  lines.push('');

  for (const r of summary.results) {
    const status = r.passed ? 'PASS' : 'FAIL';
    lines.push(`[${status}] ${r.id}: ${r.label}`);
    lines.push(`    expected: ok=${r.expected.ok} code=${r.expected.code} before=${r.expected.before} after=${r.expected.after}`);
    lines.push(`    actual:   ok=${r.actual.ok} code=${r.actual.code} before=${r.actual.before} after=${r.actual.after}`);
    lines.push(`    message:  ${r.actual.message}`);
    if (r.failures.length > 0) {
      for (const f of r.failures) lines.push(`    -> ${f}`);
    }
    lines.push('');
  }

  lines.push(`Result: ${summary.passed} passed, ${summary.failed} failed, ${summary.total} total`);
  const out = lines.join('\n');
  console.log(out);

  if (summary.failed > 0) {
    process.exit(1);
  }
}

main();
