import { boards } from '../src/scripts/ranking-boards.js';
import { characters } from '../../30_game-center/src/games/game-jump-man/characters.js';

export { boards };
export const boardById = new Map(boards.map(board => [board.id, board]));
const characterNames = new Map(characters.map(character => [character.id, character.name]));

export function withCharacterName(row) {
  if (!row) return row;
  const { character_id, ...record } = row;
  const character = characterNames.get(character_id);
  return character ? { ...record, character } : record;
}

export function scoreFor(board, result) {
  const { value, floor = 0, correct, characterId } = result;
  const elapsed = Boolean(board.count);
  if (!Number.isSafeInteger(value) || value < Number(elapsed) || value > 100_000_000) return null;
  if (elapsed && correct !== board.count) return null;
  if (board.game === 'tower-20' && (!Number.isSafeInteger(floor) || floor < 1 || floor > 21)) return null;
  const score = { value, sortValue: elapsed ? -value : value, secondary: board.game === 'tower-20' ? floor : 0 };
  if (board.game === 'jump-man' && characterId !== undefined) {
    if (!characterNames.has(characterId)) return null;
    score.characterId = characterId;
  }
  return score;
}
