# dkit

**The developer's kitchen** — a zero-dependency CLI that keeps your project tidy.

It covers the four things developers lose the most time on: missing docs, missing
environment variables, project health, and "why doesn't my setup work" checks.

## Quick start

```bash
npx @nishant_saraswat/dkit --help
```

Or install globally:

```bash
npm install -g @nishant_saraswat/dkit
npx @nishant_saraswat/dkit health
```

## Commands

### `dkit readme`

Generate a `README.md` skeleton by scanning `package.json` and the project folder.

```bash
dkit readme            # writes ./README.md
dkit readme --stdout   # print to stdout instead
```

### `dkit env`

Compare `.env` against `.env.example` and report missing keys.

```bash
$ dkit env
✓ .env keys: 3
✓ .env.example keys: 5

✗ Missing in .env (2):
  - DATABASE_URL
  - JWT_SECRET
```

### `dkit health`

Check project health: `package.json` basics, lockfile presence, files larger
than 5 MB, and likely leaked secrets (`sk-…`, `AKIA…`, `ghp_…`).

```bash
$ npx @nishant_saraswat/dkit health
dkit health
-----------
! Possible secret leak in src/config.js
```

### `dkit doctor`

Diagnose common local setup problems: Node version, `engines.node`,
`.git` repository, `.gitignore`.

```bash
$ dkit doctor
✓ Node v22.0.0
✓ package.json declares engines.node: >=18
✓ Git repository detected
✓ .gitignore present

✓ Setup looks healthy.
```

### `dkit docs`

Copy starter documentation templates into `docs/`:
`README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`.

```bash
dkit docs
```

## Options

| Option | Description |
| --- | --- |
| `-h, --help` | Show help |
| `-v, --version` | Show version |
| `--cwd <dir>` | Run against another directory |
| `--stdout` | (`readme`) print instead of writing |

## Requirements

- Node.js >= 18
- No dependencies

## Development

```bash
npm test
```

## License

MIT
