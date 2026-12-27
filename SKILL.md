---
name: semver-peek
description: Inspect, sort, bump and range-check semantic versions locally — explain major/minor/patch/prerelease/build, test whether a version satisfies a range (^, ~, >=, x-ranges, hyphen, ||) with npm prerelease rules, and sort version lists numerically. Use when a dependency range behaves unexpectedly (0.x caret pinning, prerelease exclusion) or versions need ordering/bumping. Zero dependencies, no network.
---

# semver-peek

```sh
node bin/semver-peek.js <version>                 # explain
node bin/semver-peek.js satisfies <ver> <range>   # exit 0/1
node bin/semver-peek.js bump <ver> <major|minor|patch|prerelease>
printf '1.10.0\n1.9.0\n' | node bin/semver-peek.js  # sort stdin
```

Add `--json` for machine-readable output. Invalid versions exit 1.
Ranges follow npm semantics, including the prerelease-tuple rule.
