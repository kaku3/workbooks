const jumpStages = ['VILLAGE', 'TOWN', 'CITY', 'MOUNTAIN', 'FOREST', 'DESERT', 'COAST'];
const mathModes = [
  ['mode', 'たし１０', 'game-plus-10'], ['modeSingle', 'ヒトケタス', 'game-plus-single'],
  ['minus', 'ヒク２０', 'game-minus-20'], ['mul99', 'カケ９９', 'game-mul-99'],
  ['mul1x', 'カケ１ｘ', 'game-mul-1x'], ['mul9x', 'カケ９ｘ', 'game-mul-9x'], ['mix', 'ミックス', 'mix'],
];
const mathTitle = '脳トレ数字ゲーム';
const sheepTitle = '砂漠のひつじ';

function defineBoard(game, mode, gameLabel, category, categoryLabel, unit, modeLabel, count) {
  const label = categoryLabel === gameLabel ? gameLabel
    : `${gameLabel} / ${categoryLabel}${modeLabel ? ` ${modeLabel}` : ''}`;
  return { id: `${game}:${mode}:1`, game, mode, label, gameLabel, category, categoryLabel, unit, modeLabel, count };
}

export const boards = [
  ...mathModes.flatMap(([mode, name]) => mode === 'modeSingle'
    ? [defineBoard('math', mode, mathTitle, mode, name, '点')]
    : [
      defineBoard('math', `${mode}Sprint-10`, mathTitle, mode, name, 'ms', 'SHORT 10', 10),
      defineBoard('math', `${mode}Sprint-30`, mathTitle, mode, name, 'ms', 'LONG 30', 30),
      defineBoard('math', `${mode}Endress`, mathTitle, mode, name, '点', 'ENDLRESS'),
    ]),
  ...jumpStages.map((name, index) => defineBoard('jump-man', String(index), 'JUMP MAN', String(index), name, '点')),
  defineBoard('tower-20', 'main', 'TOWER 20', 'main', 'TOWER 20', '枚'),
  defineBoard('sheep-in-the-desert', 'main', sheepTitle, 'main', sheepTitle, '点'),
];

const mathGameIds = new Map(mathModes.map(([mode, , gameId]) => [mode, gameId]));

export function rankingGameURL(board, gamesURL) {
  if (board.game === 'math') {
    const game = mathGameIds.get(board.category);
    if (!game) return null;
    const url = new URL('math/', gamesURL);
    url.search = new URLSearchParams({ game, count: String(board.count ?? 0) });
    return url;
  }
  if (board.game === 'jump-man') {
    const url = new URL('game-jump-man/', gamesURL);
    url.searchParams.set('stage', board.mode);
    return url;
  }
  if (board.game === 'tower-20' || board.game === 'sheep-in-the-desert') {
    return new URL(`game-${board.game}/`, gamesURL);
  }
  return null;
}
