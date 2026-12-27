export const mathGames = {
  'game-plus-10': { title: 'たし１０', mode: 'mode' },
  'game-plus-single': { title: 'ヒトケタス', mode: 'modeSingle' },
  'game-minus-20': { title: 'ヒク２０', mode: 'minus' },
  'game-mul-99': { title: 'カケ９９', mode: 'mul99' },
  'game-mul-1x': { title: 'カケ１ｘ', mode: 'mul1x' },
  'game-mul-9x': { title: 'カケ９ｘ', mode: 'mul9x' },
  mix: { title: 'ミックス', mode: 'mix' },
};

export function mathModeDetails(key) {
  const [mode, count] = key.replace(/Endress$/, '').split('Sprint-');
  const [id, { title }] = Object.entries(mathGames).find(([, game]) => game.mode === mode);
  return { id, title, count };
}
