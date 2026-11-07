#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const browserDir = join(root, 'dist', 'AngularSpecKitTemplate', 'browser');
const args = new Set(process.argv.slice(2));
const supported = new Set(['--preview', '--dry-run', '--skip-build', '--help', '-h']);

for (const arg of args) {
  if (!supported.has(arg)) {
    console.error(`Unknown option: ${arg}. Run with --help for usage.`);
    process.exit(1);
  }
}

if (args.has('--help') || args.has('-h')) {
  console.log(`Usage: node scripts/deploy.mjs [--preview | --dry-run] [--skip-build]

Default       Build production assets and deploy to Cloudflare Workers.
--preview     Build and upload a version without changing production traffic.
--dry-run     Build and validate locally without uploading or requiring login.
--skip-build  Use the existing production build instead of rebuilding.

Authenticate with: npx wrangler login
CI: set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID.`);
  process.exit(0);
}

const preview = args.has('--preview');
const dryRun = args.has('--dry-run');
if (preview && dryRun) {
  console.error('--preview and --dry-run cannot be combined. No build or upload was started.');
  process.exit(1);
}

function run(relativeCli, cliArgs) {
  const cli = join(root, 'node_modules', ...relativeCli);
  if (!existsSync(cli)) {
    console.error(`Missing local CLI: ${cli}. Run npm ci first.`);
    process.exit(1);
  }

  console.log(`\n> node ${relativeCli.join('/')} ${cliArgs.join(' ')}`);
  const result = spawnSync(process.execPath, [cli, ...cliArgs], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
  });
  if (result.error) {
    console.error(`Could not start command: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`Command failed (${result.signal ?? `exit ${result.status}`}).`);
    process.exit(result.status ?? 1);
  }
}

if (!args.has('--skip-build')) {
  console.log('\n=== Building Angular app (production) ===');
  run(['@angular', 'cli', 'bin', 'ng.js'], ['build', '--configuration', 'production']);
}

if (!existsSync(join(browserDir, 'index.html'))) {
  console.error(`Build output missing: ${join(browserDir, 'index.html')}. Run npm run build first.`);
  process.exit(1);
}

const action = dryRun
  ? 'Validating locally (no upload)'
  : preview
    ? 'Uploading preview version'
    : 'Deploying to Cloudflare Workers';
console.log(`\n=== ${action} ===`);
run(
  ['wrangler', 'bin', 'wrangler.js'],
  [
    ...(preview ? ['versions', 'upload'] : ['deploy']),
    '--config',
    join(root, 'wrangler.toml'),
    ...(dryRun ? ['--dry-run'] : []),
  ]
);

const outcome = dryRun
  ? 'Dry run complete. Nothing was uploaded.'
  : preview
    ? 'Preview version uploaded. Production traffic unchanged.'
    : 'Deployment complete.';
console.log(`\n${outcome}`);
