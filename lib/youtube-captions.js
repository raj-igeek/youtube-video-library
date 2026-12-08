// Only read the public player and caption URLs it supplies for this video.
const MAX_TEXT = 100_000;
const MAX_PAGE_BYTES = 5 * 1024 * 1024;
const MAX_TRACK_BYTES = 2 * 1024 * 1024;

async function readPublicFile(url, limit, signal, request = {}) {
  const response = await fetch(url, { ...request, signal, redirect: 'error' });
  if (!response.ok || !response.body) throw new Error('Resource unavailable');
  const reader = response.body.getReader();
  const chunks = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return Buffer.concat(chunks, bytes).toString('utf8');
      bytes += value.length;
      if (bytes > limit) {
        await reader.cancel();
        throw new RangeError('Resource exceeds limit');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
}

function embeddedObject(html, pattern) {
  const marker = pattern.exec(html);
  if (!marker) return null;
  const start = marker.index + marker[0].length;
  let depth = 0, quoted = false;
  for (let i = start; i < html.length; i++) {
    const char = html[i];
    if (quoted) {
      if (char === '\\') i++;
      else if (char === '"') quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === '{') depth++;
    else if (char === '}' && --depth === 0) return JSON.parse(html.slice(start, i + 1));
  }
  return null;
}

function eligibleTracks(renderer, id, audioLanguage) {
  const all = renderer.captionTracks || [];
  const audio = renderer.audioTracks?.[renderer.defaultAudioTrackIndex ?? 0];
  const defaultIndex = audio?.defaultCaptionTrackIndex;
  const original = audioLanguage || all.find(track => track.kind === 'asr')?.languageCode || all[defaultIndex]?.languageCode;
  const score = (track, index) =>
    (original && track.languageCode.split('-')[0] === original.split('-')[0] ? 16 : 0) +
    (track.kind === 'asr' ? 0 : 4) +
    (index === defaultIndex ? 2 : 0) +
    (audio?.captionTrackIndices?.includes(index) ? 1 : 0);
  return all.flatMap((track, index) => {
    let url;
    try { url = new URL(track.baseUrl); } catch { return []; }
    if (!['youtube.com', 'www.youtube.com'].includes(url.hostname) || url.protocol !== 'https:' ||
      url.port || url.username || url.password || url.pathname !== '/api/timedtext' ||
      url.searchParams.get('v') !== id || url.searchParams.has('tlang') || typeof track.languageCode !== 'string') return [];
    return [{ url, track, score: score(track, index) }];
  }).sort((a, b) => b.score - a.score);
}

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', lrm: '', rlm: '' };
function cleanCue(text) {
  return text.replace(/&(amp|lt|gt|quot|apos|nbsp|lrm|rlm|#\d+|#x[\da-f]+);/gi, (source, key) => {
    if (key[0] !== '#') return entities[key.toLowerCase()] ?? source;
    const code = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  }).replace(/[\[(]\s*(?:(?:(?:soft|background|instrumental|devotional)\s+)?music(?:\s+(?:playing|continues|fades))?|instrumental|applause|clapping|laughter|silence|संगीत|वाद्य संगीत|तालियाँ|તાળીઓ|સંગીત|_+)[\s♫♪]*[\])]/giu, '')
    .replace(/[♫♪]+/gu, '').replace(/\s+/gu, ' ').trim();
}

function jsonCues(body) {
  const data = JSON.parse(body);
  if (!Array.isArray(data.events)) return null;
  return data.events.flatMap(event => {
    if (!Array.isArray(event.segs)) return [];
    return [event.segs.map(part => typeof part.utf8 === 'string' ? part.utf8 : '').join('')];
  });
}

function vttCues(body, automatic) {
  const normalized = body.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!/^WEBVTT(?:\s|$)/.test(normalized)) return null;
  const cues = [];
  let previousLine = '';
  for (const block of normalized.split(/\n[ \t]*\n/)) {
    const lines = block.split('\n');
    if (/^(?:NOTE|STYLE|REGION|WEBVTT)\b/.test(lines[0])) continue;
    const time = lines.findIndex(line => /^\s*(?:\d+:)?\d{2}:\d{2}\.\d{3}\s+-->/.test(line));
    if (time < 0) continue;
    const words = lines.slice(time + 1).map(line => cleanCue(line.replace(/<[^>\n]+>/g, ''))).filter(Boolean);
    // Automatic VTT can carry the previous line into the next two-line window.
    if (automatic && words.length > 1 && words[0] === previousLine) words.shift();
    cues.push(...words);
    if (words.length) previousLine = words[words.length - 1];
  }
  return cues;
}

function captionText(cues) {
  const lines = [];
  let length = 0;
  for (const cue of cues) {
    const line = cleanCue(cue);
    if (!/[\p{L}\p{N}]/u.test(line)) continue;
    length += line.length + (lines.length ? 1 : 0);
    if (length > MAX_TEXT) return { status: 'too-long' };
    lines.push(line);
  }
  return lines.length ? { status: 'available', text: lines.join('\n') } : { status: 'none' };
}

// Traverse JSON in document order, so segment rows retain the order displayed by YouTube.
function *objectsIn(root) {
  const stack = [root];
  while (stack.length) {
    const object = stack.pop();
    if (!object || typeof object !== 'object') continue;
    yield object;
    const values = Object.values(object);
    for (let i = values.length - 1; i >= 0; i--) {
      if (values[i] && typeof values[i] === 'object') stack.push(values[i]);
    }
  }
}

function displayText(value) {
  if (typeof value === 'string') return value;
  return value?.simpleText || value?.content || value?.runs?.map(run => run.text || '').join('') || '';
}

async function showTranscript(html, renderer, signal) {
  const data = embeddedObject(html, /(?:\bytInitialData\b|window\[\s*["']ytInitialData["']\s*\])\s*=\s*(?=\{)/);
  let params;
  for (const object of objectsIn(data)) {
    if (object.commandMetadata?.webCommandMetadata?.apiUrl === '/youtubei/v1/get_transcript' &&
        typeof object.getTranscriptEndpoint?.params === 'string') {
      params = object.getTranscriptEndpoint.params;
      break;
    }
  }
  if (!params || params.length > 10000) return null;
  const context = embeddedObject(html, /"INNERTUBE_CONTEXT"\s*:\s*(?=\{)/);
  if (!context?.client) return { status: 'unavailable' };
  const endpoint = new URL('https://www.youtube.com/youtubei/v1/get_transcript');
  const key = /"INNERTUBE_API_KEY"\s*:\s*"([\w-]+)"/.exec(html)?.[1];
  if (key) endpoint.searchParams.set('key', key);
  const raw = await readPublicFile(endpoint, MAX_TRACK_BYTES, signal, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ context, params })
  });
  const cues = [];
  let selected = '', sawSegment = false;
  for (const object of objectsIn(JSON.parse(raw))) {
    const segment = object.transcriptSegmentRenderer || object.transcriptSegmentViewModel;
    if (segment) {
      sawSegment = true;
      cues.push(displayText(segment.snippet || segment.simpleText || segment.text));
    }
    const selectedItem = object.sortFilterSubMenuRenderer?.subMenuItems?.find(item => item.selected);
    if (selectedItem) selected = displayText(selectedItem.title);
  }
  if (!sawSegment) return { status: 'unavailable' };
  const result = captionText(cues);
  if (result.status !== 'available') return result;
  const tracks = renderer?.captionTracks || [];
  const matched = tracks.find(track => selected && displayText(track.name) === selected);
  const language = matched || (tracks.length === 1 ? tracks[0] : null);
  return { ...result, language: language?.languageCode || '', automatic: language ? language.kind === 'asr' : null };
}

async function getCaptions(id) {
  if (typeof id !== 'string' || !/^[\w-]{11}$/.test(id)) return { status: 'unavailable' };
  const signal = AbortSignal.timeout(10_000);
  try {
    const page = await readPublicFile('https://www.youtube.com/watch?v=' + id, MAX_PAGE_BYTES, signal);
    const player = embeddedObject(page, /(?:\bytInitialPlayerResponse\b|window\[\s*["']ytInitialPlayerResponse["']\s*\])\s*=\s*(?=\{)/);
    if (player?.playabilityStatus?.status !== 'OK' || player.videoDetails?.videoId !== id) return { status: 'unavailable' };
    const renderer = player.captions?.playerCaptionsTracklistRenderer;
    const picks = eligibleTracks(renderer || {}, id, player.videoDetails.defaultAudioLanguage || player.microformat?.playerMicroformatRenderer?.defaultAudioLanguage);
    let silent = false;
    for (const { url, track } of picks.slice(0, 2)) {
      for (const format of ['json3', 'vtt']) {
        if (signal.aborted) return { status: 'unavailable' };
        url.searchParams.set('fmt', format);
        try {
          const body = await readPublicFile(url, MAX_TRACK_BYTES, signal);
          if (!body.trim()) continue;
          const cues = format === 'json3' ? jsonCues(body) : vttCues(body, track.kind === 'asr');
          if (!cues) continue;
          const result = captionText(cues);
          if (result.status === 'available') return { ...result, language: track.languageCode, automatic: track.kind === 'asr' };
          if (result.status === 'too-long') return result;
          silent = true;
          break;
        } catch (error) {
          if (error instanceof RangeError) return { status: 'too-long' };
        }
      }
    }
    try {
      const transcript = await showTranscript(page, renderer, signal);
      if (transcript && !(silent && transcript.status === 'unavailable')) return transcript;
    } catch (error) {
      if (error instanceof RangeError) return { status: 'too-long' };
      if (!silent) return { status: 'unavailable' };
    }
    return { status: silent || !renderer?.captionTracks?.length ? 'none' : 'unavailable' };
  } catch {
    return { status: 'unavailable' };
  }
}

module.exports = { getCaptions };
