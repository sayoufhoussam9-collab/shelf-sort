// node tools/build.js  -> dist/ (index.html, manifest, service worker, icons)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), src = path.join(root, 'src'), dist = path.join(root, 'dist');
const levels = JSON.parse(fs.readFileSync(path.join(root, 'levels', 'levels.json'), 'utf8')).map(l => { const o = { ...l }; delete o.sol; return o; });
const core = fs.readFileSync(path.join(src, 'core.js'), 'utf8');
const html = fs.readFileSync(path.join(src, 'game.html'), 'utf8').replace('/*CORE*/', () => core).replace('/*LEVELS*/[]', () => JSON.stringify(levels));
fs.mkdirSync(path.join(dist, 'icons'), { recursive: true });
fs.writeFileSync(path.join(dist, 'artifact.html'), html); // single-file copy for the claude.ai artifact
const ver = crypto.createHash('sha1').update(html).digest('hex').slice(0, 10);
const head = '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icons/apple-touch-icon.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';
const reg = "if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));";
fs.writeFileSync(path.join(dist, 'index.html'), html.replace('<!--PWA-->', head).replace('/*SW*/', reg));
fs.writeFileSync(path.join(dist, 'manifest.webmanifest'), JSON.stringify({ name: 'Shelf Sort', short_name: 'Shelf Sort', start_url: './', scope: './', display: 'standalone', orientation: 'portrait', background_color: '#f0c27f', theme_color: '#3b2416', icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 1));
fs.writeFileSync(path.join(dist, 'sw.js'), `const C='shelfsort-${ver}',F=['./','index.html','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(u.origin!==location.origin)return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put('index.html',cp));return r}).catch(()=>caches.match('index.html')));return}
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
`);
for (const f of fs.readdirSync(path.join(src, 'icons'))) fs.copyFileSync(path.join(src, 'icons', f), path.join(dist, 'icons', f));
console.log('built', levels.length, 'levels, cache', ver);
