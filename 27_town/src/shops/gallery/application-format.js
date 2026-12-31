export const applicationTerms = '2026-12-31';
export const titleLimit = 40;
export const pixelBytes = 32 * 32 * 4;
const titleSegments = new Intl.Segmenter('ja', {granularity: 'grapheme'});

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
