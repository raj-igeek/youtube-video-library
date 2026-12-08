import { videoId, suggestedVerse, validWords } from './mantra-reference.mjs';

const byId = id => document.getElementById(id);
const reference = byId('reference'), lyrics = byId('lyrics'), generate = byId('generate');
const player = byId('player'), result = byId('result'), renderStatus = byId('render-status');
const refStatus = byId('reference-status'), refCard = byId('reference-card'), cancel = byId('cancel');
let loadedId = '', lastSuggestion = '', lookup, worker, renderTimeout, outputUrl, lastPeaks;

function draw(peaks) {
  const canvas = byId('wave'), ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent-text').trim();
  const values = peaks || new Float32Array(80);
  values.forEach((value, i) => {
    const height = Math.max(2, value * 150);
    ctx.fillRect(8 * i + 2, (canvas.height - height) / 2, 4, height);
  });
}

function updateControls() {
  generate.disabled = !!worker || !loadedId || !lyrics.value.trim();
  cancel.hidden = !worker;
}

function stopRender() {
  clearTimeout(renderTimeout);
  worker?.terminate();
  worker = null;
  updateControls();
}

function clearRecording() {
  stopRender();
  if (outputUrl) {
    player.pause();
    player.removeAttribute('src');
    player.load();
    URL.revokeObjectURL(outputUrl);
    outputUrl = '';
  }
  result.hidden = true;
  byId('download').removeAttribute('href');
  lastPeaks = null;
  draw();
  renderStatus.textContent = 'Your audio preview will appear here.';
}

function resetReference() {
  lookup?.abort();
  loadedId = '';
  refCard.hidden = true;
  refStatus.textContent = '';
  if (lastSuggestion && lyrics.value === lastSuggestion) lyrics.value = '';
  lastSuggestion = '';
  reference.setCustomValidity('');
  clearRecording();
}

reference.addEventListener('input', resetReference);
lyrics.addEventListener('input', () => { lyrics.setCustomValidity(''); clearRecording(); });
new MutationObserver(() => draw(lastPeaks)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
draw();

byId('reference-form').addEventListener('submit', async event => {
  event.preventDefault();
  const id = videoId(reference.value.trim());
  if (!id) {
    reference.setCustomValidity('Paste a YouTube video, Shorts or live video link.');
    reference.reportValidity();
    return;
  }
  lookup?.abort();
  const request = new AbortController();
  lookup = request;
  clearRecording();
  refStatus.textContent = 'Looking up the video…';
  let title = '';
  try {
    const response = await fetch('/api/reference?id=' + encodeURIComponent(id), { signal: request.signal });
    if (response.ok) title = (await response.json()).title || '';
  } catch { /* The reference link still works when YouTube metadata is unavailable. */ }
  if (request.signal.aborted) return;
  loadedId = id;
  refCard.href = 'https://www.youtube.com/watch?v=' + id;
  byId('reference-name').textContent = title || 'Open reference on YouTube';
  refCard.hidden = false;
  const suggestion = suggestedVerse(title);
  if (suggestion && (!lyrics.value.trim() || lyrics.value === lastSuggestion)) {
    lastSuggestion = suggestion;
    lyrics.value = suggestion;
    refStatus.textContent = 'Verse suggested from the title. Check the words below.';
  } else {
    refStatus.textContent = title ? 'Reference ready. Enter or review the words below.' :
      'YouTube title unavailable. Enter the words from your reference.';
  }
  updateControls();
});

byId('render-form').addEventListener('submit', event => {
  event.preventDefault();
  const words = lyrics.value.trim();
  if (!loadedId || worker) return;
  if (!validWords(words)) {
    lyrics.setCustomValidity('Use Devanagari words and punctuation, up to 1,800 characters.');
    lyrics.reportValidity();
    return;
  }
  clearRecording();
  function fail(message) { stopRender(); renderStatus.textContent = message; }
  try {
    worker = new Worker('/chant-worker.mjs', { type: 'module' });
    renderStatus.textContent = 'Loading the voice engine. The first recording can take a moment…';
    updateControls();
    renderTimeout = setTimeout(() => fail('Loading took too long. Check your connection and try again.'), 120000);
    worker.onerror = () => fail('The voice engine could not load. Refresh and try again.');
    worker.onmessage = ({ data }) => {
      if (data.error) return fail(data.error);
      if (data.status) { renderStatus.textContent = data.status; return; }
      outputUrl = URL.createObjectURL(new Blob([data.buffer], { type: 'audio/wav' }));
      player.src = outputUrl;
      const download = byId('download');
      download.href = outputUrl;
      download.download = 'mantra-' + loadedId + '-' + Date.now() + '.wav';
      lastPeaks = data.peaks;
      draw(lastPeaks);
      result.hidden = false;
      renderStatus.textContent = 'Ready to listen. Generate again for a different take.';
      stopRender();
    };
    worker.postMessage(words);
  } catch { fail('Your browser could not start audio generation. Try a current browser.'); }
});

cancel.addEventListener('click', () => { stopRender(); renderStatus.textContent = 'Recording cancelled.'; });
