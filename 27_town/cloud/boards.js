import { stageNames } from '../../30_game-center/src/games/game-jump-man/rules.js';

const mathModes = [
  ['mode', '足し算'], ['minus', '引き算'], ['mul99', '九九'],
  ['mul1x', 'かけ算（1桁×2桁）'], ['mul9x', 'かけ算'], ['mix', 'ミックス'],
];
const definitions = [
  ...stageNames.map((name, index) => ['jump-man', String(index), `JUMP MAN / ${name}`, '点']),
  ['tower-20', 'main', 'TOWER 20', '枚'],
  ['math', 'modeSingle', 'math / 足して10', '点'],
  ...mathModes.flatMap(([mode, name]) => [
    ['math', `${mode}Endress`, `math / ${name} エンドレス`, '点'],
    ...[10, 30].map(count => ['math', `${mode}Sprint-${count}`, `math / ${name} ${count}問`, 'ms', count]),
  ]),
];

export const boards = definitions.map(([game, mode, label, unit, count]) => ({
  id: `${game}:${mode}:1`, game, mode, label, unit, count,
}));
export const boardById = new Map(boards.map(board => [board.id, board]));

export function scoreFor(board, result) {
  const { value, floor = 0, correct } = result;
  const elapsed = Boolean(board.count);
  if (!Number.isSafeInteger(value) || value < Number(elapsed) || value > 100_000_000) return null;
  if (elapsed && correct !== board.count) return null;
  if (board.game === 'tower-20' && (!Number.isSafeInteger(floor) || floor < 1 || floor > 21)) return null;
  return { value, sortValue: elapsed ? -value : value, secondary: board.game === 'tower-20' ? floor : 0 };
}
