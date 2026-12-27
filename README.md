# semver-peek

Zero-dependency Node CLI to inspect, sort, bump and range-check
[Semantic Versioning 2.0.0](https://semver.org) versions — the questions
that come up when a dependency range surprises you: *does `0.3.0` satisfy
`^0.2.3`?* (no — caret pins the minor on `0.x`), *is `1.0.0-rc.1` newer
than `1.0.0`?* (no), *why didn't `^1.2.0` match `1.2.3-beta`?*
(prereleases are excluded unless a comparator names the same tuple).

## Usage

```sh
node bin/semver-peek.js v1.2.3-rc.1+build.5   # explain one version
node bin/semver-peek.js 1.10.0 1.9.0 1.0.0    # sort (numeric, not lexical)
cat versions.txt | node bin/semver-peek.js    # sort from stdin
node bin/semver-peek.js satisfies 1.9.0 '^1.2.3'   # exit 0 / 1, CI-friendly
node bin/semver-peek.js bump 1.2.3 minor      # 1.3.0
node bin/semver-peek.js compare 1.0.0-rc.1 1.0.0   # -1
node bin/semver-peek.js satisfies 0.3.0 '^0.2.3' --json
```

Example output:

```
$ semver-peek v1.2.3-rc.1+build.5
version     1.2.3-rc.1+build.5
major       1
minor       2
patch       3
prerelease  rc.1
build       build.5
note        prerelease: lower precedence than the release; ranges exclude it
            unless a comparator names the same tuple with a prerelease
note        build metadata: ignored for precedence
```

## Ranges supported

Exact (`1.2.3`), caret (`^1.2.3`, `^0.2.3`, `^0.0.3`), tilde (`~1.2.3`,
`~1.2`, `~1`), comparators (`>=1.2.3 <2.0.0`, partials follow npm
semantics: `>1.2` means `>=1.3.0`), x-ranges (`1.2.x`, `1.x`, `*`),
hyphen ranges (`1.2.3 - 2.3.4`, `1.2 - 2`), and `||` unions.
Prerelease handling follows npm: a prerelease version only satisfies a
branch when some comparator in that branch shares its
`[major, minor, patch]` tuple and carries a prerelease.

Precedence implements semver.org §11 exactly (numeric identifiers compare
numerically and below alphanumeric ones; a shorter prerelease set is lower
when it is a prefix; build metadata is ignored). The spec's own precedence
chain is in the test suite.

## As a library

```js
const { parse, compare, sort, bump, satisfies } = require('./src/semver');
satisfies('1.9.0', '^1.2.3'); // true
sort(['1.10.0', '1.9.0']);    // ['1.9.0', '1.10.0']
```

## Tests

```sh
npm test   # node --test, 12 tests, zero dependencies
```

Node ≥ 18. MIT license.
