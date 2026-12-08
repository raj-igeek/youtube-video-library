const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

if (fs.existsSync(path.join(__dirname, '.env'))) {
  if (typeof process.loadEnvFile !== 'function') throw new Error('Loading .env requires Node.js 20.12 or later.');
  process.loadEnvFile(path.join(__dirname, '.env'));
}
const videos = require('./api/videos');
const pages = new Map([
  ['/', 'index.html'], ['/app.js', 'app.js'], ['/prism.js', 'prism.js'], ['/style.css', 'style.css']
]);
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
http.createServer((req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname;
  if (name === '/api/videos') return videos(req, res);
  const file = pages.get(name);
  if (!file) {
    res.writeHead(404).end('Not found');
    return;
  }
  const stream = fs.createReadStream(path.join(__dirname, 'public', file));
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  stream.on('error', () => res.writeHead(404).end('File unavailable')).pipe(res);
}).listen(process.env.PORT || 3000, () => console.log('Video Library running on port', process.env.PORT || 3000));
