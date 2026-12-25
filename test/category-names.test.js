import { groupKey, namesOf } from '../lib/category-names.js';

import { assert } from 'chai';
import mocha from 'mocha';

mocha.describe('old category names', () => {
  mocha.it('count old split category names under the current areas', () => {
    assert.deepEqual(namesOf('Biology'), ['Biology', 'Life Science']);
    assert.include(namesOf('Physics'), 'Physical Science');
    assert.include(namesOf('Earth and Space Science'), 'Earth Science');
    assert.include(namesOf('Earth and Space Science'), 'Astronomy');
    assert.include(namesOf('Mathematics'), 'Math');
    const { $switch } = groupKey('category');
    assert.deepEqual($switch.branches.find(b => b.case.$eq[1] === 'Life Science'), {
      case: { $eq: ['$category', 'Life Science'] }, then: 'Biology'
    });
    assert.deepEqual($switch.branches.find(b => b.case.$eq[1] === 'Physical Science'), {
      case: { $eq: ['$category', 'Physical Science'] }, then: 'Physics'
    });
    assert.equal($switch.default, '$category');
  });

  mocha.it('leave subcategories alone', () => {
    assert.equal(groupKey('subcategory'), '$subcategory');
  });
});
