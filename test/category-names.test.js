import { groupKey, namesOf } from '../lib/category-names.js';

import { assert } from 'chai';
import mocha from 'mocha';

mocha.describe('old category names', () => {
  mocha.it('count legacy Certamen categories under the mixed set', () => {
    assert.deepEqual(namesOf('Roman History'), ['Roman History']);
    assert.deepEqual(namesOf('Mythology'), ['Mythology']);
    assert.include(namesOf('Mixed'), 'Roman History');
    assert.include(namesOf('Mixed'), 'Mythology');
    assert.include(namesOf('Physical Science'), 'Chemistry');
    assert.include(namesOf('Life Science'), 'Biology');
    const { $switch } = groupKey('category');
    assert.deepEqual($switch.branches.find(b => b.case.$eq[1] === 'Roman History'), {
      case: { $eq: ['$category', 'Roman History'] }, then: 'Mixed'
    });
    assert.deepEqual($switch.branches.find(b => b.case.$eq[1] === 'Chemistry'), {
      case: { $eq: ['$category', 'Chemistry'] }, then: 'Physical Science'
    });
    assert.equal($switch.default, '$category');
  });

  mocha.it('leave subcategories alone', () => {
    assert.equal(groupKey('subcategory'), '$subcategory');
  });
});
