if (isSecureContext && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(new URL('../sw.js', import.meta.url))
    .catch(error => console.warn('MONACa service worker registration failed.', error));
}
