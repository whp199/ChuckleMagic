#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { auditGameCapture, formatGameAudit } from '../src/services/gameAudit.js';

const [input, flag, output] = process.argv.slice(2);
if (!input || (flag && (flag !== '--md' || !output)) || process.argv.length > 5) {
  console.error('usage: node scripts/debug-report.mjs <debug.json> [--md <report.md>]');
  process.exitCode = 2;
} else {
  try {
    const capture = JSON.parse(await readFile(input, 'utf8'));
    if (!Array.isArray(capture.entries)) throw new Error('Expected a ChuckleMagic debug capture with an entries array.');
    const report = formatGameAudit(auditGameCapture(capture));
    if (output) await writeFile(output, report, 'utf8');
    else process.stdout.write(report);
  } catch (error) {
    console.error(`debug-report: ${error.message}`);
    process.exitCode = 1;
  }
}
