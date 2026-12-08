const verses = [
  [/gayat[hr]*ri|gayatri|गायत्री|भूर्भुव/, 'ॐ भूर्भुवः स्वः।\nतत्सवितुर्वरेण्यं भर्गो देवस्य धीमहि।\nधियो यो नः प्रचोदयात्॥'],
  [/vakratun[dḍ]|वक्रतुण्ड|वक्रतुंड/, 'वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ।\nनिर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा॥'],
  [/ganapataye|ganpataye|गणपतये/, 'ॐ गं गणपतये नमः॥'],
  [/maha\s*mrit|mahamrity|महामृत्युंजय|महामृत्युञ्जय/, 'ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्।\nउर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय मामृतात्॥'],
  [/namah? shiv[aā]y|नमः शिवाय/, 'ॐ नमः शिवाय॥'],
  [/namo narayan|नमो नारायणाय/, 'ॐ नमो नारायणाय॥'],
  [/namo bhagavate vasudev|नमो भगवते वासुदेवाय/, 'ॐ नमो भगवते वासुदेवाय॥'],
  [/hare krishna|हरे कृष्ण/, 'हरे कृष्ण हरे कृष्ण कृष्ण कृष्ण हरे हरे।\nहरे राम हरे राम राम राम हरे हरे॥'],
  [/manojav|मनोजवं/, 'मनोजवं मारुततुल्यवेगं जितेन्द्रियं बुद्धिमतां वरिष्ठम्।\nवातात्मजं वानरयूथमुख्यं श्रीरामदूतं शरणं प्रपद्ये॥'],
  [/karagre|कराग्रे/, 'कराग्रे वसते लक्ष्मीः करमध्ये सरस्वती।\nकरमूले तु गोविन्दः प्रभाते करदर्शनम्॥'],
  [/sarve bhavantu|सर्वे भवन्तु/, 'ॐ सर्वे भवन्तु सुखिनः सर्वे सन्तु निरामयाः।\nसर्वे भद्राणि पश्यन्तु मा कश्चिद्दुःखभाग्भवेत्॥'],
  [/mahalakshmyai|महालक्ष्म्यै/, 'ॐ श्रीं महालक्ष्म्यै नमः॥']
];

export function videoId(input) {
  try {
    const url = new URL(/^[\w.-]+\//.test(input) ? 'https://' + input : input);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) return '';
    const segments = url.pathname.split('/').filter(Boolean);
    let id;
    if (url.hostname === 'youtu.be' && segments.length === 1) id = segments[0];
    if (['www.youtube.com', 'youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(url.hostname)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v');
      else if (segments.length === 2 && ['embed', 'shorts', 'live'].includes(segments[0])) id = segments[1];
    }
    return /^[\w-]{11}$/.test(id || '') ? id : '';
  } catch { return ''; }
}

export function suggestedVerse(title) {
  const lower = title.toLowerCase();
  // A compilation title can name one recognizable chant among many others.
  const deities = [
    /ganesh|ganpati|गणेश|गणपति/, /shiv|mahadev|शिव|महादेव/, /vishnu|narayan|विष्णु|नारायण/,
    /hanuman|bajrang|हनुमान|बजरंग/, /lakshmi|laxmi|लक्ष्मी/, /durga|दुर्गा/,
    /saraswati|सरस्वती/, /krishna|कृष्ण/
  ].filter(pattern => pattern.test(lower));
  if (deities.length > 1 || /compilation|medley|collection of|मंत्र संग्रह/.test(lower)) return '';
  if (deities.length && /gayatri|गायत्री/.test(lower) && !/भूर्भुव/.test(lower)) return '';
  const matches = verses.filter(([pattern]) => pattern.test(lower));
  return matches.length === 1 ? matches[0][1] : '';
}

export function validWords(text) {
  return text.length <= 1800 && /[\u0904-\u0939ॐ]/u.test(text) &&
    /^[\u0900-\u097f\s.,!?‘’'()\-–—]+$/u.test(text);
}
