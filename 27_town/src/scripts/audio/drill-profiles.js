export const DRILL_PROFILES=Object.freeze({
 'design-layer-drill':'atelier','jyunban-drill':'atelier','organize-drill':'atelier',
 'shiten-drill':'cafe','zukai-drill':'cafe',
 'design-block-drill':null,'report-drill':null,'clearer-explanation-drill':null,
 'learn-with-ai':null,'commu-checker':null,
});
export const PLAYLISTS=Object.freeze(Object.fromEntries(['atelier','cafe'].map(profile=>[profile,[1,2,3].map(n=>`${profile}_${String(n).padStart(2,'0')}`)])));
