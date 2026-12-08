import { videoId, matchMantras } from './mantra-reference.mjs';

const byId = id => document.getElementById(id);
const reference = byId('reference'), lyrics = byId('lyrics'), generate = byId('generate');
const player = byId('player'), result = byId('result'), renderStatus = byId('render-status');
const refStatus = byId('reference-status'), refCard = byId('reference-card'), cancel = byId('cancel');
let loadedId = '', language = '', lookup, lookupTimer, worker, renderTimeout, outputUrl, lastPeaks;
const refForm = byId('reference-form'), choices = byId('verse-choices'), options = byId('verse-options');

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
  clearTimeout(lookupTimer);
  lookup?.abort();
  loadedId = '';
  language = '';
  refCard.hidden = true;
  refStatus.textContent = '';
  lyrics.value = '';
  lyrics.lang = '';
  lyrics.setCustomValidity('');
  choices.hidden = true;
  choices.open = false;
  options.replaceChildren();
  reference.setCustomValidity('');
  clearRecording();
}

reference.addEventListener('input', () => {
  resetReference();
  if (videoId(reference.value.trim())) lookupTimer = setTimeout(() => refForm.requestSubmit(), 400);
});
lyrics.addEventListener('input', () => { lyrics.setCustomValidity(''); clearRecording(); });
new MutationObserver(() => draw(lastPeaks)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
draw();

function useWords(words, lang) {
  lyrics.value = words;
  lyrics.lang = lang || '';
  language = lang || '';
  lyrics.setCustomValidity('');
  updateControls();
}

function showTraditionalVerse(verse) {
  clearRecording();
  useWords(verse.words, 'hi');
  lyrics.lang = 'sa';
  refStatus.textContent = 'Traditional text · ' + verse.name + '. Captions for this recording could not be loaded.';
}

refForm.addEventListener('submit', async event => {
  event.preventDefault();
  clearTimeout(lookupTimer);
  const id = videoId(reference.value.trim());
  if (!id) {
    reference.setCustomValidity('Paste a YouTube video, Shorts or live video link.');
    reference.reportValidity();
    return;
  }
  resetReference();
  const request = new AbortController();
  lookup = request;
  refStatus.textContent = 'Looking for captions on this video…';
  let metadata = {};
  try {
    const response = await fetch('/api/reference?id=' + encodeURIComponent(id), { signal: request.signal });
    if (response.ok) metadata = await response.json();
  } catch { /* Keep the link available if the caption service cannot be reached. */ }
  if (request.signal.aborted) return;
  const { title = '', captions = {} } = metadata;
  loadedId = id;
  refCard.href = 'https://www.youtube.com/watch?v=' + id;
  byId('reference-name').textContent = title || 'Open reference on YouTube';
  refCard.hidden = false;
  if (captions.status === 'available' && captions.text?.trim()) {
    useWords(captions.text, captions.language);
    refStatus.textContent = captions.automatic
      ? 'Loaded this video’s auto-generated captions. Check the pronunciation before recording.'
      : 'Loaded captions from this video.';
    return;
  }
  const matches = matchMantras(title);
  if (matches.exact) {
    showTraditionalVerse(matches.choices[0]);
    return;
  }
  const messages = {
    none: 'This video has no readable caption text.',
    'too-long': 'The full caption track is too long to load here.',
    unavailable: 'YouTube did not return readable captions for this video. You can retry with Load link.'
  };
  refStatus.textContent = messages[captions.status] || messages.unavailable;
  if (matches.choices.length) {
    choices.hidden = false;
    for (const verse of matches.choices) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary-action';
      button.textContent = verse.name;
      button.addEventListener('click', () => { showTraditionalVerse(verse); choices.open = false; });
      options.append(button);
    }
  }
  updateControls();
});

byId('render-form').addEventListener('submit', event => {
  event.preventDefault();
  const words = lyrics.value.trim();
  if (!loadedId || worker) return;
  if (words.length > 100000 || !/\p{L}/u.test(words)) {
    lyrics.setCustomValidity('Use up to 100,000 characters of spoken or sung words.');
    lyrics.reportValidity();
    return;
  }
  clearRecording();
  function fail(message) { stopRender(); renderStatus.textContent = message; }
  try {
    worker = new Worker('/chant-worker.mjs', { type: 'module' });
    renderStatus.textContent = 'Loading the voice engine. The first recording can take a moment…';
    updateControls();
    const resetTimer = () => {
      clearTimeout(renderTimeout);
      renderTimeout = setTimeout(() => fail('Loading took too long. Check your connection and try again.'), 120000);
    };
    resetTimer();
    worker.onerror = () => fail('The voice engine could not load. Refresh and try again.');
    worker.onmessage = ({ data }) => {
      if (data.error) return fail(data.error);
      if (data.status) { resetTimer(); renderStatus.textContent = data.status; return; }
      outputUrl = URL.createObjectURL(data.blob || new Blob([data.buffer], { type: 'audio/wav' }));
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
    // Some transcript panels omit a language tag. An identifiable script also
    // preserves the original manual Devanagari workflow.
    let voiceLanguage = language;
    if (!voiceLanguage || voiceLanguage === 'und') {
      if (/\p{Script=Gurmukhi}/u.test(words)) voiceLanguage = 'pa';
      else if (/\p{Script=Gujarati}/u.test(words)) voiceLanguage = 'gu';
      else if (/\p{Script=Devanagari}/u.test(words)) voiceLanguage = 'hi';
    }
    if (voiceLanguage === 'sa' && /\p{Script=Devanagari}/u.test(words)) voiceLanguage = 'hi';
    worker.postMessage({ words, language: voiceLanguage });
  } catch { fail('Your browser could not start audio generation. Try a current browser.'); }
});

cancel.addEventListener('click', () => { stopRender(); renderStatus.textContent = 'Recording cancelled.'; });
