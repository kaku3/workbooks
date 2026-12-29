const jumpStages = ['VILLAGE', 'TOWN', 'CITY', 'MOUNTAIN', 'FOREST', 'DESERT', 'COAST'];
const mathModes = [
  ['mode', 'たし１０'], ['modeSingle', 'ヒトケタス'], ['minus', 'ヒク２０'], ['mul99', 'カケ９９'],
  ['mul1x', 'カケ１ｘ'], ['mul9x', 'カケ９ｘ'], ['mix', 'ミックス'],
];
const mathTitle = '脳トレ数字ゲーム';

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
];
