export const DRILL_PROFILES=Object.freeze({
 'design-layer-drill':'atelier','jyunban-drill':'atelier','organize-drill':'atelier',
 'shiten-drill':'cafe','zukai-drill':'cafe',
 'design-block-drill':null,'report-drill':null,'clearer-explanation-drill':null,
 'learn-with-ai':null,'commu-checker':null,
});
export const PLAYLISTS=Object.freeze(Object.fromEntries(['atelier','cafe'].map(profile=>[profile,[1,2,3].map(n=>`${profile}_${String(n).padStart(2,'0')}`)])));

// Game-specific cues operate independently of the place playlists.
export const DRILL_MUSIC_CUES = Object.freeze({
  'design-block-drill': Object.freeze({
    title: 'design_block_02',
    dialogue: 'design_block_03',
    workspace: 'design_block_01',
  }),
  'clearer-explanation-drill': Object.freeze({
    title: 'reception_05',
    '読み手と主題': 'reception_01',
    '依頼・案内・引き継ぎ': 'reception_03',
    '進捗・見積もり・遅延': 'reception_04',
    '不具合・障害・影響': 'reception_06',
    '謝罪・訂正・対応の約束': 'reception_07',
    '炎上・認識違い・信頼の立て直し': 'reception_02',
  }),
});
