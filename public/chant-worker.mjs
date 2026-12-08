import initVoice from './voice-engine/espeak-ng.js';
import { validWords } from './mantra-reference.mjs';

const sampleRate = 22050;
const tau = 2 * Math.PI;
const scale = [0, 2, 4, 7, 9];
const choose = values => values[Math.floor(Math.random() * values.length)];

function score(words) {
  const melody = [0, choose([2, 4]), choose([4, 7]), choose([2, 7, 9]), choose([2, 4]), 0];
  const phrases = words.replaceAll('ॐ', 'ओम्').split(/[।॥\n.!?]+/u).map(line => line.trim()).filter(Boolean);
  return phrases.map((line, index) => {
    const tokens = line.split(/\s+/u);
    return '<speak>' + tokens.map((token, i) => {
      const note = i === tokens.length - 1 ? 0 : melody[(i + index) % melody.length];
      const percent = Math.round((2 ** (note / 12) - 1) * 100);
      return '<prosody pitch="+' + percent + '%">' + token + '</prosody>';
    }).join(' ') + '</speak>';
  });
}

function synthesize(voice, words) {
  voice.set_voice('hi');
  voice.set_rate(choose([104, 111, 118]));
  voice.set_pitch(choose([45, 49, 54]));
  voice.set_range(7);
  const pieces = [];
  let total = 0;
  for (const phrase of score(words)) {
    voice.synthesize(phrase, samples => {
      if (samples?.length) {
        total += samples.length;
        if (total > sampleRate * 360) throw new Error('Split longer chants into shorter verses.');
        pieces.push(samples.slice());
      }
    });
  }
  if (!total) throw new Error('The voice engine could not read these words.');
  return { pieces, total };
}

// Render all accompaniment from oscillators. Each take has its own key, phrase and tempo.
function mix({ pieces, total }) {
  const leadIn = Math.round(sampleRate * 0.75);
  const frames = leadIn + total + sampleRate;
  const pcm = new Float32Array(frames);
  let cursor = leadIn;
  const echo = Math.round(sampleRate * 0.16);
  for (const piece of pieces) {
    for (const sample of piece) {
      const value = sample / 32768;
      pcm[cursor] += value * 0.76;
      pcm[cursor + echo] += value * 0.095;
      cursor++;
    }
  }
  const root = choose([123.47, 130.81, 138.59, 146.83]);
  const beat = 60 / choose([72, 76, 80, 84]);
  const pattern = [0, choose(scale), 7, choose(scale), 4, choose(scale), 2, 0];
  for (let i = 0; i < frames; i++) {
    const t = i / sampleRate;
    const beatNo = Math.floor(t / beat);
    const local = t - beatNo * beat;
    const hz = root * 2 * 2 ** (pattern[beatNo % pattern.length] / 12);
    const pluck = Math.min(local * 55, 1) * Math.exp(-4 * local) *
      (Math.sin(tau * hz * local) + 0.22 * Math.sin(tau * 2 * hz * local));
    const drone = Math.sin(tau * root * t) + 0.43 * Math.sin(tau * root * 1.5 * t);
    const fade = Math.min(1, t * 3, (frames - i) / sampleRate * 1.65);
    pcm[i] += fade * (0.052 * pluck + 0.031 * drone);
  }
  return pcm;
}

function encodeWave(samples) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  function tag(at, text) { for (let i = 0; i < text.length; i++) view.setUint8(at + i, text.charCodeAt(i)); }
  tag(0, 'RIFF'); view.setUint32(4, buffer.byteLength - 8, true);
  tag(8, 'WAVE'); tag(12, 'fmt '); view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  tag(36, 'data'); view.setUint32(40, samples.length * 2, true);
  const peaks = new Float32Array(80);
  for (let i = 0; i < samples.length; i++) {
    const value = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(value * 32767), true);
    const bucket = Math.floor(i * peaks.length / samples.length);
    peaks[bucket] = Math.max(peaks[bucket], Math.abs(value));
  }
  return { buffer, peaks };
}

self.onmessage = async ({ data }) => {
  try {
    if (typeof data !== 'string' || !validWords(data)) throw new Error('Enter the mantra words in Devanagari.');
    const module = await initVoice();
    self.postMessage({ status: 'Rendering vocals and instruments…' });
    const voice = new module.eSpeakNGWorker();
    const { buffer, peaks } = encodeWave(mix(synthesize(voice, data)));
    self.postMessage({ buffer, peaks }, [buffer, peaks.buffer]);
  } catch (error) {
    self.postMessage({ error: error.message || 'Audio generation failed. Please try again.' });
  }
};
