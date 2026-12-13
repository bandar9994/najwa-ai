// Najwa AI — © 2026 Bandar Altariqi. All rights reserved.
// Licensed under the Najwa AI License (see LICENSE): non-commercial use only;
// keep the Najwa AI name and the "Najwa AI by Bandar Altariqi" credit; no rebranding.

// A new release of an app goes out only when the app changed: pushes that
// change only the website, docs, store pictures, the README's pictures or the
// demo video build nothing, and each app skips the others' own files.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const wf = (name) => fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', name), 'utf8');
// The paths-ignore list under a trigger ('push' or 'pull_request').
function ignored(text, trigger) {
  const at = text.indexOf(`\n  ${trigger}:\n`);
  assert.ok(at >= 0, `${trigger} trigger`);
  const rest = text.slice(at + trigger.length + 5);
  const block = rest.slice(0, rest.search(/\n  [a-z_]+:\n|\njobs:/));
  return [...block.matchAll(/^\s+- '([^']+)'$/gm)].map((m) => m[1]);
}

const NOT_THE_APP = ['site/**', 'docs/**', 'fastlane/**', 'README.md', 'PRIVACY.md', 'scripts/readme-images/**', 'scripts/demo-video/**'];

for (const [file, own] of [['android.yml', ['ios/**', 'main.js', 'preload.js']], ['ios.yml', ['android/**', 'main.js', 'preload.js']], ['build.yml', ['android/**', 'ios/**']]]) {
  test(`${file}: no build when only files outside the app changed`, () => {
    for (const trigger of ['push', 'pull_request']) {
      const list = ignored(wf(file), trigger);
      for (const p of [...NOT_THE_APP, ...own]) assert.ok(list.includes(p), `${file} ${trigger} skips ${p}`);
      // The notices ship inside every app, so changing them is a change to the app.
      assert.ok(!list.some((p) => p.includes('*.md') || p === 'THIRD-PARTY-NOTICES.md'), `${file} ${trigger} still builds for THIRD-PARTY-NOTICES.md`);
      assert.ok(!list.some((p) => /^(src|renderer|mobile|native)\//.test(p)), `${file} ${trigger} builds for the app's code`);
    }
  });
}
