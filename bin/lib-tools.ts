#!/usr/bin/env bun
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

interface Config {
  /** `tsc -p` targets */
  tsc: string[];
  /** pkg.pr.new `--template` dir */
  previewTemplate?: string;
}

interface PackageJson {
  version: string;
  scripts?: Record<string, string>;
  'lib-tools'?: Partial<Config>;
}

const cwd = process.cwd();
const isCI = !!process.env.CI;
const pkg: PackageJson = await Bun.file(join(cwd, 'package.json')).json();
const config: Config = { tsc: ['.'], ...pkg['lib-tools'] };

const fail = (msg: string): never => {
  console.error(msg);
  process.exit(1);
};

const run = (label: string, cmd: string[]): void => {
  console.log(isCI ? `::group::${label}` : `\n▶ ${label}`);
  const { exitCode } = Bun.spawnSync(cmd, { cwd, stdio: ['inherit', 'inherit', 'inherit'] });
  if (isCI) console.log('::endgroup::');
  if (exitCode !== 0) fail(`✖ ${label} failed (exit ${exitCode})`);
};

// Aux tools are lib-tools deps, so their bins aren't linked into the consumer's node_modules/.bin
const binPath = (name: string, bin = name): string => {
  // `<name>/package.json` may not be exported (e.g. publint); fall back to entry, walk up to pkg root
  try {
    const p = Bun.resolveSync(`${name}/package.json`, import.meta.dir);
    return binFrom(dirname(p), require(p), name, bin);
  } catch {}
  let dir = dirname(Bun.resolveSync(name, import.meta.dir));
  while (true) {
    const p = join(dir, 'package.json');
    if (existsSync(p)) {
      const pkgJson = require(p);
      if (pkgJson.name === name) return binFrom(dir, pkgJson, name, bin);
    }
    const parent = dirname(dir);
    if (parent === dir) return fail(`Can't locate package root for ${name}`);
    dir = parent;
  }
};

const binFrom = (
  dir: string,
  { bin: bins }: { bin?: string | Record<string, string> },
  name: string,
  bin: string,
): string => {
  const rel = typeof bins === 'string' ? bins : bins?.[bin];
  if (!rel) return fail(`No bin "${bin}" in ${name}`);
  return join(dir, rel);
};

const runBin = (label: string, name: string, args: string[], bin?: string): void =>
  run(label, [process.execPath, binPath(name, bin), ...args]);

const script = (name: string, args: string[] = []): void => {
  if (pkg.scripts?.[name]) run(`${name} ${args.join(' ')}`.trim(), ['bun', 'run', name, ...args]);
};

const commands: Record<string, (args: string[]) => void> = {
  /** Full check suite; `--ci` (or $CI) switches to non-mutating, annotated variants */
  check: args => {
    const ci = isCI || args.includes('--ci');
    script('fmt', ci ? ['--check'] : []);
    script('lint', ci ? ['--format=github'] : []);
    for (const p of config.tsc) run(`tsc -p ${p}`, ['bun', 'x', 'tsc', '-p', p]);
    script('build');
    script('test');
    commands.attw!([]);
    commands.publint!([]);
    if (!ci) script('docs');
  },
  attw: args => runBin('attw', '@arethetypeswrong/cli', ['--pack', '.', ...args], 'attw'),
  publint: args => runBin('publint', 'publint', args),
  preview: args => {
    const tpl = config.previewTemplate ? [`--template=${config.previewTemplate}`] : [];
    runBin('pkg.pr.new', 'pkg-pr-new', [
      'publish',
      '--packageManager=bun,npm,pnpm',
      '--bun',
      ...tpl,
      ...args,
    ]);
  },
  /** Guards `npm publish`: ref must be a tag matching package.json version */
  'verify-release-tag': () => {
    const { GITHUB_REF_TYPE: type, GITHUB_REF_NAME: name } = process.env;
    if (type !== 'tag') {
      fail(`Refusing to publish from ${type} '${name}'; publish only from a release tag.`);
    }
    if (name !== `v${pkg.version}` && name !== pkg.version) {
      fail(`Tag '${name}' does not match package.json version '${pkg.version}'.`);
    }
    console.log(`✔ Tag '${name}' matches version ${pkg.version}`);
  },
};

const [cmd, ...rest] = process.argv.slice(2);
const handler = cmd ? commands[cmd] : undefined;
if (!handler) fail(`Usage: lib-tools <${Object.keys(commands).join('|')}> [args]`);
handler!(rest);
