# Competitor Video Tracker

A YouTube competitor video tracker powered by the `YT` tab of a Google Sheet. Visitors can filter by channel, switch between light and dark modes, open video details, and copy the title, description, tags, link, handle, and video ID. The API reads columns A–AE of the `YT` tab, including the `Channel logo` column. It does not modify the spreadsheet.

## Connect Google Sheets

1. In Google Cloud, create or select a project, enable the Google Sheets API, and create a service account with a JSON key.
2. Share the spreadsheet with the service account email as **Viewer**. The workbook can stay private. Note that this grants the service account access to the workbook, including other tabs; the website endpoint is coded to return only the YT tab.
3. Set the following Vercel environment variables (do not put keys in source files):
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL`: the service account's `client_email`.
   - `GOOGLE_PRIVATE_KEY`: the JSON key's `private_key` (either actual newlines or literal `\n` sequences).
   - `GOOGLE_SHEET_ID`: optional; defaults to the spreadsheet ID provided for this project.
4. Deploy this directory as a Vercel project. Node.js 18+ is required. The endpoint reads the latest sheet data when the page loads or the Refresh button is pressed.

The website and the video data returned by its endpoint are public to anyone with the deployment URL unless you add access control. Sharing the sheet with the service account does not make the sheet itself public.

## Local development

Run `npm ci`, set the Sheets environment variables in your shell, then run `npm start` and open `http://localhost:3000`. Run `npm run check` for syntax checks.

## Mantra audio

Open `/clone` from the header and paste a YouTube video link. The app looks for public captions on that video and loads the complete readable track in its original script. It labels automatic captions. You can review the words and download a new synthesized WAV, including Punjabi vocals for Gurmukhi captions. The recording itself is generated locally.

If YouTube does not return readable captions, the page shows the result of the lookup. An identifiable traditional mantra can use a labeled library verse. For a compilation, the page offers relevant traditional verses to choose from. Public transcript access depends on the video and YouTube's response. Exporting a new recording does not grant rights to a song's lyrics.

The first render loads the voice engine and its language data (about 24 MB before compression). Local startup and the Vercel build copy the pinned [eSpeak NG Emscripten package](https://github.com/echogarden-project/espeak-ng-emscripten/tree/ea36b43595facf07f1c5dc487b9f0de3340c1b5e) into the static site, including its GPL license and source/build information in `/voice-engine/`. Audio generation requires no API key.
