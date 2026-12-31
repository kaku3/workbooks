export const applicationTerms = '2026-12-31';
export const titleLimit = 40;
export const pixelBytes = 32 * 32 * 4;
const titleSegments = new Intl.Segmenter('ja', {granularity: 'grapheme'});

// Keep this day number in sync with the D1 gallery_application_claim_after_insert trigger.
export function galleryJstDay(now = Date.now()) {
  return Math.floor((now + 9 * 3600_000) / 86400_000);
}

export function measureTitle(value, limit = Infinity) {
  let text = '';
  let width = 0;
  for (const {segment} of titleSegments.segment(value)) {
    const cells = /^[\u0020-\u007e\uff61-\uff9f]+$/u.test(segment) ? 1 : 2;
    if (width + cells > limit) break;
    width += cells;
    text += segment;
  }
  return {text, width};
}
