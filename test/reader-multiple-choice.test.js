// Reader presentation for multiple-choice questions: the stem stays in the
// question, and the choices live in a separate pickable list below it.

import {
  presentQuestion,
  renderChoiceButtons,
  setChoiceButtonsEnabled
} from '../client/singleplayer/question-display.js';
import { insertTokensIntoHTML } from '../client/utilities/insert-tokens-into-html.js';

import { assert } from 'chai';
import { JSDOM } from 'jsdom';
import mocha from 'mocha';

const TOSSED = 'Which process moves Earth\'s tectonic plates? W) Photosynthesis X) Plate tectonics Y) Osmosis Z) Fermentation';

function makeReaderDom () {
  const dom = new JSDOM(`
    <div id="question-stage">
      <div class="tossup" id="question"></div>
      <div class="mc-choices" id="question-choices" hidden></div>
    </div>
  `);
  global.document = dom.window.document;
  return {
    document: dom.window.document,
    question: dom.window.document.getElementById('question'),
    list: dom.window.document.getElementById('question-choices')
  };
}

function choiceTexts (list) {
  return [...list.querySelectorAll('.mc-choice span')].map(el => el.textContent);
}

mocha.describe('reader multiple-choice presentation', () => {
  mocha.afterEach(() => {
    delete global.document;
  });

  mocha.it('shows the stem by itself and the four choices in a separate list', () => {
    const { question, list } = makeReaderDom();
    const display = presentQuestion(TOSSED, TOSSED);
    question.textContent = display.stemText;
    renderChoiceButtons(list, display.choices);

    assert.equal(question.textContent, 'Which process moves Earth\'s tectonic plates?');
    assert.notInclude(question.textContent, 'W)');
    assert.notInclude(question.textContent, 'Fermentation');
    assert.isFalse(list.hidden);
    assert.deepEqual([...list.querySelectorAll('.mc-choice')].map(b => b.dataset.letter), ['W', 'X', 'Y', 'Z']);
    assert.deepEqual(choiceTexts(list), ['Photosynthesis', 'Plate tectonics', 'Osmosis', 'Fermentation']);
  });

  mocha.it('passes the picked choice letter to the reader', () => {
    const { list } = makeReaderDom();
    const picks = [];
    renderChoiceButtons(list, presentQuestion(TOSSED, TOSSED).choices, {
      onPick: letter => picks.push(letter)
    });

    list.querySelector('[data-letter="X"]').click();
    assert.deepEqual(picks, ['X']);
  });

  mocha.it('ignores clicks while the choice list is disabled', () => {
    const { list } = makeReaderDom();
    const picks = [];
    renderChoiceButtons(list, presentQuestion(TOSSED, TOSSED).choices, {
      enabled: false,
      onPick: letter => picks.push(letter)
    });
    const button = list.querySelector('[data-letter="Y"]');
    assert.isTrue(button.disabled);
    button.click();
    assert.isEmpty(picks);

    setChoiceButtonsEnabled(list, true);
    assert.isFalse(button.disabled);
    button.click();
    assert.deepEqual(picks, ['Y']);
  });

  mocha.it('leaves short-answer questions whole and hides the choice list', () => {
    const { question, list } = makeReaderDom();
    const raw = 'What is the SI unit of power, equal to one joule per second?';
    const display = presentQuestion(raw, raw);
    question.textContent = display.stemText;
    renderChoiceButtons(list, display.choices);

    assert.deepEqual(display.choices, []);
    assert.equal(question.textContent, raw);
    assert.isTrue(list.hidden);
    assert.lengthOf(list.querySelectorAll('.mc-choice'), 0);
  });

  mocha.it('handles wrapped and HTML choice formats without markup in choice text', () => {
    const { question, list } = makeReaderDom();
    const html = '<p>Pick one:</p><p>(W) Alpha<br>(X) Beta<br>(Y) Gamma<br>(Z) Delta</p>';
    const plain = 'Pick one: (W) Alpha (X) Beta (Y) Gamma (Z) Delta';
    const display = presentQuestion(html, plain);
    question.innerHTML = display.stem;
    renderChoiceButtons(list, display.choices);

    assert.equal(display.stem, '<p>Pick one:</p>');
    assert.equal(display.stemText, 'Pick one:');
    assert.equal(question.textContent, 'Pick one:');
    assert.deepEqual(choiceTexts(list), ['Alpha', 'Beta', 'Gamma', 'Delta']);
  });

  mocha.it('replaces the list for a bonus part and hides it when the part has no choices', () => {
    const { list } = makeReaderDom();
    const first = presentQuestion('Which base pairs with cytosine? W) Adenine X) Guanine Y) Thymine Z) Uracil', 'Which base pairs with cytosine? W) Adenine X) Guanine Y) Thymine Z) Uracil');
    renderChoiceButtons(list, first.choices);
    assert.deepEqual(choiceTexts(list), ['Adenine', 'Guanine', 'Thymine', 'Uracil']);

    const second = presentQuestion('Which base pairs with adenine? W) Cytosine X) Guanine Y) Thymine Z) Uracil', 'Which base pairs with adenine? W) Cytosine X) Guanine Y) Thymine Z) Uracil');
    renderChoiceButtons(list, second.choices);
    assert.deepEqual(choiceTexts(list), ['Cytosine', 'Guanine', 'Thymine', 'Uracil']);

    renderChoiceButtons(list, presentQuestion('Name the sugar in DNA.', 'Name the sugar in DNA.').choices);
    assert.isTrue(list.hidden);
    assert.lengthOf(list.querySelectorAll('.mc-choice'), 0);
  });

  mocha.it('puts a buzz marker in the stem only and keeps the full question for answer checking', () => {
    const display = presentQuestion(TOSSED, TOSSED);
    const chip = '<span class="sp-buzzpoint">#</span>';
    const rendered = insertTokensIntoHTML(display.stem, display.stemText, [[10]], [` ${chip} `]);

    assert.include(rendered, chip);
    assert.notInclude(rendered, 'W)');
    assert.notInclude(rendered, 'Fermentation');
    assert.include(TOSSED, 'Z) Fermentation');
  });
});
