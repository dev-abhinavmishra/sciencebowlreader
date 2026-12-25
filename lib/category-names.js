// Categories stored before the Science Bowl category set. Old plays still
// carry them, so they count under the Science Bowl area they map to.
import { mapLegacyCategory } from './science-bowl.js';

const LEGACY_NAMES = [
  'Roman History', 'Mythology', 'Latin Literature', 'Language', 'Culture',
  'History', 'Literature', 'Science', 'Biology', 'Chemistry', 'Physics',
  'Earth Science', 'Astronomy', 'Math', 'Engineering', 'General Science'
];

const RENAMED = Object.fromEntries(LEGACY_NAMES.map(name => [name, mapLegacyCategory(name)]));

/** Every stored name that counts as this category. */
export function namesOf (category) {
  return [category, ...LEGACY_NAMES.filter(old => RENAMED[old] === category)];
}

/** The MongoDB expression to group plays by: a stored field, with old category names merged in. */
export function groupKey (field) {
  if (field !== 'category') return '$' + field;
  return {
    $switch: {
      branches: LEGACY_NAMES.map(old => ({ case: { $eq: ['$category', old] }, then: RENAMED[old] })),
      default: '$category'
    }
  };
}
