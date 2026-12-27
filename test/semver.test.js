'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parse, valid, compare, sort, bump, satisfies } = require('../src/semver');

test('parse full version with prerelease and build', () => {
  const p = parse('v1.2.3-rc.1+build.5');
  assert.deepEqual([p.major, p.minor, p.patch], [1, 2, 3]);
  assert.deepEqual(p.prerelease, ['rc', '1']);
  assert.deepEqual(p.build, ['build', '5']);
  assert.equal(p.version, '1.2.3-rc.1+build.5');
});
test('invalid versions rejected', () => {
  for (const s of ['1.2', '01.2.3', '1.2.3-', 'a.b.c', '', '1.2.3.4', '1.02.3']) {
    assert.equal(parse(s), null, s);
    assert.equal(valid(s), null, s);
  }
});
test('semver.org precedence chain', () => {
  const chain = ['1.0.0-alpha', '1.0.0-alpha.1', '1.0.0-alpha.beta', '1.0.0-beta',
    '1.0.0-beta.2', '1.0.0-beta.11', '1.0.0-rc.1', '1.0.0'];
  assert.deepEqual(sort([...chain].reverse()), chain);
  for (let i = 0; i + 1 < chain.length; i++) assert.equal(compare(chain[i], chain[i + 1]), -1);
});
test('build metadata ignored for precedence', () => {
  assert.equal(compare('1.0.0+build1', '1.0.0+build2'), 0);
  assert.equal(compare('1.0.0-rc.1+99', '1.0.0'), -1);
});
test('numeric identifiers compare numerically, numeric < alphanumeric', () => {
  assert.equal(compare('1.0.0-2', '1.0.0-10'), -1);
  assert.equal(compare('1.0.0-1', '1.0.0-alpha'), -1);
});
test('bump', () => {
  assert.equal(bump('1.2.3', 'major'), '2.0.0');
  assert.equal(bump('1.2.3', 'minor'), '1.3.0');
  assert.equal(bump('1.2.3', 'patch'), '1.2.4');
  assert.equal(bump('1.2.3', 'prerelease'), '1.2.4-0');
  assert.equal(bump('1.2.3-rc.1', 'prerelease'), '1.2.3-rc.2');
  assert.equal(bump('1.2.3-rc', 'prerelease'), '1.2.3-rc.0');
  assert.throws(() => bump('1.2', 'patch'));
});
test('caret ranges incl 0.x pinning', () => {
  assert.ok(satisfies('1.9.0', '^1.2.3'));
  assert.ok(!satisfies('2.0.0', '^1.2.3'));
  assert.ok(!satisfies('1.2.2', '^1.2.3'));
  assert.ok(satisfies('0.2.9', '^0.2.3'));
  assert.ok(!satisfies('0.3.0', '^0.2.3'));
  assert.ok(satisfies('0.0.3', '^0.0.3'));
  assert.ok(!satisfies('0.0.4', '^0.0.3'));
});
test('tilde and x ranges', () => {
  assert.ok(satisfies('1.2.9', '~1.2.3'));
  assert.ok(!satisfies('1.3.0', '~1.2.3'));
  assert.ok(satisfies('1.9.9', '~1'));
  assert.ok(satisfies('1.2.7', '1.2.x'));
  assert.ok(!satisfies('1.3.0', '1.2.x'));
  assert.ok(satisfies('1.99.0', '1.x'));
  assert.ok(satisfies('9.9.9', '*'));
});
test('comparator sets, OR, hyphen', () => {
  assert.ok(satisfies('1.5.0', '>=1.2.3 <2.0.0'));
  assert.ok(!satisfies('2.0.0', '>=1.2.3 <2.0.0'));
  assert.ok(satisfies('3.0.0', '^1.0.0 || ^3.0.0'));
  assert.ok(satisfies('1.5.0', '1.2.3 - 2.3.4'));
  assert.ok(satisfies('2.3.4', '1.2.3 - 2.3.4'));
  assert.ok(!satisfies('2.3.5', '1.2.3 - 2.3.4'));
  assert.ok(satisfies('2.9.9', '1.2 - 2'));
  assert.ok(!satisfies('3.0.0', '1.2 - 2'));
});
test('partial comparators follow npm semantics', () => {
  assert.ok(satisfies('1.3.0', '>1.2'));
  assert.ok(!satisfies('1.2.9', '>1.2'));
  assert.ok(satisfies('1.2.9', '<=1.2'));
  assert.ok(!satisfies('1.3.0', '<=1.2'));
});
test('prerelease range rule (npm)', () => {
  assert.ok(!satisfies('1.2.3-beta', '^1.2.0'));       // excluded
  assert.ok(satisfies('1.2.3-beta', '>=1.2.3-alpha <2.0.0')); // same tuple named
  assert.ok(!satisfies('1.2.4-beta', '>=1.2.3-alpha <2.0.0'));
  assert.ok(satisfies('1.2.3', '>=1.2.3-alpha <2.0.0'));
});
test('invalid range/version never satisfies', () => {
  assert.equal(satisfies('1.2.3', 'banana'), false);
  assert.equal(satisfies('banana', '*'), false);
  assert.equal(satisfies('1.2.3', ''), false);
});
