/* App do portfólio: abre sem internet com a última versão vista.
   - Páginas e dados do banco: busca na internet primeiro; sem conexão, usa a última cópia.
   - Fotos do banco e fontes: guarda depois da primeira vez.
   - Nada da área de edição (pedidos com login) é guardado. */
const VERSAO = 'portfolio-v1';
const BASICO = ['./', './index.html', './manifest.webmanifest', './icone-192.png', './icone-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASICO)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function redePrimeiro(req, chave){
  const c = await caches.open(VERSAO);
  try {
    const r = await fetch(req);
    if (r && r.ok) c.put(chave || req, r.clone());
    return r;
  } catch (err) {
    const salvo = await c.match(chave || req, { ignoreSearch: !chave && req.mode === 'navigate' });
    if (salvo) return salvo;
    if (req.mode === 'navigate'){ const idx = await c.match('./index.html') || await c.match('./'); if (idx) return idx; }
    throw err;
  }
}
async function guardadoPrimeiro(req){
  const c = await caches.open(VERSAO);
  const salvo = await c.match(req);
  if (salvo) return salvo;
  const r = await fetch(req);
  if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.headers.get('authorization')) return;               // área de edição: nunca guardar
  const u = new URL(req.url);

  if (u.origin === location.origin){
    if (/admin\.html$/.test(u.pathname)) return;               // a edição não funciona sem internet
    if (req.mode === 'navigate') return e.respondWith(redePrimeiro(req, new Request('./index.html')));
    return e.respondWith(redePrimeiro(req));
  }
  if (/\.supabase\.co$/.test(u.hostname)){
    if (u.pathname.startsWith('/storage/v1/object/public/')) return e.respondWith(guardadoPrimeiro(req));
    if (u.pathname.startsWith('/rest/v1/portfolio_produtos')) return e.respondWith(redePrimeiro(req));
    return;
  }
  if (u.hostname === 'cdn.jsdelivr.net') return e.respondWith(guardadoPrimeiro(req));
});
