// Traditional openings identify a verse more precisely than a deity name alone.
// Groups are only used to present explicitly labelled alternatives.
const verses = [
  ['gayatri', 'Gayatri · ॐ भूर्भुवः स्वः', 'ॐ भूर्भुवः स्वः।\nतत्सवितुर्वरेण्यं भर्गो देवस्य धीमहि।\nधियो यो नः प्रचोदयात्॥',
    /gayat(?:h)?ri(?: mantra)?|gaytri(?: mantra)?|गायत्री(?: मंत्र)?|भूर्भुवः?(?: स्वः?)?|bhur ?bhuva(?:h|s)?|tat ?savitur ?varenyam/u, 'gayatri'],
  ['vakratunda', 'Ganesh · वक्रतुण्ड महाकाय', 'वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ।\nनिर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा॥',
    /vakratund(?:a|aa)?(?: mahakay(?:a)?)?|वक्रतु(?:ण्|ं)ड(?: महाकाय)?/u, 'ganesh'],
  ['ganapataye', 'Ganesh · ॐ गं गणपतये नमः', 'ॐ गं गणपतये नमः॥',
    /gan[ae]?patay[eai]|गणपतये/u, 'ganesh'],
  ['deepa', 'Deep Jyoti · शुभं करोति कल्याणम्', 'शुभं करोति कल्याणम् आरोग्यं धनसम्पदः।\nशत्रुबुद्धिविनाशाय दीपज्योतिर्नमोऽस्तु ते॥',
    /s[h]?ubham karoti|शुभं करोति/u, 'lamp'],
  ['guru', 'Guru · गुरुर्ब्रह्मा गुरुर्विष्णुः', 'गुरुर्ब्रह्मा गुरुर्विष्णुः गुरुर्देवो महेश्वरः।\nगुरुः साक्षात् परब्रह्म तस्मै श्रीगुरवे नमः॥',
    /gurur? brahma|gururbrahma|गुरुर्ब्रह्मा|गुरुर्? ब्रह्मा|गुरु ब्रह्मा/u, 'guru'],
  ['krishnaya', 'Krishna · कृष्णाय वासुदेवाय', 'कृष्णाय वासुदेवाय देवकीनन्दनाय च।\nनन्दगोपकुमाराय गोविन्दाय नमो नमः॥',
    /(?:krishnaya|krsnaya) vasudevay(?:a)?|कृष्णाय वासुदेवाय/u, 'krishna'],
  ['shuklambaradharam', 'Dhyan · शुक्लाम्बरधरं विष्णुम्', 'शुक्लाम्बरधरं विष्णुं शशिवर्णं चतुर्भुजम्।\nप्रसन्नवदनं ध्यायेत् सर्वविघ्नोपशान्तये॥',
    /s(?:h)?uklam?barad(?:h)?ar(?:am|a|an)|शुक्ला(?:म्|ं)बरधरं/u, 'ganesh vishnu'],
  ['padmasana', 'Mahalakshmi · पद्मासनस्थिते देवि', 'पद्मासनस्थिते देवि परब्रह्मस्वरूपिणि।\nपरमेशि जगन्मातः महालक्ष्मि नमोऽस्तु ते॥',
    /padmasana ?sthit[eai]|पद्मासन ?स्थिते/u, 'lakshmi'],
  ['sarvamangala', 'Gauri · सर्वमङ्गलमाङ्गल्ये', 'सर्वमङ्गलमाङ्गल्ये शिवे सर्वार्थसाधिके।\nशरण्ये त्र्यम्बके गौरि नारायणि नमोऽस्तु ते॥',
    /sarva ?mangal(?:a|am)? ?mangal(?:ye|ya)|सर्व ?म(?:ङ्|ं)गल ?मा(?:ङ्|ं)गल्ये/u, 'durga'],
  ['ya-devi', 'Durga · या देवी सर्वभूतेषु (मातृरूपेण)', 'या देवी सर्वभूतेषु मातृरूपेण संस्थिता।\nनमस्तस्यै नमस्तस्यै नमस्तस्यै नमो नमः॥',
    /ya devi sarva ?bhut(?:eshu|esu)|या देवी सर्व ?भूतेषु/u, 'durga'],
  ['manojavam', 'Hanuman · मनोजवं मारुततुल्यवेगम्', 'मनोजवं मारुततुल्यवेगं जितेन्द्रियं बुद्धिमतां वरिष्ठम्।\nवातात्मजं वानरयूथमुख्यं श्रीरामदूतं शरणं प्रपद्ये॥',
    /manojav(?:am|an|a)?|मनोजव(?:ं|म्)/u, 'hanuman'],
  ['tvameva', 'Samarpan · त्वमेव माता', 'त्वमेव माता च पिता त्वमेव। त्वमेव बन्धुश्च सखा त्वमेव।\nत्वमेव विद्या द्रविणं त्वमेव। त्वमेव सर्वं मम देव देव॥',
    /t(?:v|w)am ?eva mata|त्वमेव माता/u, 'prayer'],
  ['navagraha', 'Navagraha · ब्रह्मा मुरारिस्त्रिपुरान्तकारी', 'ब्रह्मा मुरारिस्त्रिपुरान्तकारी भानुः शशी भूमिसुतो बुधश्च।\nगुरुश्च शुक्रः शनिराहुकेतवः कुर्वन्तु सर्वे मम सुप्रभातम्॥',
    /brahma murari(?:s ?tripurantakari)?|ब्रह्मा मुरारि(?:स्त्रिपुरान्तकारी|ः)?/u, 'navagraha'],
  ['sarvesham', 'Shanti · सर्वेषां स्वस्तिर्भवतु', 'सर्वेषां स्वस्तिर्भवतु सर्वेषां शान्तिर्भवतु।\nसर्वेषां पूर्णं भवतु सर्वेषां मङ्गलं भवतु॥',
    /sarve(?:sh|s)(?:am|aam) s(?:v|w)astir?(?:bhavatu)?|सर्वेषां स्वस्तिर्?(?:भवतु)?/u, 'shanti'],
  ['mahamrityunjaya', 'Shiva · महामृत्युञ्जय मंत्र', 'ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्।\nउर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय मामृतात्॥',
    /maha ?mr(?:i|u)?tyu(?:n|m)jay(?:a)?|महा ?मृत्यु(?:ंज|ञ्ज)य|tryambaka(?:m|n)|त्र्यम्बकं/u, 'shiva'],
  ['namah-shivaya', 'Shiva · ॐ नमः शिवाय', 'ॐ नमः शिवाय॥',
    /namah? s(?:h)?ivay(?:a)?|नमः शिवाय/u, 'shiva'],
  ['namo-narayanaya', 'Vishnu · ॐ नमो नारायणाय', 'ॐ नमो नारायणाय॥',
    /namo narayanay(?:a)?|नमो नारायणाय/u, 'vishnu'],
  ['namo-vasudevaya', 'Vasudeva · ॐ नमो भगवते वासुदेवाय', 'ॐ नमो भगवते वासुदेवाय॥',
    /namo bhagavate vasudevay(?:a)?|नमो भगवते वासुदेवाय/u, 'vishnu krishna'],
  ['hare-krishna', 'Mahamantra · हरे कृष्ण हरे कृष्ण', 'हरे कृष्ण हरे कृष्ण कृष्ण कृष्ण हरे हरे।\nहरे राम हरे राम राम राम हरे हरे॥',
    /hare (?:krishna|krsna)(?: hare (?:krishna|krsna)| maha ?mantra| mantra)?|हरे कृष्ण(?: हरे कृष्ण)?/u, 'krishna'],
  ['karagre', 'Kar Darshan · कराग्रे वसते लक्ष्मीः', 'कराग्रे वसते लक्ष्मीः करमध्ये सरस्वती।\nकरमूले तु गोविन्दः प्रभाते करदर्शनम्॥',
    /karagre|कराग्रे/u, 'morning'],
  ['sarve-bhavantu', 'Shanti · सर्वे भवन्तु सुखिनः', 'ॐ सर्वे भवन्तु सुखिनः सर्वे सन्तु निरामयाः।\nसर्वे भद्राणि पश्यन्तु मा कश्चिद्दुःखभाग्भवेत्॥',
    /sarve bhavantu|सर्वे भवन्तु/u, 'shanti'],
  ['mahalakshmyai', 'Lakshmi · ॐ श्रीं महालक्ष्म्यै नमः', 'ॐ श्रीं महालक्ष्म्यै नमः॥',
    /mahal(?:akshm|aks[mh]|axm)(?:yai|y[eai]|iyai)|महालक्ष्म्यै/u, 'lakshmi'],
  ['karpuragauram', 'Shiva · कर्पूरगौरं करुणावतारम्', 'कर्पूरगौरं करुणावतारं संसारसारं भुजगेन्द्रहारम्।\nसदा वसन्तं हृदयारविन्दे भवं भवानीसहितं नमामि॥',
    /karp(?:oo|u)r(?:a)? ?gaur(?:am|a)?|कर्पूर ?गौरं/u, 'shiva'],
  ['mangalam-vishnu', 'Vishnu · मङ्गलं भगवान् विष्णुः', 'मङ्गलं भगवान् विष्णुः मङ्गलं गरुडध्वजः।\nमङ्गलं पुण्डरीकाक्षः मङ्गलायतनो हरिः॥',
    /mangalam bhagava(?:n|an) (?:vishnu|visnu)|म(?:ङ्|ं)गलं भगवान्? विष्णुः?/u, 'vishnu'],
  ['namastestu', 'Lakshmi · नमस्तेऽस्तु महामाये', 'नमस्तेऽस्तु महामाये श्रीपीठे सुरपूजिते।\nशङ्खचक्रगदाहस्ते महालक्ष्मि नमोऽस्तु ते॥',
    /namaste ?stu mahamaye|नमस्तेऽ?स्तु महामाये/u, 'lakshmi'],
  ['saraswati', 'Saraswati · सरस्वति नमस्तुभ्यम्', 'सरस्वति नमस्तुभ्यं वरदे कामरूपिणि।\nविद्यारम्भं करिष्यामि सिद्धिर्भवतु मे सदा॥',
    /saras[wv]ati namastubhy(?:am|a)|सरस्वत[िी] नमस्तुभ्य(?:ं|म्)/u, 'saraswati']
];

const groups = [
  ['ganesh', /ganesh(?:a)?|ganpati|ganapati|गणेश|गणपति/u],
  ['shiva', /s(?:h)?iva?|mahadev(?:a)?|शिव|महादेव/u],
  ['vishnu', /vishnu|visnu|narayan(?:a)?|विष्णु|नारायण/u],
  ['lakshmi', /lakshmi|laksmi|laxmi|mahalakshmi|महालक्ष्मी|लक्ष्मी/u],
  ['durga', /durga|gauri|दुर्गा|गौरी/u],
  ['hanuman', /hanuman|bajrangbali|हनुमान|बजरंगबली/u],
  ['krishna', /krishna|krsna|कृष्ण/u],
  ['saraswati', /saras[wv]ati|सरस्वती/u],
  ['guru', /guru vandana|गुरु वंदना/u],
  ['navagraha', /nava ?graha?|नवग्रह/u],
  ['lamp', /d(?:ee|i)pa? jyoti|दीप ज्योति/u],
  ['shanti', /s(?:h)?anti mantra|शा(?:न्|ं)ति मंत्र/u],
  ['prayer', /samarpan prarthana|समर्पण प्रार्थना/u]
];

function bounded(pattern) {
  return new RegExp('(?<![\\p{L}\\p{M}\\p{N}])(?:' + pattern.source + ')(?![\\p{L}\\p{M}\\p{N}])', 'u');
}

function normalize(text) {
  return String(text || '').normalize('NFC').toLowerCase()
    .replace(/\p{Script=Latin}/gu, c => c.normalize('NFD').replace(/\p{M}/gu, ''))
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
}

const entries = verses.map(([id, name, words, pattern, topics]) => ({
  verse: { id, name, words }, pattern: bounded(pattern), topics: topics.split(' ')
}));
export const mantraLibrary = entries.map(entry => entry.verse);
const topicPatterns = groups.map(([id, pattern]) => ({ id, pattern: bounded(pattern) }));
const devotional = bounded(/mantras?|mantr|stuti|stotra(?:m)?|vandana|prayer|chant(?:s|ing)?|bhajan|shlok(?:a|as)?|slok(?:a|as)?|मंत्र|मन्त्र|वंदना|वन्दना|स्तोत्र|स्तुति|चालीसा|भजन|श्लोक/u);
const collection = bounded(/compilation|medley|collection|संग्रह|मंत्रावली|मन्त्रावली/u);
const maternalForm = bounded(/matr(?:i|u)? ?rup(?:ena|en)|मातृरूपेण/u);

export function matchMantras(title) {
  const text = normalize(title);
  const direct = entries.map(entry => ({ entry, at: text.search(entry.pattern) })).filter(hit => hit.at >= 0);
  const topics = [];
  for (const topic of topicPatterns) {
    const match = topic.pattern.exec(text);
    if (match) topics.push({ id: topic.id, at: match.index, wholeTitle: match[0] === text });
  }
  const verse = direct[0]?.entry;
  const possibleVariant = verse?.verse.id === 'ya-devi' && !maternalForm.test(text);
  if (direct.length === 1 && !collection.test(text) && !possibleVariant &&
      topics.every(topic => verse.topics.includes(topic.id))) {
    return { exact: true, choices: [verse.verse] };
  }
  if (!direct.length && !devotional.test(text) && !topics.some(topic => topic.wholeTitle)) {
    return { exact: false, choices: [] };
  }
  const ordered = direct.map(hit => ({ at: hit.at, choices: [hit.entry.verse] }));
  for (const topic of topics) {
    const choices = entries.filter(entry => entry.topics.includes(topic.id)).map(entry => entry.verse);
    ordered.push({ at: topic.at, choices });
  }
  ordered.sort((a, b) => a.at - b.at);
  return { exact: false, choices: [...new Set(ordered.flatMap(group => group.choices))] };
}

export function suggestedVerse(title) {
  const match = matchMantras(title);
  return match.exact ? match.choices[0].words : '';
}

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

export function validWords(text) {
  return text.length <= 1800 && /[\u0904-\u0939ॐ]/u.test(text) &&
    /^[\u0900-\u097f\s.,!?‘’'()\-–—]+$/u.test(text);
}
