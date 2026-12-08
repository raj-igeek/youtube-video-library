const { getCaptions } = require('../lib/youtube-captions');

async function getMetadata(id) {
  const endpoint = new URL('https://www.youtube.com/oembed');
  endpoint.searchParams.set('url', 'https://www.youtube.com/watch?v=' + id);
  endpoint.searchParams.set('format', 'json');
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(6500) });
  if (!response.ok) throw new Error('Reference unavailable');
  const data = await response.json();
  return { title: data.title || '', author: data.author_name || '' };
}

module.exports = async function reference(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.statusCode = 405;
    return res.end(JSON.stringify({ error: 'Use GET.' }));
  }
  const id = new URL(req.url, 'http://localhost').searchParams.get('id') || '';
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) {
    res.statusCode = 400;
    return res.end(JSON.stringify({ error: 'Enter a valid YouTube video link.' }));
  }
  const [metadata, captions] = await Promise.all([
    getMetadata(id).catch(() => ({ title: '', author: '' })),
    getCaptions(id).catch(() => ({ status: 'unavailable' }))
  ]);
  if (!metadata.title && captions.status !== 'available') {
    res.statusCode = 502;
  }
  res.setHeader('Cache-Control', captions.status === 'available' ? 'private, max-age=300' : 'no-store');
  res.end(JSON.stringify({ ...metadata, captions }));
};
