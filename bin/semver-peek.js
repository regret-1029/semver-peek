#!/usr/bin/env node
'use strict';
const fs = require('fs');
const { parse, compare, sort, bump, satisfies, explain } = require('../src/semver');

const HELP = `semver-peek — inspect, compare and range-check semantic versions (zero deps)

Usage:
  semver-peek <version>                 explain one version
  semver-peek <a> <b> [...]             sort versions (ascending)
  semver-peek satisfies <ver> <range>   exit 0 if satisfied, 1 if not
  semver-peek bump <ver> <major|minor|patch|prerelease>
  semver-peek compare <a> <b>           print -1 | 0 | 1
  cat versions.txt | semver-peek        sort versions from stdin (one per line)

Ranges: exact, ^1.2.3, ~1.2, >=1.2.3 <2.0.0, 1.2.x, 1.x, *, 1.2.3 - 2.3.4, a || b
Options: --json   machine-readable output
         --check  with a version/range: exit 1 when invalid / unsatisfied
         -h, --help`;

function main(argv) {
  const json = argv.includes('--json');
  const args = argv.filter((a) => a !== '--json' && a !== '--check');
  const out = (obj, text) => console.log(json ? JSON.stringify(obj, null, 2) : text);

  if (args.includes('-h') || args.includes('--help')) { console.log(HELP); return 0; }

  if (!args.length) {
    if (process.stdin.isTTY) { console.log(HELP); return 0; }
    const lines = fs.readFileSync(0, 'utf8').split(/\s+/).filter(Boolean);
    const bad = lines.filter((l) => !parse(l));
    if (bad.length) { console.error(`invalid version(s): ${bad.join(', ')}`); return 1; }
    const sorted = sort(lines);
    out({ sorted }, sorted.join('\n'));
    return 0;
  }
  const [cmd, ...rest] = args;
  if (cmd === 'satisfies') {
    if (rest.length !== 2) { console.error('usage: semver-peek satisfies <version> <range>'); return 2; }
    const ok = satisfies(rest[0], rest[1]);
    out({ version: rest[0], range: rest[1], satisfies: ok },
      `${rest[0]} ${ok ? 'satisfies' : 'does NOT satisfy'} ${rest[1]}`);
    return ok ? 0 : 1;
  }
  if (cmd === 'bump') {
    try { const v = bump(rest[0], rest[1]); out({ from: rest[0], bump: rest[1], version: v }, v); return 0; }
    catch (e) { console.error(e.message); return 1; }
  }
  if (cmd === 'compare') {
    try { const r = compare(rest[0], rest[1]); out({ a: rest[0], b: rest[1], compare: r }, String(r)); return 0; }
    catch (e) { console.error(e.message); return 1; }
  }
  if (args.length === 1) {
    const e = explain(args[0]);
    if (!e) { console.error(`invalid semver: ${args[0]}`); return 1; }
    const lines = [
      `version     ${e.version}`,
      `major       ${e.major}`,
      `minor       ${e.minor}`,
      `patch       ${e.patch}`,
      `prerelease  ${e.prerelease.length ? e.prerelease.join('.') : '(none)'}`,
      `build       ${e.build.length ? e.build.join('.') : '(none)'}`,
      ...e.notes.map((n) => `note        ${n}`),
    ];
    out(e, lines.join('\n'));
    return 0;
  }
  const bad = args.filter((a) => !parse(a));
  if (bad.length) { console.error(`invalid version(s): ${bad.join(', ')}`); return 1; }
  const sorted = sort(args);
  out({ sorted }, sorted.join('\n'));
  return 0;
}
process.exit(main(process.argv.slice(2)));
