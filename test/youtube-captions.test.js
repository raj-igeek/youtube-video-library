const { test } = require('node:test');
const assert = require('node:assert/strict');
const { getCaptions } = require('../lib/youtube-captions');

const id = 'abcdefghijk';
const track = (lang, asr = false) => ({
  languageCode: lang, name: { simpleText: lang }, kind: asr ? 'asr' : undefined,
  baseUrl: 'https://www.youtube.com/api/timedtext?v=' + id + '&lang=' + lang
});
function watch(tracks, action = false) {
  const player = {
    playabilityStatus: { status: 'OK' }, videoDetails: { videoId: id, defaultAudioLanguage: 'hi' },
    captions: { playerCaptionsTracklistRenderer: { captionTracks: tracks } }
  };
  const data = action ? {
    continuationEndpoint: {
      commandMetadata: { webCommandMetadata: { apiUrl: '/youtubei/v1/get_transcript' } },
      getTranscriptEndpoint: { params: 'public-action' }
    }
  } : {};
  return 'var ytInitialPlayerResponse = ' + JSON.stringify(player) + ';var ytInitialData = ' +
    JSON.stringify(data) + ';ytcfg.set({"INNERTUBE_CONTEXT":{"client":{"clientName":"WEB"}}});';
}
function fixture(t, tracks, getBody, action = false) {
  let calls = [];
  t.mock.method(global, 'fetch', async (input, options) => {
    const url = new URL(input);
    calls.push(url);
    assert.equal(options.redirect, 'error');
    return new Response(url.pathname === '/watch' ? watch(tracks, action) : getBody(url, options));
  });
  return calls;
}

test('prefers original manual captions, preserves repeated words, removes sound cues', async t => {
  const calls = fixture(t, [track('en'), track('hi', true), track('hi')], () => JSON.stringify({
    events: [{ segs: [{ utf8: 'Alpha ' }, { utf8: 'Beta' }] }, { segs: [{ utf8: '[Music]' }] }, { segs: [{ utf8: 'Alpha Beta' }] }]
  }));
  const res = await getCaptions(id);
  assert.equal(res.status, 'available');
  assert.equal(res.automatic, false);
  assert.equal(res.language, 'hi');
  assert.ok(res.text === 'Alpha Beta\nAlpha Beta');
  assert.equal(calls[1].searchParams.get('lang'), 'hi');
});

test('VTT fallback reads visible words and skips timing markup', async t => {
  fixture(t, [track('hi', true)], url => url.searchParams.get('fmt') === 'json3' ? '' :
    'WEBVTT\n\n00:00:00.000 --> 00:00:01.000\n<00:00:00.050>Alpha\n\n00:00:01.000 --> 00:00:02.000\nAlpha\nBeta');
  const res = await getCaptions(id);
  assert.equal(res.status, 'available');
  assert.ok(res.text === 'Alpha\nBeta');
});

test('only calls the on-page transcript action and reads segment rows in order', async t => {
  const calls = fixture(t, [track('hi', true)], (url, options) => {
    if (url.pathname !== '/youtubei/v1/get_transcript') return '';
    assert.equal(options.method, 'POST');
    assert.equal(JSON.parse(options.body).params, 'public-action');
    return JSON.stringify({ actions: [{ initialSegments: [
      { transcriptSegmentRenderer: { snippet: { runs: [{ text: 'Alpha' }] } } },
      { transcriptSegmentViewModel: { simpleText: 'Beta' } }
    ] }] });
  }, true);
  const res = await getCaptions(id);
  assert.equal(res.status, 'available');
  assert.equal(res.automatic, true);
  assert.ok(res.text === 'Alpha\nBeta');
  assert.ok(calls.every(url => url.origin === 'https://www.youtube.com'));
});

test('an advertised track with an empty response is unavailable', async t => {
  fixture(t, [track('en')], () => '');
  assert.equal((await getCaptions(id)).status, 'unavailable');
});

test('no published tracks or action means no captions', async t => {
  const calls = fixture(t, [], () => '');
  assert.equal((await getCaptions(id)).status, 'none');
  assert.equal(calls.length, 1);
});

test('empty activity cues mean no usable words', async t => {
  fixture(t, [track('en')], () => JSON.stringify({ events: [{ segs: [{ utf8: '[Music] ♪' }] }] }));
  assert.equal((await getCaptions(id)).status, 'none');
});

test('returns long multi-cue captions in full using only same-origin tracks', async t => {
  const foreign = { ...track('hi'), baseUrl: 'https://example.com/api/timedtext?v=' + id };
  const verse = 'अक्षर '.repeat(25_000).trim();
  const calls = fixture(t, [foreign, track('hi')], () => JSON.stringify({
    events: [{ segs: [{ utf8: verse }] }, { segs: [{ utf8: 'अंतिम पंक्ति' }] }]
  }));
  const result = await getCaptions(id);
  assert.equal(result.status, 'available');
  assert.ok(result.text === verse + '\nअंतिम पंक्ति');
  assert.ok(calls.every(url => url.origin === 'https://www.youtube.com'));
});

test('still refuses a track response over its network byte budget', async t => {
  fixture(t, [track('hi')], () => 'अ'.repeat(700_000));
  assert.deepEqual(await getCaptions(id), { status: 'too-long' });
});
