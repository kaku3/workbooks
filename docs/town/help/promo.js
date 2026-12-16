import {contentBase} from '../scripts/content-base.js';

const video = document.querySelector('.help-promo');
const assets = new URL(`${video.dataset.workbook}/assets/`, contentBase);
video.poster = new URL('ogp.png', assets).href;
video.src = new URL('promo.mp4', assets).href;

let leaving = false;
function syncPlayback() {
  if (document.hidden || leaving) {
    if (!video.paused && !video.ended) {
      video.dataset.resumeOnForeground = 'true';
      video.pause();
    }
  } else if (video.dataset.resumeOnForeground) {
    delete video.dataset.resumeOnForeground;
    void video.play().catch(() => video.dispatchEvent(new Event('promo-resume-blocked')));
  }
}

document.addEventListener('visibilitychange', syncPlayback);
video.addEventListener('play', syncPlayback);
window.addEventListener('pagehide', () => { leaving = true; syncPlayback(); });
window.addEventListener('pageshow', () => { leaving = false; syncPlayback(); });
