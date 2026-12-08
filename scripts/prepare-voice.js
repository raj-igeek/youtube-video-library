const fs = require('node:fs');
const path = require('node:path');

const source = path.dirname(require.resolve('@echogarden/espeak-ng-emscripten'));
const destination = path.join(__dirname, '../public/voice-engine');
fs.mkdirSync(destination, { recursive: true });
for (const file of ['espeak-ng.js', 'espeak-ng.data', 'COPYING', 'README.md']) {
  fs.copyFileSync(path.join(source, file), path.join(destination, file));
}
