const RANKED_QUESTION_COUNT = 10;
const RANKED_DEFAULT_RATING = 1000;
const RANKED_PLACEMENT_GAMES = 5;
const RANKED_BASE_ANSWER_SECONDS = 6;
const RANKED_TYPING_ANSWER_SECONDS = 12;

// Mode ids are persisted in rankedRatings.mode, so they stay fixed even where
// the label and category names differ.
const RANKED_MODES = {
  all: {
    id: 'all',
    label: 'Mixed Set',
    categories: ['Life Science', 'Physical Science', 'Earth and Space Science', 'Energy', 'Mathematics', 'Mixed'],
    distribution: ['Life Science', 'Physical Science', 'Earth and Space Science', 'Energy', 'Mathematics', 'Mixed', 'Life Science', 'Physical Science', 'Earth and Space Science', 'Mathematics']
  },
  life: {
    id: 'life',
    label: 'Life Science',
    categories: ['Life Science'],
    distribution: Array(RANKED_QUESTION_COUNT).fill('Life Science')
  },
  physical: {
    id: 'physical',
    label: 'Physical Science',
    categories: ['Physical Science'],
    distribution: Array(RANKED_QUESTION_COUNT).fill('Physical Science')
  },
  earth: {
    id: 'earth',
    label: 'Earth and Space Science',
    categories: ['Earth and Space Science'],
    distribution: Array(RANKED_QUESTION_COUNT).fill('Earth and Space Science')
  },
  energy: {
    id: 'energy',
    label: 'Energy',
    categories: ['Energy'],
    distribution: Array(RANKED_QUESTION_COUNT).fill('Energy')
  },
  math: {
    id: 'math',
    label: 'Mathematics',
    categories: ['Mathematics'],
    distribution: Array(RANKED_QUESTION_COUNT).fill('Mathematics')
  }
};

function getRankedMode (mode) {
  return RANKED_MODES[mode] ?? RANKED_MODES.all;
}

export {
  RANKED_BASE_ANSWER_SECONDS,
  RANKED_DEFAULT_RATING,
  RANKED_MODES,
  RANKED_PLACEMENT_GAMES,
  RANKED_QUESTION_COUNT,
  RANKED_TYPING_ANSWER_SECONDS,
  getRankedMode
};
