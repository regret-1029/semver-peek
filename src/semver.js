'use strict';
// Zero-dependency SemVer 2.0.0 parse / compare / range check.
// Ranges: exact, ^, ~, >= <= > < =, x-ranges (1.2.x, 1.x, *),
// space = AND, || = OR, hyphen ranges (1.2.3 - 2.3.4).
const RE = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

function parse(input) {
  if (typeof input !== 'string') return null;
  const m = RE.exec(input.trim());
  if (!m) return null;
  return {
    raw: input.trim(),
    major: +m[1], minor: +m[2], patch: +m[3],
    prerelease: m[4] ? m[4].split('.') : [],
    build: m[5] ? m[5].split('.') : [],
    version: `${m[1]}.${m[2]}.${m[3]}${m[4] ? '-' + m[4] : ''}${m[5] ? '+' + m[5] : ''}`,
  };
}
function valid(input) { const p = parse(input); return p ? p.version : null; }

// Precedence per semver.org §11; build metadata ignored.
function compare(a, b) {
  const x = typeof a === 'string' ? parse(a) : a;
  const y = typeof b === 'string' ? parse(b) : b;
  if (!x || !y) throw new TypeError(`invalid version: ${!x ? a : b}`);
  for (const k of ['major', 'minor', 'patch']) {
    if (x[k] !== y[k]) return x[k] < y[k] ? -1 : 1;
  }
  const px = x.prerelease, py = y.prerelease;
  if (!px.length && !py.length) return 0;
  if (!px.length) return 1;   // release > prerelease
  if (!py.length) return -1;
  for (let i = 0; i < Math.max(px.length, py.length); i++) {
    if (i >= px.length) return -1; // shorter set < longer, if prefix equal
    if (i >= py.length) return 1;
    const u = px[i], v = py[i];
    if (u === v) continue;
    const un = /^\d+$/.test(u), vn = /^\d+$/.test(v);
    if (un && vn) return +u < +v ? -1 : 1;
    if (un) return -1; // numeric < alphanumeric
    if (vn) return 1;
    return u < v ? -1 : 1;
  }
  return 0;
}
function sort(list) { return [...list].sort(compare); }
function rsort(list) { return sort(list).reverse(); }

function bump(input, kind) {
  const p = parse(input);
  if (!p) throw new TypeError(`invalid version: ${input}`);
  let { major, minor, patch } = p;
  if (kind === 'major') { major++; minor = 0; patch = 0; }
  else if (kind === 'minor') { minor++; patch = 0; }
  else if (kind === 'patch') { patch++; }
  else if (kind === 'prerelease') {
    if (!p.prerelease.length) return `${major}.${minor}.${patch + 1}-0`;
    const pre = [...p.prerelease];
    const last = pre[pre.length - 1];
    if (/^\d+$/.test(last)) pre[pre.length - 1] = String(+last + 1);
    else pre.push('0');
    return `${major}.${minor}.${patch}-${pre.join('.')}`;
  } else throw new TypeError(`unknown bump: ${kind} (major|minor|patch|prerelease)`);
  return `${major}.${minor}.${patch}`;
}

// --- ranges ---
function parsePartial(s) {
  // returns {parts:[n|null,n|null,n|null], prerelease} or null
  const m = /^v?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:-([0-9a-zA-Z-.]+))?(?:\+[0-9a-zA-Z-.]+)?$/.exec(s);
  if (!m) return null;
  const part = (v) => (v === undefined || /[xX*]/.test(v) ? null : +v);
  return { parts: [part(m[1]), part(m[2]), part(m[3])], prerelease: m[4] ? m[4].split('.') : [] };
}
function makeVer(parts, pre = []) {
  return { major: parts[0] || 0, minor: parts[1] || 0, patch: parts[2] || 0, prerelease: pre, build: [] };
}
// Expand one comparator token to primitive [op, versionObj] list; null = invalid, [] = any.
function expand(token) {
  if (token === '*' || token === 'x' || token === 'X' || token === '') return [];
  const m = /^(\^|~|>=|<=|>|<|=)?(.+)$/.exec(token);
  const op = m[1] || '';
  const p = parsePartial(m[2]);
  if (!p) return null;
  const [M, mi, pa] = p.parts;
  if (M === null) return [];
  const low = makeVer([M, mi, pa], p.prerelease);
  if (op === '^') {
    // Left-most non-zero component fixed; missing parts widen.
    let high;
    if (mi === null) high = makeVer([M + 1, 0, 0]);
    else if (pa === null) high = M > 0 ? makeVer([M + 1, 0, 0]) : makeVer([0, mi + 1, 0]);
    else if (M > 0) high = makeVer([M + 1, 0, 0]);
    else if (mi > 0) high = makeVer([0, mi + 1, 0]);
    else high = makeVer([0, 0, pa + 1]);
    return [['>=', low], ['<', high]];
  }
  if (op === '~') {
    const high = mi === null ? makeVer([M + 1, 0, 0]) : makeVer([M, mi + 1, 0]);
    return [['>=', low], ['<', high]];
  }
  if (op === '' || op === '=') {
    if (mi === null) return [['>=', makeVer([M, 0, 0])], ['<', makeVer([M + 1, 0, 0])]];
    if (pa === null) return [['>=', makeVer([M, mi, 0])], ['<', makeVer([M, mi + 1, 0])]];
    return [['=', low]];
  }
  // >= <= > < with partials: fill missing with 0; >1.2 means >=1.3.0, <=1.2 means <1.3.0 (npm semantics)
  if (op === '>' && pa === null) return [['>=', mi === null ? makeVer([M + 1, 0, 0]) : makeVer([M, mi + 1, 0])]];
  if (op === '<=' && pa === null) return [['<', mi === null ? makeVer([M + 1, 0, 0]) : makeVer([M, mi + 1, 0])]];
  if (op === '<' && pa === null) return [['<', makeVer([M, mi || 0, 0])]];
  return [[op, low]];
}
function satisfies(version, range) {
  const v = parse(version);
  if (!v || typeof range !== 'string' || !range.trim()) return false;
  return range.split('||').some((branch) => {
    branch = branch.trim();
    // hyphen range: a - b (spaces around hyphen distinguish from prerelease)
    const hy = /^(\S+)\s+-\s+(\S+)$/.exec(branch);
    let prims = [];
    if (hy) {
      const lo = parsePartial(hy[1]), hi = parsePartial(hy[2]);
      if (!lo || !hi || lo.parts[0] === null || hi.parts[0] === null) return false;
      prims.push(['>=', makeVer(lo.parts, lo.prerelease)]);
      if (hi.parts[1] === null) prims.push(['<', makeVer([hi.parts[0] + 1, 0, 0])]);
      else if (hi.parts[2] === null) prims.push(['<', makeVer([hi.parts[0], hi.parts[1] + 1, 0])]);
      else prims.push(['<=', makeVer(hi.parts, hi.prerelease)]);
    } else {
      for (const token of branch.split(/\s+/).filter(Boolean)) {
        const e = expand(token);
        if (e === null) return false;
        prims.push(...e);
      }
    }
    // npm prerelease rule: a prerelease version only satisfies if some
    // comparator in the branch shares its [major,minor,patch] and has a prerelease.
    if (v.prerelease.length) {
      const ok = prims.some(([, c]) => c.prerelease.length &&
        c.major === v.major && c.minor === v.minor && c.patch === v.patch);
      if (!ok && prims.length) return false;
    }
    return prims.every(([op, c]) => {
      const r = compare(v, c);
      return op === '>=' ? r >= 0 : op === '<=' ? r <= 0 : op === '>' ? r > 0 : op === '<' ? r < 0 : r === 0;
    });
  });
}
function explain(input) {
  const p = parse(input);
  if (!p) return null;
  const notes = [];
  if (p.major === 0) notes.push('0.x: anything may change at any time (semver §4); ^0.y.z pins minor');
  if (p.prerelease.length) notes.push('prerelease: lower precedence than the release; ranges exclude it unless a comparator names the same tuple with a prerelease');
  if (p.build.length) notes.push('build metadata: ignored for precedence');
  return { ...p, notes };
}
module.exports = { parse, valid, compare, sort, rsort, bump, satisfies, explain };
