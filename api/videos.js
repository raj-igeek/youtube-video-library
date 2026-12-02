const crypto = require('node:crypto');

const sheetId = process.env.GOOGLE_SHEET_ID || '1kDdZxYolzorauv41pDDUxkbxXD_Xl0_dgaQIRAOmLoA';
const encode = value => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');
let cachedToken;

async function token() {
  if (cachedToken && cachedToken.expires > Date.now() + 60000) return cachedToken.value;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  if (!email || !key) throw new Error('Google Sheets connection has not been configured.');
  const now = Math.floor(Date.now() / 1000);
  const claim = `${encode({alg:'RS256',typ:'JWT'})}.${encode({iss:email,scope:'https://www.googleapis.com/auth/spreadsheets.readonly',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600})}`;
  const assertion = `${claim}.${crypto.sign('RSA-SHA256', Buffer.from(claim), key).toString('base64url')}`;
  const response = await fetch('https://oauth2.googleapis.com/token', {method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion})});
  if (!response.ok) throw new Error('Google authentication failed. Check the service account settings.');
  const data = await response.json();
  cachedToken = {value:data.access_token,expires:Date.now()+data.expires_in*1000};
  return cachedToken.value;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') { res.statusCode=405; return res.end('Method not allowed'); }
  try {
    const accessToken = await token();
    const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent("'YT'!A1:AE")}`, {headers:{Authorization:`Bearer ${accessToken}`}});
    if (!response.ok) throw new Error('Unable to read the YT tab. Check that the sheet is shared with the service account.');
    const data = await response.json();
    const rows = data.values || [];
    const headers = (rows[0] || []).map(header => String(header).trim().toLowerCase());
    const column = (row, name) => { const index = headers.indexOf(name); return index < 0 ? '' : String(row[index] ?? '').trim(); };
    const videos = rows.slice(1).filter(r => r[6] && r[2]).map(r => ({handle:r[0]||'',channel:String(r[1]||r[0]||'Unknown channel').trim()||'Unknown channel',title:r[2]||'',description:r[3]||'',thumbnail:r[4]||'',date:r[5]||'',id:r[6]||'',url:`https://www.youtube.com/watch?v=${encodeURIComponent(String(r[6]).trim())}`,tags:r[8]||'',views:r[9]||'',likes:r[10]||'',engagement:r[11]||'',duration:r[12]||'',channelLogo:column(r,'channel logo'),subscribers:column(r,'subscriber'),totalVideos:column(r,'total video'),country:column(r,'country'),category:column(r,'video category')}));
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','no-store, max-age=0');
    res.setHeader('CDN-Cache-Control','no-store');
    res.setHeader('Vercel-CDN-Cache-Control','no-store');
    res.end(JSON.stringify({videos}));
  } catch (error) {
    res.statusCode=503;
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','no-store');
    res.end(JSON.stringify({error: error.message.includes('configured') || error.message.includes('Unable to read') ? error.message : 'Could not connect to Google Sheets. Check the server configuration.'}));
  }
};
