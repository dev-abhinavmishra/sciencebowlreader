import { CATEGORIES } from '../../constants.js';

export const ROOM_NAME_MAX_LENGTH = 32;
export const USERNAME_MAX_LENGTH = 32;

/**
 * List of multiplayer permanent rooms.
 * Level rooms use Science Bowl levels (High School, Middle School, College).
 * College is only created when the data contains college packets.
 * Room names travel in the URL path and are validated by hasValidCharacters,
 * so the two-word levels use hyphens.
 */
export const PERMANENT_ROOMS = [
  {
    name: 'High-School',
    categories: CATEGORIES,
    subcategories: [],
    difficulties: [4, 5, 6]
  },
  {
    name: 'Middle-School',
    categories: CATEGORIES,
    subcategories: [],
    difficulties: [1, 2, 3]
  },
  {
    name: 'College',
    categories: CATEGORIES,
    subcategories: [],
    difficulties: [7, 8, 9, 10],
    requiresCollege: true
  },
  {
    name: 'Biology',
    categories: ['Biology'],
    subcategories: [],
    difficulties: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  },
  {
    name: 'Chemistry',
    categories: ['Chemistry'],
    subcategories: [],
    difficulties: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  },
  {
    name: 'Physics',
    categories: ['Physics'],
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
  }
];

// Old permanent room names from the certamen naming era. Used to rename
// existing rooms at startup and to redirect old room links.
export const LEGACY_PERMANENT_ROOM_RENAMES = {
  Novice: 'Middle-School',
  Intermediate: 'High-School',
  Advanced: 'College'
};
