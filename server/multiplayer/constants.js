import { CATEGORIES } from '../../constants.js';

export const ROOM_NAME_MAX_LENGTH = 32;
export const USERNAME_MAX_LENGTH = 32;

/**
 * List of multiplayer permanent room names.
 */
export const PERMANENT_ROOMS = [
  {
    name: 'Novice',
    categories: CATEGORIES,
    subcategories: [],
    difficulties: [1, 2, 3]
  },
  {
    name: 'Intermediate',
    categories: CATEGORIES,
    subcategories: [],
    difficulties: [4, 5, 6]
  },
  {
    name: 'Advanced',
    categories: CATEGORIES,
    subcategories: [],
    difficulties: [7, 8, 9, 10]
  },
  // Room names travel in the URL path and are validated by hasValidCharacters,
  // so they use hyphens even though the categories they select have spaces.
  {
    name: 'Life-Science',
    categories: ['Life Science'],
    subcategories: [],
    difficulties: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  },
  {
    name: 'Physical-Science',
    categories: ['Physical Science'],
    subcategories: [],
    difficulties: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  },
  {
    name: 'Earth-and-Space',
    categories: ['Earth and Space Science'],
    subcategories: [],
    difficulties: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  },
  {
    name: 'Energy',
    categories: ['Energy'],
    subcategories: [],
    difficulties: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  },
  {
    name: 'Mathematics',
    categories: ['Mathematics'],
    subcategories: [],
    difficulties: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  },
  {
    name: 'Mixed',
    categories: ['Mixed'],
    subcategories: [],
    difficulties: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  }
];
