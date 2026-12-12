// Najwa AI — © 2026 Bandar Altariqi. All rights reserved.
// Licensed under the Najwa AI License (see LICENSE): non-commercial use only;
// keep the Najwa AI name and the "Najwa AI by Bandar Altariqi" credit; no rebranding.

// Records the website's demo video (site/demo.mp4, and its poster
// site/demo.jpg) from the real interface: stage.html shows the app (www/) in
// a computer window and a phone, and stage.js plays each feature. Every frame
// is drawn at its exact time and photographed, so the video is smooth on any
// machine; ffmpeg joins the frames into an MP4 that phones and Safari play
// (H.264 Main 4.0, 30 fps, 1920×1080), with the music of the earlier demo
// (music.m4a).
//
//   npm run build:web && node scripts/demo-video/record.js [--preview]
//
// --preview writes a few still frames only (scratch folder), to check a scene.
// Needs Playwright with Chromium and ffmpeg (neither is a dependency of the app).

const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.join(__dirname, '..', '..');
const www = path.join(root, 'www');
const site = path.join(root, 'site');
const FPS = 30;
const preview = process.argv.includes('--preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

function file(url) {
  const p = decodeURIComponent(url.split('?')[0]);
  if (p === '/demo-video/icon.png') return path.join(root, 'build', 'icon.png');
  if (p.startsWith('/demo-video/')) return path.join(__dirname, p.slice('/demo-video/'.length));
  return path.join(www, p.replace(/\/$/, '/index.html'));
}

const srv = http.createServer((req, res) => {
  const f = file(req.url);
  fs.readFile(f, (e, b) => {
    if (e) { res.statusCode = 404; return res.end(); }
    res.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream');
    res.end(b);
  });
}).listen(0, async () => {
  const frames = fs.mkdtempSync(path.join(os.tmpdir(), 'najwa-demo-'));
  const browser = await chromium.launch();
  // The stage reaches into the app's page (stage.js), which its security policy would refuse.
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, bypassCSP: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${srv.address().port}/demo-video/stage.html`);
  await page.waitForFunction(() => window.Demo && window.Demo.ready(), null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const duration = await page.evaluate(() => window.Demo.DURATION);

  const times = preview ? (process.argv[process.argv.indexOf('--preview') + 1] || '1,5,9,12,16,20,24,27,31,36,40,44,48').split(',').map(Number) : null;
  const total = preview ? times.length : Math.round(duration * FPS);
  for (let i = 0; i < total; i++) {
    const t = preview ? times[i] : i / FPS;
    await page.evaluate((x) => window.Demo.render(x), t);
    await page.screenshot({ path: path.join(frames, `${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    if (!preview && i % 150 === 0) console.log(`frame ${i}/${total}`);
  }
  await browser.close();
  srv.close();
  if (errors.length) console.log('page errors:', errors.slice(0, 5));

  if (preview) {
    const out = process.env.DEMO_PREVIEW_DIR || frames;
    fs.mkdirSync(out, { recursive: true });
    times.forEach((t, i) => fs.copyFileSync(path.join(frames, `${String(i).padStart(5, '0')}.jpg`), path.join(out, `t${t}.jpg`)));
    console.log(`preview frames in ${out}`);
    return;
  }

  // The earlier demo's music: played once, then again from the start with a
  // 2-second crossfade (its own ending fades), cut to the new length and faded out.
  const music = path.join(__dirname, 'music.m4a');
  const out = path.join(site, 'demo.mp4');
  const args = ['-y', '-v', 'error', '-framerate', String(FPS), '-i', path.join(frames, '%05d.jpg')];
  const withMusic = fs.existsSync(music);
  if (withMusic) {
    args.push('-i', music, '-i', music, '-filter_complex',
      `[1:a]atrim=0:34.5,asetpts=PTS-STARTPTS[a1];[2:a]atrim=0:${Math.max(4, duration - 30).toFixed(1)},asetpts=PTS-STARTPTS[a2];` +
      `[a1][a2]acrossfade=d=2[m];[m]atrim=0:${duration.toFixed(2)},afade=t=in:d=0.5,afade=t=out:st=${(duration - 2.5).toFixed(2)}:d=2.5[a]`,
      '-map', '0:v', '-map', '[a]', '-c:a', 'aac', '-b:a', '128k');
  } else args.push('-map', '0:v');
  args.push('-c:v', 'libx264', '-profile:v', 'main', '-level', '4.0', '-pix_fmt', 'yuv420p', '-crf', '21', '-preset', 'slow',
    '-movflags', '+faststart', '-t', duration.toFixed(2), out);
  execFileSync('ffmpeg', args, { stdio: 'inherit' });
  // The poster: the moment both devices show the same chat.
  fs.copyFileSync(path.join(frames, `${String(Math.round(8.2 * FPS)).padStart(5, '0')}.jpg`), path.join(site, 'demo.jpg'));
  fs.rmSync(frames, { recursive: true, force: true });
  console.log(`wrote site/demo.mp4 (${duration.toFixed(1)} s) and site/demo.jpg`);
});
