const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

if (fs.existsSync(path.join(__dirname, '.env'))) {
  if (typeof process.loadEnvFile !== 'function') throw new Error('Loading .env requires Node.js 20.12 or later.');
  process.loadEnvFile(path.join(__dirname, '.env'));
}
const videos = require('./api/videos');
const reference = require('./api/reference');
const pages = new Map([['/', 'index.html'], ['/clone', 'clone.html'], ['/clone/', 'clone.html']]);
const assets = new Set([
  'app.js', 'style.css', 'theme.js', 'prism.js', 'clone.mjs', 'clone.css', 'chant-worker.mjs',
  'mantra-reference.mjs', 'voice-engine/espeak-ng.js', 'voice-engine/espeak-ng.data',
  'voice-engine/COPYING', 'voice-engine/README.md'
]);
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript' };
http.createServer((req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname;
  if (name === '/api/videos') return videos(req, res);
  if (name === '/api/reference') return reference(req, res);
  const file = pages.get(name) || name.slice(1);
  if (!pages.has(name) && !assets.has(file)) {
    res.writeHead(404).end('Not found');
    return;
  }
  const stream = fs.createReadStream(path.join(__dirname, 'public', file));
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  stream.on('error', () => res.writeHead(404).end('File unavailable')).pipe(res);
}).listen(process.env.PORT || 3000, () => console.log('Video Library running on port', process.env.PORT || 3000));
