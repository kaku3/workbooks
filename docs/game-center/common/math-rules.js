function integer(min, max, random) {
  return min + Math.floor(random() * (max - min + 1));
}

function product(min, max) {
  return ({ random }) => {
    const left = integer(min, max, random);
    const right = integer(min, max, random);
    return { text: `${left} × ${right} = □`, answer: left * right };
  };
}

export const games = {
  'game-plus-10': {
    mode: 'mode', minTime: 1200,
    question({ previous = 0, random }) {
      const first = (previous * 3 + integer(0, 99, random)) % 9 + 1;
      return { text: `${first} + □ = 10`, answer: 10 - first, first };
    },
  },
  'game-plus-single': {
    mode: 'modeSingle', input: 'sum', minTime: 2000, timeStep: 200,
    question({ correct, random }) {
      const max = Math.min(45, Math.floor(correct / 3) * 3 + Math.floor(correct / 10) * 12 + 6);
      const min = Math.min(20, Math.floor(correct / 5) + 3);
      const answer = integer(min, max, random);
      return { text: `□ = ${answer}`, answer };
    },
  },
  'game-minus-20': {
    mode: 'minus', minTime: 2000,
    question({ correct, count, random }) {
      const level = Math.floor(correct / (count === 10 ? 2 : 4));
      const left = Math.max(3, Math.floor(integer(3, 6, random) + random() * level * 7) % 17);
      const right = integer(Math.max(1, left - 9), left - 1, random);
      return { text: `${left} − ${right} = □`, answer: left - right };
    },
  },
  'game-mul-99': {
    mode: 'mul99', minTime: 1200,
    question({ random }) {
      const left = integer(1, 9, random);
      const answer = integer(1, 9, random);
      return { text: `${left} × □ = ${left * answer}`, answer };
    },
  },
  'game-mul-1x': {
    mode: 'mul1x', input: 'number', initialTime: 20000, minTime: 3200, question: product(10, 19),
  },
  'game-mul-9x': {
    mode: 'mul9x', input: 'number', initialTime: 30000, minTime: 6200, question: product(91, 99),
  },
};

export function answerTime(game, correct) {
  return Math.max(game.minTime, (game.initialTime ?? 10000) - Math.floor(correct / 5) * (game.timeStep ?? 3000));
}

export function modeKey(game, count) {
  if (game.input === 'sum') return game.mode;
  return count ? `${game.mode}Sprint-${count}` : `${game.mode}Endress`;
}
