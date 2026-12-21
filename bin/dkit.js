#!/usr/bin/env node
import { run } from '../src/cli.js';

run(process.argv.slice(2)).catch((err) => {
  console.error('dkit: ' + (err && err.message ? err.message : String(err)));
  process.exitCode = 1;
});
