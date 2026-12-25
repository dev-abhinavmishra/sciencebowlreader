// What a signed-out visitor may use. The rest of the site stays behind the
// sign-in gate in index.js; this only widens it for:
//   - public pages (about, FAQ, leaderboards, docs),
//   - singleplayer, limited to the 10 Science Bowl sample questions below.
//
// The sample set is self-contained, so guests see real Science Bowl questions
// even when the database holds no demo packets. Signed-in players get the full
// library and bonuses.

export const GUEST_QUESTIONS = [
  {
    _id: 'guest-1',
    question: 'What metal has the chemical symbol W?',
    question_sanitized: 'What metal has the chemical symbol W?',
    answer: 'Tungsten (accept wolfram)',
    answer_sanitized: 'tungsten',
    category: 'Physical Science',
    subcategory: 'Chemistry',
    difficulty: 4,
    questionType: 'short-answer'
  },
  {
    _id: 'guest-2',
    question: 'Which planet is known as the Red Planet because of iron oxide on its surface? W) Venus X) Mars Y) Jupiter Z) Mercury',
    question_sanitized: 'Which planet is known as the Red Planet because of iron oxide on its surface? W) Venus X) Mars Y) Jupiter Z) Mercury',
    answer: 'X) MARS',
    answer_sanitized: 'mars',
    category: 'Earth and Space Science',
    subcategory: 'Astronomy',
    difficulty: 4,
    questionType: 'multiple-choice',
    choices: [
      { letter: 'W', text: 'Venus' },
      { letter: 'X', text: 'Mars' },
      { letter: 'Y', text: 'Jupiter' },
      { letter: 'Z', text: 'Mercury' }
    ]
  },
  {
    _id: 'guest-3',
    question: 'What is 12 times 4?',
    question_sanitized: 'What is 12 times 4?',
    answer: '48 (accept forty-eight)',
    answer_sanitized: '48',
    category: 'Mathematics',
    subcategory: 'Computation',
    difficulty: 3,
    questionType: 'computation'
  },
  {
    _id: 'guest-4',
    question: 'What organelle is known as the powerhouse of the cell because it produces most of its ATP?',
    question_sanitized: 'What organelle is known as the powerhouse of the cell because it produces most of its ATP?',
    answer: 'Mitochondria (accept mitochondrion)',
    answer_sanitized: 'mitochondria',
    category: 'Life Science',
    subcategory: 'Biology',
    difficulty: 4,
    questionType: 'short-answer'
  },
  {
    _id: 'guest-5',
    question: 'What renewable energy technology uses photovoltaic cells to convert sunlight directly into electricity?',
    question_sanitized: 'What renewable energy technology uses photovoltaic cells to convert sunlight directly into electricity?',
    answer: 'Solar energy (accept solar power or photovoltaics)',
    answer_sanitized: 'solar energy',
    category: 'Energy',
    subcategory: 'Energy Sources',
    difficulty: 4,
    questionType: 'short-answer'
  },
  {
    _id: 'guest-6',
    question: 'Which gas do plants absorb from the atmosphere for photosynthesis? W) Oxygen X) Carbon dioxide Y) Nitrogen Z) Hydrogen',
    question_sanitized: 'Which gas do plants absorb from the atmosphere for photosynthesis? W) Oxygen X) Carbon dioxide Y) Nitrogen Z) Hydrogen',
    answer: 'X) CARBON DIOXIDE',
    answer_sanitized: 'carbon dioxide',
    category: 'Life Science',
    subcategory: 'Biology',
    difficulty: 4,
    questionType: 'multiple-choice',
    choices: [
      { letter: 'W', text: 'Oxygen' },
      { letter: 'X', text: 'Carbon dioxide' },
      { letter: 'Y', text: 'Nitrogen' },
      { letter: 'Z', text: 'Hydrogen' }
    ]
  },
  {
    _id: 'guest-7',
    question: 'Which layer of Earth lies between the crust and the outer core?',
    question_sanitized: 'Which layer of Earth lies between the crust and the outer core?',
    answer: 'Mantle',
    answer_sanitized: 'mantle',
    category: 'Earth and Space Science',
    subcategory: 'Earth Science',
    difficulty: 4,
    questionType: 'short-answer'
  },
  {
    _id: 'guest-8',
    question: 'What is the decimal equivalent of the fraction 3/4?',
    question_sanitized: 'What is the decimal equivalent of the fraction 3/4?',
    answer: '0.75 (accept three-fourths)',
    answer_sanitized: '0.75',
    category: 'Mathematics',
    subcategory: 'Computation',
    difficulty: 3,
    questionType: 'computation'
  },
  {
    _id: 'guest-9',
    question: 'What is the SI unit of electric current?',
    question_sanitized: 'What is the SI unit of electric current?',
    answer: 'Ampere (accept amp or A)',
    answer_sanitized: 'ampere',
    category: 'Mixed',
    subcategory: 'Physics',
    difficulty: 4,
    questionType: 'short-answer'
  },
  {
    _id: 'guest-10',
    question: 'What gas makes up about 78 percent of Earth\'s atmosphere?',
    question_sanitized: 'What gas makes up about 78 percent of Earth\'s atmosphere?',
    answer: 'Nitrogen (accept N2)',
    answer_sanitized: 'nitrogen',
    category: 'Earth and Space Science',
    subcategory: 'Earth Science',
    difficulty: 4,
    questionType: 'short-answer'
  }
];

const GUEST_PAGES = new Set([
  '/about',
  '/about/faq',
  '/about/privacy',
  '/leaderboards',
  '/docs',
  '/docs/source-check',
  '/singleplayer',
  '/singleplayer/tossups'
]);

/** The 10 sample toss-ups, in fixed order. */
export async function getGuestTossups () {
  return GUEST_QUESTIONS.map(q => ({ ...q, choices: q.choices ? q.choices.map(c => ({ ...c })) : undefined }));
}

export function isGuestPage (path) {
  return GUEST_PAGES.has(path.replace(/\/+$/, '') || '/');
}

/**
 * For a signed-out request: whether to let it through.
 * @returns {boolean}
 */
export function allowGuestRequest (req) {
  const path = req.path.replace(/\/+$/, '') || '/';
  if (GUEST_PAGES.has(path)) return true;
  if (path === '/api/guest-tossups' || path === '/api/check-answer') return true;
  // Guest samples have no packet bonuses; bonuses are part of the full library.
  if (path === '/api/bonus-for-tossup') return false;
  return false;
}
