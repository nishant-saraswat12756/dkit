import { readdirSync, statSync, existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';

const VERSION = '1.0.0';

const HELP = `dkit — the developer's kitchen

Usage:
  dkit <command> [options]

Commands:
  readme            Generate a README.md skeleton for the current project
  env               Compare .env against .env.example and report missing keys
  health            Check project health (large files, secrets, node version, lockfile)
  doctor            Diagnose common local setup problems
  docs              Copy starter docs templates (README, CONTRIBUTING, SECURITY, CHANGELOG)

Options:
  -h, --help        Show this help
  -v, --version     Show version
`;

function argValue(args, names, fallback) {
  for (const name of names) {
    const idx = args.indexOf(name);
    if (idx !== -1 && args[idx + 1]) return args[idx + 1];
  }
  return fallback;
}

function walk(dir, maxDepth = 4, depth = 0, skip = new Set(['node_modules', '.git', '.dkit'])) {
  const out = [];
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (skip.has(entry.name)) continue;
    const full = join(dir, entry.name);
    out.push(full);
    if (entry.isDirectory() && depth < maxDepth) {
      out.push(...walk(full, maxDepth, depth + 1, skip));
    }
  }
  return out;
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function readText(file) {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return '';
  }
}

function parseEnvKeys(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => line.split('=')[0].trim())
    .filter(Boolean);
}

function color(ok) {
  return ok ? '✓' : '✗';
}

export async function run(args) {
  const cmd = args[0] || 'help';
  const rest = args.slice(1);
  const cwd = resolve(argValue(rest, ['--cwd'], process.cwd()));

  if (cmd === '-h' || cmd === '--help' || cmd === 'help') {
    console.log(HELP);
    return;
  }
  if (cmd === '-v' || cmd === '--version' || cmd === 'version') {
    console.log(VERSION);
    return;
  }

  if (cmd === 'readme') {
    return cmdReadme(rest, cwd);
  }
  if (cmd === 'env') {
    return cmdEnv(cwd);
  }
  if (cmd === 'health') {
    return cmdHealth(cwd);
  }
  if (cmd === 'doctor') {
    return cmdDoctor(cwd);
  }
  if (cmd === 'docs') {
    return cmdDocs(cwd);
  }

  console.error(`Unknown command: ${cmd}`);
  console.log(HELP);
  process.exitCode = 1;
}

export function cmdReadme(args, cwd) {
  const pkg = readJson(join(cwd, 'package.json'));
  const write = !args.includes('--stdout');
  const outFile = join(cwd, 'README.md');
  const name = pkg?.name || basename(cwd);
  const description = pkg?.description || 'A short description of this project.';
  const node = pkg?.engines?.node ? `Node ${pkg.engines.node}` : 'Node.js';

  let files = [];
  try {
    files = readdirSync(cwd).filter((f) => f !== 'node_modules' && f !== '.git');
  } catch {}

  const scripts = pkg?.scripts || {};
  const uniqueScripts = Object.entries(scripts).filter(([k]) => k !== 'test' || !!scripts.test);
  const scriptLines = uniqueScripts.length
    ? uniqueScripts.map(([k, v]) => `- \`npm run ${k}\` — ${v}`).join('\n')
    : '- `npm test` — run tests';

  const content = `# ${name}

${description}

## Install

\`\`\`bash
npm install
\`\`\`

## Usage

\`\`\`bash
node bin/dkit.js --help
\`\`\`

## Scripts

${scriptLines}

## Requirements

- ${node}

## License

${pkg?.license || 'MIT'}
`;

  if (write) {
    writeFileSync(outFile, content);
    console.log(`✓ Wrote ${outFile}`);
    console.log(`  Files found: ${files.join(', ') || '(none)'}`);
  } else {
    console.log(content);
  }
}

export function cmdEnv(cwd) {
  const envFile = join(cwd, '.env');
  const exampleFile = join(cwd, '.env.example');
  const envExists = existsSync(envFile);
  const exampleExists = existsSync(exampleFile);

  if (!envExists && !exampleExists) {
    console.log('✗ No .env or .env.example found in this project.');
    console.log('  Tip: create .env.example documenting the required keys.');
    process.exitCode = 1;
    return { ok: false, missing: [] };
  }

  const envKeys = envExists ? parseEnvKeys(readText(envFile)) : [];
  const exampleKeys = exampleExists ? parseEnvKeys(readText(exampleFile)) : [];

  const missing = exampleKeys.filter((k) => !envKeys.includes(k));
  const extra = envKeys.filter((k) => !exampleKeys.includes(k));

  console.log(`✓ .env keys: ${envKeys.length}`);
  console.log(`✓ .env.example keys: ${exampleKeys.length}`);
  if (missing.length) {
    console.log(`\n✗ Missing in .env (${missing.length}):`);
    for (const k of missing) console.log('  - ' + k);
    process.exitCode = 1;
  } else if (exampleKeys.length) {
    console.log('\n✓ All .env.example keys are present in .env');
  }
  if (extra.length) {
    console.log(`\n! Extra in .env (${extra.length}):`);
    for (const k of extra) console.log('  - ' + k);
  }
  return { ok: missing.length === 0, missing };
}

export function cmdHealth(cwd) {
  const issues = [];
  const pkg = readJson(join(cwd, 'package.json'));

  if (!pkg) {
    issues.push('No package.json found in this directory.');
  } else {
    if (!pkg.name) issues.push('package.json is missing "name".');
    if (!pkg.version) issues.push('package.json is missing "version".');
  }

  const lock = ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock'].filter((f) => existsSync(join(cwd, f)));
  if (!lock.length) issues.push('No lockfile found (package-lock.json / pnpm-lock.yaml / yarn.lock).');

  const secrets = [/sk-[A-Za-z0-9]{20,}/, /AKIA[0-9A-Z]{16}/, /ghp_[A-Za-z0-9]{36}/];
  const files = walk(cwd);
  let largeFiles = 0;
  let secretHits = [];
  for (const f of files) {
    let st;
    try {
      st = statSync(f);
    } catch {
      continue;
    }
    if (st.isFile() && st.size > 5 * 1024 * 1024) largeFiles++;
    if (st.isFile() && st.size < 512 * 1024) {
      const text = readText(f);
      for (const re of secrets) {
        if (re.test(text)) {
          secretHits.push(f);
          break;
        }
      }
    }
  }
  if (largeFiles) issues.push(`${largeFiles} file(s) larger than 5 MB — consider Git LFS or ignoring them.`);
  for (const f of secretHits) issues.push(`Possible secret leak in ${f}`);

  console.log('dkit health');
  console.log('-----------');
  if (!issues.length) {
    console.log('✓ No issues found.');
  } else {
    for (const issue of issues) console.log('! ' + issue);
    process.exitCode = 1;
  }
  return { ok: issues.length === 0, issues };
}

export function cmdDoctor(cwd) {
  const findings = [];
  const nodeVersion = Number(process.versions.node.split('.')[0]);
  const pkg = readJson(join(cwd, 'package.json'));

  if (nodeVersion < 18) findings.push(`Node ${process.versions.node} detected — Node >= 18 recommended.`);
  else console.log(`✓ Node ${process.versions.node}`);

  if (pkg?.engines?.node) {
    console.log(`✓ package.json declares engines.node: ${pkg.engines.node}`);
  } else {
    findings.push('package.json does not declare "engines.node".');
  }

  if (existsSync(join(cwd, '.git'))) console.log('✓ Git repository detected');
  else findings.push('Not a git repository (no .git directory).');

  if (existsSync(join(cwd, '.gitignore'))) console.log('✓ .gitignore present');
  else findings.push('.gitignore is missing — you may commit node_modules or secrets.');

  if (findings.length) {
    console.log('\nFindings:');
    for (const finding of findings) console.log('! ' + finding);
    process.exitCode = 1;
  } else {
    console.log('\n✓ Setup looks healthy.');
  }
  return { ok: findings.length === 0, findings };
}

const TEMPLATES = {
  'README.md': '# Project Name\n\nShort description.\n',
  'CONTRIBUTING.md': '# Contributing\n\n1. Fork the repo\n2. Create a branch\n3. Open a pull request\n',
  'SECURITY.md': '# Security Policy\n\nReport vulnerabilities privately to the maintainers.\n',
  'CHANGELOG.md': '# Changelog\n\n## 1.0.0\n- Initial release\n',
};

export function cmdDocs(cwd) {
  const dir = join(cwd, 'docs');
  mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(TEMPLATES)) {
    const file = join(dir, name);
    if (existsSync(file)) {
      console.log(`- ${file} (already exists, skipped)`);
    } else {
      writeFileSync(file, content);
      console.log(`✓ Wrote ${file}`);
    }
  }
  return { ok: true };
}
