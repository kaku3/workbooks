const scope = new URL(self.registration.scope);
const cachePrefix = `monaca:${scope.pathname}:`;
const cacheName = `${cachePrefix}36`;

const appDirectories = ['', 'games/game-jump-man/', 'games/game-tower-20/', 'games/math/'];
const appFiles = ['index.html', 'manifest.webmanifest', 'favicon.png', 'icon-192.png', 'icon-512.png'];
const cachedFiles = [
  ...appDirectories.flatMap(directory => appFiles.map(file => directory + file)),
  'credits.html',
  'common/arcade-menu.js',
  'common/arcade-room.js',
  'common/audio.js',
  'common/DotGothic16.OFL.txt',
  'common/DotGothic16-subset.ttf',
  'common/input.js',
  'common/LilitaOne-OFL.txt',
  'common/LilitaOne-Regular.ttf',
  'common/math-games.js',
  'common/pwa.js',
  'common/ranking.js',
  'common/random.js',
  'common/stage.js',
  'common/storage.js',
  'common/styles.css',
  'common/three.LICENSE.txt',
  'common/three.module.min.js',
  ...[
    'dog-mesh.js', 'favicon-poly.png', 'game.js', 'model-mesh.js', 'model-orbit.js', 'models.js', 'music.js', 'thumbnail.webp', 'wireframe.js',
  ].map(file => 'games/math/' + file),
  ...[
    'background.js', 'card-art.js', 'cards.js', 'character-art.js', 'character-figurines.webp', 'characters.js', 'charge-art.js', 'combo-art.js',
    'figurine.js', 'fork-figurine.webp', 'game.js', 'hazard-art.js', 'hazards.js', 'music.js', 'platform-art.js', 'preview-backdrop.js', 'rules.js', 'scene.js', 'thumbnail.webp',
    'village-diorama.webp', 'town-diorama.webp', 'city-diorama.webp', 'mountain-diorama.webp',
    'forest-diorama.webp', 'desert-diorama.webp', 'coast-diorama.webp', 'upper-sky-diorama.webp',
  ].map(file => 'games/game-jump-man/' + file),
  ...[
    'balance.js', 'CinzelDecorative-Bold.ttf', 'game.js', 'layout.js',
    'maze-clear-summit.webp', 'maze-outside.webp', 'maze-title-forest.webp', 'maze-title-leaves.webp', 'music.js', 'rules.js',
    'scene.js', 'style.css', 'thumbnail.webp', 'tower-rules.js',
  ].map(file => 'games/game-tower-20/' + file),
];
const appURLs = cachedFiles.map(file => new URL(file, scope).href);
const townScripts = new URL(
  scope.pathname.endsWith('/30_game-center/src/') ? '../../27_town/src/scripts/' : '../town/scripts/',
  scope,
);
// Keep coin rewards available offline when the site also serves the town.
const walletURLs = [
  'audio/audio-config.js',
  'audio/audio-manager.js',
  'audio/drill-profiles.js',
  'cloud-config.js',
  'cloud-save.js',
  'gacha-state.js',
  'prize-catalog.js',
  'rewards/coin-notice-config.js',
  'rewards/coin-notice.css',
  'rewards/coin-notice.js',
  'thinklab-rewards.js',
].map(file => new URL(file, townScripts).href);
const cachedURLs = new Set([...appURLs, ...walletURLs]);
// Cache each music track on demand to keep the install small.
const musicURLs = new Set([
  ...['title', 'fever', 'village', 'town', 'city', 'mountain', 'forest', 'desert', 'coast'].map(track =>
    `games/game-jump-man/assets/bgm-${track}.wav`),
  ...['title', 'plus-10', 'plus-single', 'minus-20', 'mul-99', 'mul-1x', 'mul-9x', 'mix'].map(track =>
    `games/math/bgm-${track}.wav`),
].map(file => new URL(file, scope).href));
const directoryIndexes = new Map(appDirectories.map(directory => [
  new URL(directory, scope).pathname,
  new URL(directory + 'index.html', scope).href,
]));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(appURLs.map(url => new Request(url, { cache: 'reload' })));
    const signal = AbortSignal.timeout?.(5000);
    await cache.addAll(walletURLs.map(url => new Request(url, { cache: 'reload', signal })))
      .catch(() => {});
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(cachePrefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;

  // The math game reads its mode from the URL. Every mode uses the same HTML.
  const cacheKey = request.mode === 'navigate'
    ? directoryIndexes.get(url.pathname) ?? url.origin + url.pathname
    : url.href;
  if (!cachedURLs.has(cacheKey) && !musicURLs.has(cacheKey)) return;

  event.respondWith(networkWithOfflineFallback(request, cacheKey, url.search));
});

async function networkWithOfflineFallback(request, cacheKey, search) {
  try {
    const response = await fetch(request);
    if (response.ok && !response.redirected && !search) {
      await caches.open(cacheName)
        .then(cache => cache.put(cacheKey, response.clone()))
        .catch(() => {});
    }
    return response;
  } catch (error) {
    const cached = await (await caches.open(cacheName)).match(cacheKey);
    if (cached) return cached;
    throw error;
  }
}
