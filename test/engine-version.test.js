// Najwa AI — © 2026 Bandar Altariqi. All rights reserved.
// Licensed under the Najwa AI License (see LICENSE): non-commercial use only;
// keep the Najwa AI name and the "Najwa AI by Bandar Altariqi" credit; no rebranding.

// The phones' engine: Android builds llama.cpp from source
// (android/app/src/main/cpp/CMakeLists.txt) and the iPhone uses llama.cpp's
// own build of the same release (native/llama/Package.swift). Both must be
// the same release, or a model could work on one phone and not the other.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('Android and iPhone use the same llama.cpp release, one that loads files without their MTP layer', () => {
  const android = /set\(LLAMA_CPP_TAG b(\d+) /.exec(read('android/app/src/main/cpp/CMakeLists.txt'));
  const swift = read('native/llama/Package.swift');
  const ios = /releases\/download\/b(\d+)\/llama-b(\d+)-xcframework\.zip"/.exec(swift);
  assert.ok(android && ios, 'both pins found');
  assert.strictEqual(ios[1], ios[2]);
  assert.strictEqual(android[1], ios[1], 'same release on Android and iPhone');
  // b11675 and later load a Qwen 3.5 file whose extra prediction (MTP) layer was
  // left out (e.g. "abliterated" versions); b11170 stopped at "blk.32… not found".
  assert.ok(Number(android[1]) >= 11675, `b${android[1]} is older than b11675`);
  assert.match(swift, /checksum: "[0-9a-f]{64}"/);
});

test('a file with a part missing says so, instead of blaming another app', () => {
  const src = read('native/llama/engine/balimda_engine.cpp');
  const missing = src.indexOf('has("tensor \'") && has("\' not found")');
  const otherApp = src.indexOf('It was probably made for another app');
  assert.ok(missing > 0 && otherApp > missing, 'checked before the general "another app" message');
  assert.match(src, /Part of this model is missing from the file, so it can't run\./);
});
