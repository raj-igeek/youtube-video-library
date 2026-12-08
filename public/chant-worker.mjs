import initVoice from './voice-engine/espeak-ng.js';

const sampleRate = 22050;
const tau = 2 * Math.PI;
const scale = [0, 2, 4, 7, 9];
const choose = values => values[Math.floor(Math.random() * values.length)];
// RIFF's file-size field is uint32 and includes 36 bytes before the PCM payload.
const maxWaveFrames = Math.floor((0xffffffff - 36) / 2);

function selectVoice(voice, language) {
  const code = String(language || '').toLowerCase().replaceAll('_', '-');
  const variants = voice.list_voices().flatMap(item =>
    item.languages.map(lang => ({ code: lang.name.toLowerCase(), priority: lang.priority, voice: item.identifier })));
  const primary = code.split('-')[0];
  const matches = variants.filter(v => v.code === code || v.code === primary);
  matches.sort((a, b) => Number(b.code === code) - Number(a.code === code) || a.priority - b.priority);
  if (!matches.length || (code.startsWith('pa-arab') && matches[0].code !== code) || voice.set_voice(matches[0].voice) !== 0) {
    throw new Error('The voice engine does not support this caption language (' + (code || 'unknown') + ').');
  }
}

function escapeText(token) {
  return token.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function* score(words, language) {
  const melody = [0, choose([2, 4]), choose([4, 7]), choose([2, 7, 9]), choose([2, 4]), 0];
  const expandOm = /^(hi|mr)(-|$)/i.test(language);
  const boundary = /^[\r\n.!?।॥。！？؟]/u;
  let tokens = [], chars = 0, end = 0, phraseIndex = 0;
  function phrase() {
    const xml = tokens.map((token, i) => {
      const note = i === tokens.length - 1 ? 0 : melody[(i + phraseIndex) % melody.length];
      const percent = Math.round((2 ** (note / 12) - 1) * 100);
      return '<prosody pitch="+' + percent + '%">' + escapeText(token) + '</prosody>';
    }).join(' ');
    tokens = [];
    chars = 0;
    phraseIndex++;
    return { xml: '<speak>' + xml + '</speak>', progress: end / words.length };
  }
  // Scan incrementally so an entire song pasted on one line still reaches the
  // synthesizer in short SSML phrases. The Unicode flag keeps code points intact.
  for (const match of words.matchAll(/[\r\n.!?।॥。！？؟]+|[^\s\r\n.!?।॥。！？؟]{1,128}/gu)) {
    if (boundary.test(match[0])) {
      end = match.index + match[0].length;
      if (tokens.length) {
        if (!/^[\r\n]/.test(match[0])) tokens[tokens.length - 1] += match[0][0];
        yield phrase();
      }
      continue;
    }
    let token = match[0].replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    if (!token) continue;
    if (tokens.length >= 16 || chars + token.length > 280) yield phrase();
    if (expandOm) token = token.replaceAll('ॐ', 'ओम्');
    tokens.push(token);
    chars += token.length;
    end = match.index + match[0].length;
  }
  if (tokens.length) yield phrase();
}

function waveHeader(frames) {
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  function tag(at, text) { for (let i = 0; i < text.length; i++) view.setUint8(at + i, text.charCodeAt(i)); }
  tag(0, 'RIFF'); view.setUint32(4, 36 + frames * 2, true);
  tag(8, 'WAVE'); tag(12, 'fmt '); view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  tag(36, 'data'); view.setUint32(40, frames * 2, true);
  return header;
}

// The oscillator backing repeats on musical boundaries; sampling each cycle once also
// keeps long songs practical on mobile CPUs.
function backingTrack() {
  const rootPeriod = Math.round(sampleRate / choose([123.47, 130.81, 138.59, 146.83]));
  const drone = Float32Array.from({ length: rootPeriod * 2 }, (_, i) => 0.031 *
    (Math.sin(tau * i / rootPeriod) + 0.43 * Math.sin(tau * 1.5 * i / rootPeriod)));
  const beatFrames = Math.round(sampleRate * 60 / choose([72, 76, 80, 84]));
  const notes = [0, choose(scale), 7, choose(scale), 4, choose(scale), 2, 0];
  const pluck = new Float32Array(beatFrames * notes.length);
  for (const [beat, note] of notes.entries()) {
    const hz = sampleRate / rootPeriod * 2 * 2 ** (note / 12);
    for (let i = 0; i < beatFrames; i++) {
      const t = i / sampleRate;
      const envelope = Math.min(1, t * 55, (beatFrames - i) / 256) * Math.exp(-4 * t);
      pluck[beat * beatFrames + i] = 0.052 * envelope *
        (Math.sin(tau * hz * t) + 0.22 * Math.sin(2 * tau * hz * t));
    }
  }
  return { drone, pluck };
}

function render(voice, words, language) {
  selectVoice(voice, language);
  voice.set_rate(choose([104, 111, 118]));
  voice.set_pitch(choose([45, 49, 54]));
  voice.set_range(7);
  const { drone, pluck } = backingTrack();
  const echo = new Float32Array(Math.round(sampleRate * 0.16));
  const blocks = [], envelope = [];
  const blockBytes = 131072;
  let block = new DataView(new ArrayBuffer(blockBytes));
  let offset = 0, frames = 0, peak = 0, peakWindow = 256, voicedFrames = 0;
  function append(samples, count, tail = false) {
    for (let i = 0; i < count; i++) {
      const dry = samples ? samples[i] / 32768 : 0;
      const tap = frames % echo.length;
      const fade = Math.min(1, frames * 3 / sampleRate, tail ? (count - i) / sampleRate * 1.65 : 1);
      const value = dry * 0.76 + echo[tap] * 0.095 + fade * (pluck[frames % pluck.length] + drone[frames % drone.length]);
      echo[tap] = dry;
      block.setInt16(offset, Math.round(Math.max(-1, Math.min(1, value)) * 32767), true);
      peak = Math.max(peak, Math.abs(value));
      frames++;
      offset += 2;
      if (frames % peakWindow === 0) {
        envelope.push(peak);
        peak = 0;
        if (envelope.length === 1024) {
          for (let j = 0; j < 512; j++) envelope[j] = Math.max(envelope[j * 2], envelope[j * 2 + 1]);
          envelope.length = 512;
          peakWindow *= 2;
        }
      }
      if (offset === blockBytes) {
        blocks.push(new Blob([block.buffer]));
        block = new DataView(new ArrayBuffer(blockBytes));
        offset = 0;
      }
    }
  }
  append(null, Math.round(sampleRate * 0.75));
  let lastUpdate = performance.now();
  for (const phrase of score(words, language)) {
    let tooLong = false;
    voice.synthesize(phrase.xml, samples => {
      if (!samples?.length) return false;
      if (frames + samples.length + sampleRate > maxWaveFrames) { tooLong = true; return true; }
      voicedFrames += samples.length;
      append(samples, samples.length);
      return false;
    });
    if (tooLong) throw new Error('This recording exceeds the 4 GiB size supported by a standard WAV file.');
    if (performance.now() - lastUpdate > 500) {
      const progress = Math.min(99, Math.floor(phrase.progress * 100));
      self.postMessage({ progress, status: 'Rendering audio… ' + progress + '%' });
      lastUpdate = performance.now();
    }
  }
  if (!voicedFrames) throw new Error('The voice engine could not pronounce these words.');
  append(null, sampleRate, true);
  if (offset) blocks.push(new Blob([new Uint8Array(block.buffer, 0, offset)]));
  if (frames % peakWindow) envelope.push(peak);
  const peaks = new Float32Array(80);
  envelope.forEach((value, i) => {
    const bucket = Math.floor(i * peaks.length / envelope.length);
    peaks[bucket] = Math.max(peaks[bucket], value);
  });
  return { blob: new Blob([waveHeader(frames), ...blocks], { type: 'audio/wav' }), peaks };
}

self.onmessage = async ({ data }) => {
  try {
    const legacy = typeof data === 'string';
    const words = legacy ? data : data?.words;
    const language = legacy ? 'hi' : data?.language;
    if (typeof words !== 'string' || !/\p{L}/u.test(words)) throw new Error('No pronounceable words were found.');
    const module = await initVoice();
    self.postMessage({ status: 'Rendering vocals and instruments…' });
    const voice = new module.eSpeakNGWorker();
    const { blob, peaks } = render(voice, words, language);
    if (legacy) {
      const buffer = await blob.arrayBuffer();
      self.postMessage({ buffer, peaks }, [buffer, peaks.buffer]);
    } else {
      self.postMessage({ blob, peaks }, [peaks.buffer]);
    }
  } catch (error) {
    self.postMessage({ error: error.message || 'Audio generation failed. Please try again.' });
  }
};
