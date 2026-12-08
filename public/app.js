const $ = selector => document.querySelector(selector);
const grid = $('#grid'), status = $('#status'), dialog = $('#detail');
let videos = [], toastTimer, activeChannel = '';
const element = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
function uploadTimestamp(value) {
  const match=String(value || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i);
  if (!match) return null;
  let hour=Number(match[4] || 0); const meridiem=(match[7] || '').toUpperCase();
  if (meridiem) { if(hour<1 || hour>12) return null; hour=hour%12+(meridiem==='PM'?12:0); }
  if (hour>23 || Number(match[5] || 0)>59 || Number(match[6] || 0)>59) return null;
  const year=Number(match[1]), month=Number(match[2]), day=Number(match[3]);
  const timestamp=Date.UTC(year,month-1,day,hour,Number(match[5] || 0),Number(match[6] || 0));
  const date=new Date(timestamp);
  return date.getUTCFullYear()===year && date.getUTCMonth()===month-1 && date.getUTCDate()===day ? timestamp - 330*60000 : null;
}
function uploadLabel(value) { const text=String(value || '').trim(); return text ? `${text}${/^\d{4}-\d{2}-\d{2}[ T]\d{1,2}:\d{2}/i.test(text)?' IST':''}` : 'Date unavailable'; }
function publishedVideos(now=Date.now()) { return videos.filter(video=>{const timestamp=uploadTimestamp(video.date);return timestamp===null || timestamp<=now;}); }
function newestFirst(a,b) { const left=uploadTimestamp(a.date), right=uploadTimestamp(b.date); if(left===null) return right===null?0:1; if(right===null) return -1; return right-left; }
const thumb = video => /^[-\w]{11}$/.test(video.id) ? `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg` : '';
const image = video => { const img = element('img','thumb'); img.src=thumb(video); img.alt=''; img.loading='lazy'; return img; };
function avatar(video, className='avatar') { const wrap=element('span',className); wrap.textContent=(video.channel || '?').trim().charAt(0).toUpperCase() || '?'; try { const url=new URL(video.channelLogo); if(url.protocol==='https:') { const img=element('img'); img.alt=''; img.loading='lazy'; img.referrerPolicy='no-referrer'; img.addEventListener('error',()=>img.remove()); img.src=url.href; wrap.append(img); } } catch {} return wrap; }
function applyTheme(theme) { document.documentElement.dataset.theme=theme; const button=$('#theme'); button.querySelector('.theme-label').textContent=theme==='dark'?'Dark mode':'Light mode'; button.setAttribute('aria-label',`Switch to ${theme==='dark'?'light':'dark'} mode`); button.setAttribute('aria-pressed',String(theme==='dark')); try { localStorage.setItem('video-library-theme',theme); } catch {} }
let initialTheme='dark'; try { const saved=localStorage.getItem('video-library-theme'); if(saved==='light'||saved==='dark') initialTheme=saved; } catch {} applyTheme(initialTheme);
$('#theme').addEventListener('click',()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark'));
function renderChannels() {
  const container=$('#channels'); container.replaceChildren();
  const published=publishedVideos(), groups=new Map();
  // Prefer the newest available value for each field, filling gaps from older rows.
  for(const video of [...published].sort(newestFirst)) {
    let group=groups.get(video.channel);
    if(!group){group={video:{...video},count:0};groups.set(video.channel,group);}
    group.count++;
    for(const field of ['channelLogo','subscribers','totalVideos','country']) {
      if(!group.video[field] && video[field]) group.video[field]=video[field];
    }
  }
  const add=(label,channel,count,video)=>{
    const button=element('button','channel-chip'+(activeChannel===channel?' active':''));
    button.type='button';button.setAttribute('aria-pressed',String(activeChannel===channel));
    const head=element('span','channel-card-head');
    if(video) head.append(avatar(video,'chip-avatar'));
    head.append(element('span','chip-label',label));
    const badge=element('span','chip-count',String(count));badge.title='Tracked uploads in this library';
    head.append(badge);button.append(head);
    if(video){
      const stats=element('span','channel-stats');
      const metric=(label,value)=>{const item=element('span','channel-metric');item.append(element('span','metric-label',label),element('span','metric-value',value));return item;};
      stats.append(metric('Subscribers',formatViews(video.subscribers)),metric('Videos',formatViews(video.totalVideos)),metric('Country',video.country || '—'));
      button.append(stats);
    }
    button.addEventListener('click',()=>{activeChannel=channel;renderChannels();render();});container.append(button);
  };
  add('All channels','',published.length);
  [...groups.entries()].sort((a,b)=>a[0].localeCompare(b[0])).forEach(([channel,group])=>add(channel,channel,group.count,group.video));
}
function notify(message) { const toast=dialog.open?$('#detail-toast'):$('#toast'); $('#detail-toast').classList.remove('show'); $('#toast').classList.remove('show'); toast.textContent=message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>toast.classList.remove('show'),2200); }
async function copy(value) { try { if (!navigator.clipboard || !window.isSecureContext) throw new Error('Clipboard unavailable'); await navigator.clipboard.writeText(value); notify('Copied to clipboard'); } catch { const input=element('textarea'); input.value=value; input.setAttribute('readonly',''); input.style.cssText='position:fixed;top:0;left:-9999px;opacity:0'; (dialog.open?dialog:document.body).append(input); input.select(); let copied=false; try { copied=document.execCommand('copy'); } catch {} input.remove(); notify(copied?'Copied to clipboard':'Could not copy. Please select and copy the text.'); } }
function field(parent, label, value) { const wrap=element('section','detail-field'); const head=element('div','field-head'); head.append(element('h3','',label)); const button=element('button','copy','Copy'); button.type='button'; button.addEventListener('click',()=>copy(value || '')); head.append(button); wrap.append(head,element('div','field-value',value || 'Not available')); parent.append(wrap); }
function durationLabel(value) { const text=String(value || '').trim(); if(!text) return ''; if(/^\d+:\d{2}(?::\d{2})?$/.test(text)) return text; const match=text.match(/^(?:(\d+)h\s*)?(?:(\d+)m\s*)?(?:(\d+)s)?$/i); if(!match || !match.slice(1).some(Boolean)) return text; const hours=Number(match[1] || 0), minutes=Number(match[2] || 0), seconds=Number(match[3] || 0); if(minutes>=60 || seconds>=60) return text; return hours ? `${hours}:${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}` : `${minutes}:${String(seconds).padStart(2,'0')}`; }
function durationSeconds(value) { const text=String(value || '').trim(); const parts=text.split(':'); if(/^\d+:\d{2}(?::\d{2})?$/.test(text)) return parts.reduce((sum,part)=>sum*60+Number(part),0); const match=text.match(/^(?:(\d+)h\s*)?(?:(\d+)m\s*)?(?:(\d+)s)?$/i); return match && match.slice(1).some(Boolean) ? Number(match[1]||0)*3600+Number(match[2]||0)*60+Number(match[3]||0) : null; }
function durationMatches(value, range) { if(range==='all') return true; const seconds=durationSeconds(value); if(seconds===null) return false; if(range==='short') return seconds<60; if(range==='1-5') return seconds>=60 && seconds<300; if(range==='5-20') return seconds>=300 && seconds<1200; if(range==='20-60') return seconds>=1200 && seconds<3600; return range==='60+' && seconds>=3600; }
function viewCount(value) {
  const text=String(value ?? '').trim().replace(/,/g,'');
  const match=text.match(/^(\d+(?:\.\d+)?)\s*([kmb])?$/i);
  if(!match) return null;
  const count=Number(match[1])*({k:1000,m:1000000,b:1000000000}[String(match[2] || '').toLowerCase()] || 1);
  return Number.isFinite(count) ? count : null;
}
function compareViews(a,b,direction) {
  const left=viewCount(a.views), right=viewCount(b.views);
  if(left===null || right===null) return left===right ? newestFirst(a,b) : left===null ? 1 : -1;
  return (direction==='high' ? right-left : left-right) || newestFirst(a,b);
}
function formatViews(value) { const text=String(value ?? '').trim(); if(!text) return '—'; if(!/^\d[\d,]*(?:\.\d+)?$/.test(text)) return text; const count=Number(text.replace(/,/g,'')); if(!Number.isFinite(count)) return text; return count>=1000 ? new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(count) : String(count); }
function setupFilter(rootId, onChange) {
  const root=$(rootId), trigger=root.querySelector('.filter-trigger'), menu=root.querySelector('.filter-menu');
  const options=[...menu.querySelectorAll('[role="menuitemradio"]')];
  options.forEach(option=>option.classList.add('filter-option'));
  let value='all';
  const close=()=>{menu.hidden=true;trigger.setAttribute('aria-expanded','false');};
  const open=()=>{document.querySelectorAll('.custom-select').forEach(other=>{if(other!==root){other.querySelector('.filter-menu').hidden=true;other.querySelector('.filter-trigger').setAttribute('aria-expanded','false');}});menu.hidden=false;trigger.setAttribute('aria-expanded','true');};
  function select(next) { const selected=options.find(option=>option.dataset.value===next); if(!selected)return; value=next; trigger.querySelector('.filter-current').textContent=selected.textContent; options.forEach(option=>option.setAttribute('aria-checked',String(option===selected))); close(); onChange(); }
  trigger.addEventListener('click',()=>menu.hidden?open():close());
  trigger.addEventListener('keydown',event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();open();(event.key==='ArrowDown'?options[0]:options.at(-1)).focus();}else if(event.key==='Escape'&&!menu.hidden){event.preventDefault();close();}});
  menu.addEventListener('keydown',event=>{const index=options.indexOf(document.activeElement); if(event.key==='Escape'){event.preventDefault();close();trigger.focus();}else if(event.key==='Tab'){close();}else if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();let next=event.key==='Home'?0:event.key==='End'?options.length-1:event.key==='ArrowDown'?(index+1)%options.length:(index-1+options.length)%options.length;options[next].focus();}});
  options.forEach(option=>option.addEventListener('click',()=>{select(option.dataset.value);trigger.focus();}));
  document.addEventListener('click',event=>{if(!root.contains(event.target))close();});
  close(); return {get value(){return value;},select};
}
function videoThumbnail(video) { const wrap=element('div','thumbnail-wrap'); wrap.append(image(video)); const duration=durationLabel(video.duration); if(duration) { const badge=element('span','duration-badge',duration); badge.setAttribute('aria-label',`Video duration ${video.duration}`); wrap.append(badge); } const play=element('span','play-indicator','▶'); play.setAttribute('aria-hidden','true'); wrap.append(play); return wrap; }
function dateMatches(value, range, selectedDate) {
  if (range==='all' || (range==='custom' && !selectedDate)) return true;
  const uploadDate=String(value || '').trim().slice(0,10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(uploadDate)) return false;
  if (range==='custom') return uploadDate===selectedDate;
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const part=type=>parts.find(item=>item.type===type).value;
  const today=`${part('year')}-${part('month')}-${part('day')}`;
  const offset=range==='yesterday'?1:range==='7'?6:range==='30'?29:0;
  const earliest=new Date(Date.parse(`${today}T00:00:00Z`)-offset*86400000).toISOString().slice(0,10);
  return range==='yesterday' ? uploadDate===earliest : uploadDate>=earliest && uploadDate<=today;
}
function detailPlayer(video) { const id=String(video.id || '').trim(); if(!/^[-\w]{11}$/.test(id)) { const img=image(video); img.className='detail-thumb'; return img; } const frame=element('iframe','detail-player'); frame.src=`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`; frame.title=`YouTube video player: ${video.title}`; frame.setAttribute('allow','accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'); frame.setAttribute('allowfullscreen',''); frame.referrerPolicy='strict-origin-when-cross-origin'; return frame; }
function channelUrl(handle) {
  const name=String(handle ?? '').trim().replace(/^@/,'');
  return name && /^[\p{L}\p{M}\p{N}_.-]+$/u.test(name) ? `https://www.youtube.com/@${encodeURIComponent(name)}` : '';
}
function showDetail(video) {
  const target=$('#detail-content');target.replaceChildren();$('.detail-scroll').scrollTop=0;
  target.append(detailPlayer(video),element('h2','detail-title',video.title));
  const profile={...video};
  for(const row of publishedVideos().filter(v=>v.channel===video.channel).sort(newestFirst)) {
    for(const key of ['channelLogo','subscribers','totalVideos']) if(row[key] && !profile[key]) profile[key]=row[key];
  }
  const channel=element('div','detail-channel');
  const href=channelUrl(video.handle);
  const identity=element(href?'a':'div','detail-channel-identity');
  if(href){identity.href=href;identity.target='_blank';identity.rel='noopener noreferrer';identity.setAttribute('aria-label',`Open ${video.channel} on YouTube (opens in a new tab)`);}
  identity.append(avatar(profile),element('span','detail-channel-name',video.channel));
  const channelStats=element('div','detail-channel-stats');
  const channelStat=(label,value)=>{const item=element('span','detail-channel-stat');item.append(element('span','detail-channel-stat-value',value),element('span','detail-channel-stat-label',label));return item;};
  channelStats.append(channelStat('subscribers',formatViews(profile.subscribers)),channelStat('total videos',formatViews(profile.totalVideos)));
  channel.append(identity,channelStats);target.append(channel);
  const metrics=element('dl','detail-metrics');
  const metric=(label,value,extra='')=>{const item=element('div','detail-metric '+extra);item.append(element('dt','detail-metric-label',label),element('dd','detail-metric-value',value));return item;};
  metrics.append(metric('Uploaded',uploadLabel(video.date),'detail-metric-upload'),metric('Views',formatViews(video.views)),metric('Likes',formatViews(video.likes)),metric('Engagement',String(video.engagement ?? '').trim() || '—'),metric('Duration',String(video.duration ?? '').trim() || '—'),metric('Category',String(video.category ?? '').trim() || '—','detail-metric-category'));
  target.append(metrics);
  const watch=element('a','watch','Watch on YouTube');watch.href=video.url;watch.target='_blank';watch.rel='noopener noreferrer';target.append(watch);
  field(target,'Title',video.title);field(target,'Description',video.description);field(target,'Tags',video.tags);field(target,'Video link',video.url);field(target,'Channel handle',video.handle);field(target,'Video ID',video.id);dialog.showModal();
}
function dateGroupLabel(key) {
  if(!key) return 'Date unavailable';
  const date=new Date(key+'T00:00:00Z');
  const formatted=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(date);
  const prefix=dateMatches(key,'today','')?'Today':dateMatches(key,'yesterday','')?'Yesterday':'';
  return prefix ? prefix+' · '+formatted : formatted;
}
function videoCard(v,index) {
  const card=element('article','card');card.style.setProperty('--card-delay',Math.min(index,8)*45+'ms');card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-label','View details for '+v.title);
  const body=element('div','card-body'),info=element('div','channel-info'),details=element('div','channel-text');
  details.append(element('span','channel-name',v.channel),element('span','upload-date','Uploaded: '+uploadLabel(v.date)));
  info.append(avatar(v),details);body.append(info,element('h3','',v.title));
  const bottom=element('div','card-bottom');bottom.append(element('span','',formatViews(v.views)+' views'),element('span','view-detail','View details'));body.append(bottom);
  card.append(videoThumbnail(v),body);card.addEventListener('click',()=>showDetail(v));card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();showDetail(v);}});return card;
}

function showEmptyState() {
  status.replaceChildren();
  const hasFilters=dateFilter.value!=='all' || durationFilter.value!=='all' || !!activeChannel;
  const panel=element('div','empty-state');
  const icon=element('span','empty-icon','⌕');icon.setAttribute('aria-hidden','true');
  panel.append(icon,element('h3','empty-title',hasFilters?'No videos found':'No videos yet'));
  panel.append(element('p','empty-description',hasFilters?'No uploads match your selected filters. Try changing them or see all tracked videos.':'There are no available uploads in your Google Sheet right now. Refresh to check again.'));
  if(hasFilters){
    const filters=element('div','empty-filters');filters.setAttribute('aria-label','Active filters');
    if(activeChannel) filters.append(element('span','empty-filter',activeChannel));
    if(dateFilter.value!=='all') filters.append(element('span','empty-filter',dateFilter.value==='custom' && $('#upload-date').value ? $('#upload-date').value : $('#date-filter .filter-current').textContent));
    if(durationFilter.value!=='all') filters.append(element('span','empty-filter',$('#duration-filter .filter-current').textContent));
    panel.append(filters);
  }
  const action=element('button','empty-action',hasFilters?'Clear filters':'Refresh videos');action.type='button';
  action.addEventListener('click',()=>{if(hasFilters)$('#clear-filters').click();else load();});panel.append(action);status.append(panel);
}

function render() {
  const range=dateFilter.value,selectedDate=$('#upload-date').value;
  $('#custom-date-filter').hidden=range!=='custom';$('#clear-filters').disabled=range==='all' && durationFilter.value==='all' && viewsFilter.value==='all' && !activeChannel;
  const shown=publishedVideos().filter(v=>(!activeChannel || v.channel===activeChannel) && dateMatches(v.date,range,selectedDate) && durationMatches(v.duration,durationFilter.value)).sort(viewsFilter.value==='all' ? newestFirst : (a,b)=>compareViews(a,b,viewsFilter.value));
  grid.replaceChildren();grid.classList.add('grouped');$('#count').textContent=shown.length+' '+(shown.length===1?'video':'videos');
  if(shown.length) status.replaceChildren(); else showEmptyState();
  if(viewsFilter.value!=='all') {
    const cards=element('div','date-videos-grid');
    shown.forEach((video,index)=>cards.append(videoCard(video,index)));
    grid.append(cards);
    return;
  }
  const groups=new Map();for(const video of shown){const key=uploadTimestamp(video.date)===null?'':String(video.date).trim().slice(0,10);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(video);}
  for(const [date,items] of groups){
    const section=element('section','date-group'),heading=element('div','date-group-heading');
    heading.append(element('h3','date-group-title',dateGroupLabel(date)),element('span','date-group-count',items.length+' '+(items.length===1?'video':'videos')));
    const cards=element('div','date-videos-grid');items.forEach((video,index)=>cards.append(videoCard(video,index)));
    section.append(heading,cards);grid.append(section);
  }
}
function showLoading() {
  const placeholders=Array.from({length:3},()=>{ const card=element('div','skeleton-card'); card.setAttribute('aria-hidden','true'); const thumb=element('div','skeleton-thumb shimmer'); const body=element('div','skeleton-body'); const top=element('div','skeleton-top'); top.append(element('span','skeleton-avatar shimmer'),element('span','skeleton-line skeleton-channel shimmer')); body.append(top,element('div','skeleton-line shimmer'),element('div','skeleton-line skeleton-short shimmer')); card.append(thumb,body); return card; });
  grid.classList.remove('grouped'); status.classList.add('visually-hidden'); status.textContent='Refreshing tracked videos'; grid.setAttribute('aria-busy','true'); grid.replaceChildren(...placeholders); const button=$('#refresh'); button.disabled=true; button.classList.add('is-loading'); button.innerHTML='<span class="refresh-icon" aria-hidden="true">↻</span> Refreshing';
}
async function load() { showLoading(); try { const res=await fetch(`/api/videos?fresh=${Date.now()}`,{cache:'no-store'}); const data=await res.json(); if(!res.ok) throw new Error(data.error || 'Could not load videos.'); videos=data.videos; if(activeChannel && !videos.some(video=>video.channel===activeChannel)) activeChannel=''; $('.source').innerHTML='<span class="dot"></span> GOOGLE SHEET CONNECTED'; status.classList.remove('visually-hidden'); renderChannels(); render(); } catch(error) { grid.replaceChildren(); $('.source').textContent='SHEET CONNECTION NEEDED'; status.classList.remove('visually-hidden'); status.textContent=error.message; $('#count').textContent='—'; } finally { grid.removeAttribute('aria-busy'); const button=$('#refresh'); button.disabled=false; button.classList.remove('is-loading'); button.innerHTML='↻ &nbsp; Refresh'; } }
const dateFilter=setupFilter('#date-filter',render); const durationFilter=setupFilter('#duration-filter',render); const viewsFilter=setupFilter('#views-filter',render); $('#upload-date').addEventListener('change',render); $('#clear-date').addEventListener('click',()=>{$('#upload-date').value='';dateFilter.select('all');}); $('#clear-filters').addEventListener('click',()=>{activeChannel='';$('#upload-date').value='';dateFilter.select('all');durationFilter.select('all');viewsFilter.select('all');renderChannels();}); $('#refresh').addEventListener('click',load); $('#close').addEventListener('click',()=>dialog.close()); dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();}); dialog.addEventListener('close',()=>$('#detail-content .detail-player')?.remove()); load();

// Reveal scheduled rows when their IST upload time passes, without interrupting loading.
let lastPublicationCheck=Date.now();
setInterval(()=>{const now=Date.now();const newlyPublished=videos.some(video=>{const timestamp=uploadTimestamp(video.date);return timestamp!==null && timestamp>lastPublicationCheck && timestamp<=now;});lastPublicationCheck=now;if(newlyPublished && !$('#refresh').disabled){renderChannels();render();}},30000);
