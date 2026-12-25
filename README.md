# Science Bowl Reader

A web app for practising the **U.S. DOE National Science Bowl**. It shows toss-ups
and bonuses on screen, checks answers, and keeps score by the official
rules: **+4** for a toss-up, **+10** for a bonus, a **5-second** lockout, a
**2-second** answer window and a **20-second** bonus clock.

Use Singleplayer, Multiplayer (solo and 4v4 team rooms), tournaments and ranked
play, plus the question database, Source Check, leaderboards and reader tools.

## Features

- **Science Bowl scoring and clocks.** Toss-ups are worth 4 points and bonuses
  10. A wrong bonus scores 0 and never passes. A wrong interrupt, blurt or audible
  communication on an interrupted toss-up gives 4 points to the other team. A
  correct interrupted toss-up still earns the bonus. A wrong answer after the
  question is fully read scores nothing.
- **Visible timers.** Lockout, answer-window and bonus timers are shown in the
  reader. In Singleplayer, change their lengths in the sidebar or on the Settings
  page, or reset to the official 5 / 2 / 20 seconds. The bonus clock shows a
  pulsing **5 SECONDS** warning after 15 seconds.
- **Subject areas.** Filter, show and practise by Life Science, Physical Science
  (chemistry and physics), Earth and Space Science, Energy, Mathematics, and the
  general Mixed set.
- **Question types.** Short answer, multiple choice (W/X/Y/Z buttons, typed
  letters or typed choice text) and computation with numeric checking. Math
  questions that build on an earlier answer keep the previous answer in view and
  offer **Next in set**.
- **Built-in sample packets.** Official U.S. DOE National Science Bowl sample
  sets for High School (sets 1–17) and Middle School (sets 1–16) are included and
  ready to play in Singleplayer, multiplayer, tournaments and database search.
- **The rest of the site.** Question database, packet browser, starred
  questions, stats and performance points, Source Check, multiplayer rooms,
  tournaments, ranked play, profiles and an admin area.

## Subject areas

| Area | Includes |
| --- | --- |
| Life Science | Biology, genetics, anatomy, ecology, evolution, diversity of life |
| Physical Science | Chemistry and physics |
| Earth and Space Science | Geology, weather, oceans, astronomy |
| Energy | Sources, conversion, generation, efficiency, storage, grid |
| Mathematics | Algebra, geometry, trig, calculus, number theory, computation |
| Mixed | General and cross-area questions, full packets |

Legacy questions stored under old labels are mapped into these areas
(`lib/category-names.js`). Packet parsing understands the National Science Bowl
`TOSS-UP` / `BONUS`, `N) Subject – Short Answer / Multiple Choice / Computation`
format as well as the older numbered format, and stores a `questionType` and
parsed `choices` on each question.

## Rules modules

- `client/utilities/science-bowl-rules.js` — single source for timings, scoring
  (`scoreTossup`, `scoreBonus`), timers (`resolveTimings`, `isBonusWarningDue`),
  subject areas, question-type detection and multiple-choice parsing. The server
  imports it through `lib/science-bowl.js`.
- `lib/answer-checker.js` — Science Bowl answer checking: multiple-choice
  letters and text, numeric values (fractions, decimals, percentages, scientific
  notation, number words), chemical formula normalisation, and prompt/reject
  answer lists.
- `server/science-categories.js` — keyword classifier for packets that do not
  label each question's subject area.
- `test/science-bowl.test.js` — tests for scoring, timers, categories, question
  types, multiple-choice parsing and answer checking.

## Running locally

You need Node.js and MongoDB (or Docker, for `npm run db:local`).

```
npm install
npm run db:local
npm start
```

Useful commands:

- `npm test` runs the mocha test suite.
- `npm run build` compiles the React JSX and the Sass stylesheets.
- `npm run lint` runs semistandard.
- `npm run seed:demo` seeds Science Bowl demo data (all six areas, multiple
  choice, computation and bonuses).
- `npm run start:in` starts with local auth bypass.

The app expects a MongoDB database named `sciencebowlreader` by default (see
`database/databases.js` and environment variables).

## Credits and licence

Science Bowl Reader is a Science Bowl rehaul of the original reader by
[Ribhu Sonthi](https://github.com/ribhusonthi), itself adapted from
[QB Reader](https://github.com/geoffrey-wu) by Geoffrey Wu. Packets come from
[sciencebowllibrary.org](https://www.sciencebowllibrary.org/). The built-in High
School and Middle School sample packets come from the U.S. Department of Energy
Office of Science National Science Bowl. This rehaul adds the Science Bowl rules,
timers, scoring, subject areas, question types and visual identity.

MIT License. Copyright © 2025 Geoffrey Wu, © 2026 Ribhu Sonthi, © 2026 Abhinav
Mishra. See [LICENSE](LICENSE). Science Bowl and the National Science Bowl are
programs of the U.S. Department of Energy; this project is not affiliated with
or endorsed by DOE.
