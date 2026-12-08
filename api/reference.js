// Resolve public metadata from a fixed YouTube endpoint. The recording stays on YouTube.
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
  const endpoint = new URL('https://www.youtube.com/oembed');
  endpoint.searchParams.set('url', 'https://www.youtube.com/watch?v=' + id);
  endpoint.searchParams.set('format', 'json');
  try {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(6500) });
    if (!response.ok) throw new Error('Reference unavailable');
    const data = await response.json();
    if (typeof data.title !== 'string' || !data.title.trim()) throw new Error('Title unavailable');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.end(JSON.stringify({ title: data.title, author: data.author_name || '' }));
  } catch {
    res.statusCode = 502;
    res.end(JSON.stringify({ error: 'YouTube could not supply the title. You can still enter the words below.' }));
  }
};
