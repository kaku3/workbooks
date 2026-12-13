import {contentBase} from '../scripts/content-base.js';

const video = document.querySelector('.help-promo');
const assets = new URL(`${video.dataset.workbook}/assets/`, contentBase);
video.poster = new URL('ogp.png', assets).href;
video.src = new URL('promo.mp4', assets).href;
