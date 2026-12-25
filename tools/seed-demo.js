#!/usr/bin/env node
//
// Seed a local MongoDB with demo Science Bowl data so the site can be shown
// without access to the production Atlas cluster.
//
//   npm run seed:demo            insert (or replace) the demo data
//   npm run seed:demo -- --drop  remove the demo data and exit
//
// Lives in tools/ rather than scripts/ because .gitignore excludes scripts/ —
// that rule exists to stop credential-bearing operational scripts being
// committed, and this one has to ship so other people can seed a database.
//
// Everything this writes is tagged `demo: true`, and both modes delete only
// documents carrying that tag — so running it never touches real rows that
// happen to share a set name.
//
// Document shapes are copied from routes/upload.js, which is the canonical
// writer for sets/packets/tossups/bonuses.

import { MongoClient, ObjectId } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

const uri = process.env.MONGO_URI;
if (!uri) {
  console.error('MONGO_URI is not set. Add it to .env first.');
  process.exit(1);
}

// Guard rail. This script deletes and inserts in bulk; pointing it at the
// production cluster by leaving MONGO_URI set to Atlas would write demo rows
// into real collections. Local hosts only, unless explicitly overridden.
const isLocal = /(?:localhost|127\.0\.0\.1|\[::1\])/.test(uri);
if (!isLocal && !process.argv.includes('--i-know-this-is-not-local')) {
  console.error('Refusing to run: MONGO_URI does not point at localhost.');
  console.error('   This script bulk-writes demo data and must not touch production.');
  console.error('   Host:', uri.replace(/\/\/[^@]*@/, '//<redacted>@').split('?')[0]);
  process.exit(1);
}

// Demo toss-ups: [category, subcategory, question, answer, sanitized answer,
// questionType, choices?]. Categories follow the DOE Science Bowl subject
// areas used by constants.js, the reader and the set filter.
const MC = 'multiple-choice';
const SA = 'short-answer';
const CQ = 'computation';

const Q = [
  // Biology
  ['Biology', 'Biology', 'What organelle is known as the powerhouse of the cell because it produces most of its ATP?', 'Mitochondria (accept mitochondrion)', 'mitochondria', SA],
  ['Biology', 'Biology', 'In DNA, adenine pairs with which nitrogenous base? W) Cytosine X) Guanine Y) Thymine Z) Uracil', 'Y) THYMINE', 'thymine', MC,
    [{ letter: 'W', text: 'Cytosine' }, { letter: 'X', text: 'Guanine' }, { letter: 'Y', text: 'Thymine' }, { letter: 'Z', text: 'Uracil' }]],
  ['Biology', 'Biology', 'Which blood cells carry oxygen from the lungs to the rest of the body? W) Platelets X) Red blood cells Y) White blood cells Z) Plasma cells', 'X) RED BLOOD CELLS', 'red blood cells', MC,
    [{ letter: 'W', text: 'Platelets' }, { letter: 'X', text: 'Red blood cells' }, { letter: 'Y', text: 'White blood cells' }, { letter: 'Z', text: 'Plasma cells' }]],
  ['Biology', 'Biology', 'What process do plants use to convert sunlight, water and carbon dioxide into glucose and oxygen?', 'Photosynthesis', 'photosynthesis', SA],
  ['Biology', 'Biology', 'What is the largest organ of the human body? W) Liver X) Brain Y) Skin Z) Lungs', 'Y) SKIN', 'skin', MC,
    [{ letter: 'W', text: 'Liver' }, { letter: 'X', text: 'Brain' }, { letter: 'Y', text: 'Skin' }, { letter: 'Z', text: 'Lungs' }]],

  // Chemistry and Physics
  ['Chemistry', 'Chemistry', 'What metal has the chemical symbol W?', 'Tungsten (accept wolfram)', 'tungsten', SA],
  ['Chemistry', 'Chemistry', 'Which of these elements is a noble gas? W) Oxygen X) Nitrogen Y) Argon Z) Hydrogen', 'Y) ARGON', 'argon', MC,
    [{ letter: 'W', text: 'Oxygen' }, { letter: 'X', text: 'Nitrogen' }, { letter: 'Y', text: 'Argon' }, { letter: 'Z', text: 'Hydrogen' }]],
  ['Chemistry', 'Chemistry', 'What is the pH of a neutral aqueous solution at 25 degrees Celsius?', '7 (accept seven)', '7', CQ],
  ['Chemistry', 'Chemistry', 'What is the molar mass of sulfuric acid, H2SO4, in grams per mole?', '98 (accept ninety-eight)', '98', CQ],
  ['Physics', 'Physics', 'Which subatomic particle carries no electric charge? W) Proton X) Neutron Y) Electron Z) Positron', 'X) NEUTRON', 'neutron', MC,
    [{ letter: 'W', text: 'Proton' }, { letter: 'X', text: 'Neutron' }, { letter: 'Y', text: 'Electron' }, { letter: 'Z', text: 'Positron' }]],

  // Earth and Space Science
  ['Earth and Space Science', 'Astronomy', 'Which planet is known as the Red Planet because of iron oxide on its surface?', 'Mars', 'mars', SA],
  ['Earth and Space Science', 'Earth Science', 'Which layer of Earth lies between the crust and the outer core?', 'Mantle', 'mantle', SA],
  ['Earth and Space Science', 'Astronomy', 'Which planet has the Great Red Spot, a giant storm larger than Earth? W) Saturn X) Venus Y) Jupiter Z) Neptune', 'Y) JUPITER', 'jupiter', MC,
    [{ letter: 'W', text: 'Saturn' }, { letter: 'X', text: 'Venus' }, { letter: 'Y', text: 'Jupiter' }, { letter: 'Z', text: 'Neptune' }]],
  ['Earth and Space Science', 'Earth Science', 'What gas makes up about 78 percent of Earth\'s atmosphere?', 'Nitrogen (accept N2)', 'nitrogen', SA],
  ['Earth and Space Science', 'Earth Science', 'What is the name of the ancient supercontinent that began to break apart about 200 million years ago?', 'Pangaea (accept Pangea)', 'pangaea', SA],

  // Energy
  ['Energy', 'Energy Sources', 'What renewable energy technology uses photovoltaic cells to convert sunlight directly into electricity?', 'Solar energy (accept solar power or photovoltaics)', 'solar energy', SA],
  ['Energy', 'Energy Sources', 'Which of these energy sources is renewable? W) Coal X) Natural gas Y) Wind Z) Petroleum', 'Y) WIND', 'wind', MC,
    [{ letter: 'W', text: 'Coal' }, { letter: 'X', text: 'Natural gas' }, { letter: 'Y', text: 'Wind' }, { letter: 'Z', text: 'Petroleum' }]],
  ['Energy', 'Energy Basics', 'What is the SI unit of energy, equal to the work done by a force of one newton over one meter?', 'Joule (accept J)', 'joule', SA],
  ['Energy', 'Energy Basics', 'What type of energy is stored in a stretched spring or a drawn bow?', 'Potential energy (accept elastic potential energy)', 'potential energy', SA],
  ['Energy', 'Energy Basics', 'What equation, published by Albert Einstein in 1905, expresses the equivalence of mass and energy?', 'E = mc^2 (accept E equals m c squared)', 'e mc2', SA],

  // Mathematics
  ['Mathematics', 'Computation', 'What is 12 times 4?', '48 (accept forty-eight)', '48', CQ],
  ['Mathematics', 'Computation', 'What is the decimal equivalent of the fraction 3/4?', '0.75 (accept three-fourths)', '0.75', CQ],
  ['Mathematics', 'Computation', 'If f(x) = 2x + 1, what is f(5)?', '11 (accept eleven)', '11', CQ],
  ['Mathematics', 'Computation', 'What is the perimeter of a square whose side length is 7 centimeters?', '28 centimeters (accept 28 cm)', '28', CQ],
  ['Mathematics', 'Computation', 'What is the greatest common divisor of 36 and 48?', '12 (accept twelve)', '12', CQ],

  // Physics, Biology and Mathematics mixed into the practice pool
  ['Physics', 'Physics', 'Which scientist proposed the theory of general relativity? W) Isaac Newton X) Albert Einstein Y) Niels Bohr Z) Galileo Galilei', 'X) ALBERT EINSTEIN', 'albert einstein', MC,
    [{ letter: 'W', text: 'Isaac Newton' }, { letter: 'X', text: 'Albert Einstein' }, { letter: 'Y', text: 'Niels Bohr' }, { letter: 'Z', text: 'Galileo Galilei' }]],
  ['Physics', 'Physics', 'What is the SI unit of electric current?', 'Ampere (accept amp or A)', 'ampere', SA],
  ['Biology', 'Biology', 'Which gas do plants absorb from the atmosphere for photosynthesis? W) Oxygen X) Carbon dioxide Y) Nitrogen Z) Hydrogen', 'X) CARBON DIOXIDE', 'carbon dioxide', MC,
    [{ letter: 'W', text: 'Oxygen' }, { letter: 'X', text: 'Carbon dioxide' }, { letter: 'Y', text: 'Nitrogen' }, { letter: 'Z', text: 'Hydrogen' }]],
  ['Physics', 'Physics', 'What is the SI unit of power, equal to one joule per second?', 'Watt (accept W)', 'watt', SA],
  ['Mathematics', 'Computation', 'A car travels 120 kilometers in 2 hours. What is its average speed in kilometers per hour?', '60 kilometers per hour (accept 60 km/h)', '60', CQ]
];

// Single-part Science Bowl bonuses (10 points, no leadin), one pool per area.
const BONUSES = {
  Biology: [
    ['What organelle is the site of protein synthesis in a cell?', 'Ribosome (accept ribosomes)', 'ribosome', SA],
    ['Which base pairs with cytosine in a molecule of DNA? W) Adenine X) Guanine Y) Thymine Z) Uracil', 'X) GUANINE', 'guanine', MC,
      [{ letter: 'W', text: 'Adenine' }, { letter: 'X', text: 'Guanine' }, { letter: 'Y', text: 'Thymine' }, { letter: 'Z', text: 'Uracil' }]],
    ['What enzyme in human saliva begins the digestion of starch?', 'Amylase (accept salivary amylase)', 'amylase', SA],
    ['Which vascular tissue transports water and minerals from the roots to the rest of a plant?', 'Xylem', 'xylem', SA],
    ['What is the name of the process by which a cell divides to produce two genetically identical daughter cells?', 'Mitosis', 'mitosis', SA]
  ],
  Chemistry: [
    ['Which subatomic particle determines the atomic number of an element? W) Neutron X) Proton Y) Electron Z) Photon', 'X) PROTON', 'proton', MC,
      [{ letter: 'W', text: 'Neutron' }, { letter: 'X', text: 'Proton' }, { letter: 'Y', text: 'Electron' }, { letter: 'Z', text: 'Photon' }]],
    ['What is the chemical formula for table salt?', 'NaCl (accept sodium chloride)', 'nacl', SA],
    ['Which of these elements is a halogen? W) Sodium X) Chlorine Y) Argon Z) Calcium', 'X) CHLORINE', 'chlorine', MC,
      [{ letter: 'W', text: 'Sodium' }, { letter: 'X', text: 'Chlorine' }, { letter: 'Y', text: 'Argon' }, { letter: 'Z', text: 'Calcium' }]],
    ['What type of reaction occurs when an acid and a base react to form water and a salt?', 'Neutralization (accept neutralization reaction)', 'neutralization', SA],
    ['What is the chemical symbol for gold?', 'Au', 'au', SA]
  ],
  Physics: [
    ['What is the SI unit of electrical resistance?', 'Ohm (accept omega)', 'ohm', SA],
    ['What is the SI unit of force?', 'Newton (accept N)', 'newton', SA],
    ['What is the SI unit of power, equal to one joule per second?', 'Watt (accept W)', 'watt', SA]
  ],
  'Earth and Space Science': [
    ['Which planet is closest to the Sun? W) Venus X) Mercury Y) Earth Z) Mars', 'X) MERCURY', 'mercury', MC,
      [{ letter: 'W', text: 'Venus' }, { letter: 'X', text: 'Mercury' }, { letter: 'Y', text: 'Earth' }, { letter: 'Z', text: 'Mars' }]],
    ['What element makes up most of the Sun by mass?', 'Hydrogen', 'hydrogen', SA],
    ['What is the name of the galaxy that contains Earth?', 'Milky Way (accept Milky Way Galaxy)', 'milky way', SA],
    ['What is molten rock beneath Earth\'s surface called?', 'Magma', 'magma', SA],
    ['Which layer of Earth is liquid and generates the planet\'s magnetic field? W) Crust X) Mantle Y) Outer core Z) Inner core', 'Y) OUTER CORE', 'outer core', MC,
      [{ letter: 'W', text: 'Crust' }, { letter: 'X', text: 'Mantle' }, { letter: 'Y', text: 'Outer core' }, { letter: 'Z', text: 'Inner core' }]],
    ['What instrument is used to measure atmospheric pressure?', 'Barometer', 'barometer', SA],
    ['What is the scientific study of earthquakes called?', 'Seismology', 'seismology', SA]
  ],
  Energy: [
    ['What is the energy of motion called?', 'Kinetic energy', 'kinetic energy', SA],
    ['What is the SI unit of power, equal to one joule per second?', 'Watt (accept W)', 'watt', SA],
    ['Which device converts light directly into electricity? W) Turbine X) Photovoltaic cell Y) Generator Z) Battery', 'X) PHOTOVOLTAIC CELL', 'photovoltaic cell', MC,
      [{ letter: 'W', text: 'Turbine' }, { letter: 'X', text: 'Photovoltaic cell' }, { letter: 'Y', text: 'Generator' }, { letter: 'Z', text: 'Battery' }]],
    ['What form of energy is stored in the chemical bonds of fuels such as gasoline?', 'Chemical energy', 'chemical energy', SA],
    ['What law states that energy can be neither created nor destroyed, only transformed?', 'Conservation of energy (accept first law of thermodynamics)', 'conservation of energy', SA]
  ],
  Mathematics: [
    ['What is 100 divided by 4?', '25 (accept twenty-five)', '25', CQ],
    ['What is 15 percent of 200?', '30 (accept thirty)', '30', CQ],
    ['What is the value of 2 to the fifth power?', '32 (accept thirty-two)', '32', CQ],
    ['What is the sum of the interior angles of a triangle, in degrees?', '180 degrees (accept 180)', '180', CQ],
    ['What is the slope of the line y = 3x - 2?', '3 (accept three)', '3', CQ],
    ['What is the square root of 144?', '12 (accept twelve)', '12', CQ]
  ],

};

const SETS = [
  { name: 'NSB Demo 2026', year: 2026, difficulty: 5, packets: 2 },
  { name: 'Science Bowl Practice Set', year: 2025, difficulty: 3, packets: 1 }
];

const DEMO_USERS = [
  { username: process.env.DEV_USERNAME || 'local@dev', name: process.env.DEV_NAME || 'Local Dev' },
  { username: 'ada_l', name: 'Ada L.' },
  { username: 'curie_m', name: 'Curie M.' },
  { username: 'tyson_n', name: 'Tyson N.' },
  { username: 'noether_e', name: 'Noether E.' }
];

/** Deterministic PRNG so repeated seeds produce the same demo numbers. */
function rng (seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

/** An ObjectId whose embedded timestamp is `date` — stats aggregate on it. */
function idAt (date) {
  const ts = Math.floor(date.getTime() / 1000).toString(16).padStart(8, '0');
  return new ObjectId(ts + new ObjectId().toHexString().substring(8));
}

const client = new MongoClient(uri);
await client.connect();

const cr = client.db('sciencebowlreader');
const ai = client.db('account-info');

const sets = cr.collection('sets');
const packets = cr.collection('packets');
const tossups = cr.collection('tossups');
const bonuses = cr.collection('bonuses');
const users = ai.collection('users');
const tossupData = ai.collection('tossup-data');

// Always clear previous demo rows first, so the script is idempotent.
const cleared = await Promise.all([
  sets.deleteMany({ demo: true }),
  packets.deleteMany({ demo: true }),
  tossups.deleteMany({ demo: true }),
  bonuses.deleteMany({ demo: true }),
  users.deleteMany({ demo: true }),
  tossupData.deleteMany({ demo: true })
]);
const removed = cleared.reduce((a, r) => a + r.deletedCount, 0);

if (process.argv.includes('--drop')) {
  console.log(`Removed ${removed} demo documents.`);
  await client.close();
  process.exit(0);
}

const now = new Date();
let tossupCount = 0;
let bonusCount = 0;
const seededTossups = [];

for (const set of SETS) {
  const setId = new ObjectId();
  await sets.insertOne({
    _id: setId,
    name: set.name,
    year: set.year,
    difficulty: set.difficulty,
    standard: true,
    private: false,
    createdAt: now,
    updatedAt: now,
    demo: true
  });

  const setEmbed = { _id: setId, name: set.name, year: set.year, standard: true, private: false };

  for (let p = 1; p <= set.packets; p++) {
    const packetId = new ObjectId();
    const packetName = `Packet ${p}`;
    await packets.insertOne({
      _id: packetId,
      name: packetName,
      number: p,
      set: setEmbed,
      demo: true
    });

    // Rotate the question pool so each packet differs.
    const offset = (p - 1) * 5;
    const picks = Q.map((_, i) => ({ item: Q[(i + offset) % Q.length], index: i }));

    const tossupDocs = picks.map(({ item: [category, subcategory, question, answer, sanitized, questionType, choices], index: i }) => {
      const _id = new ObjectId();
      seededTossups.push({ _id, category, subcategory, setId, difficulty: set.difficulty });
      const doc = {
        _id,
        question,
        answer,
        answer_sanitized: sanitized,
        question_sanitized: question,
        category,
        subcategory,
        questionType,
        difficulty: set.difficulty,
        packet: { _id: packetId, name: packetName, number: p },
        set: setEmbed,
        setName: set.name,
        type: 'tossup',
        packetNumber: p,
        questionNumber: i + 1,
        number: i + 1,
        setYear: set.year,
        createdAt: now,
        updatedAt: now,
        demo: true
      };
      if (choices) doc.choices = choices;
      return doc;
    });
    await tossups.insertMany(tossupDocs);
    tossupCount += tossupDocs.length;

    const bonusDocs = picks.map(({ item: [category], index: i }) => {
      const pool = BONUSES[category];
      const [question, answer, sanitized, questionType, choices] = pool[i % pool.length];
      const doc = {
        _id: new ObjectId(),
        leadin: '',
        parts: [question],
        answers: [answer],
        answers_sanitized: [sanitized],
        values: [10],
        category,
        subcategory: tossupDocs[i].subcategory,
        questionType,
        difficulty: set.difficulty,
        packet: { _id: packetId, name: packetName, number: p },
        set: setEmbed,
        setName: set.name,
        type: 'bonus',
        packetNumber: p,
        questionNumber: i + 1,
        tossupNumber: i + 1,
        number: i + 1,
        setYear: set.year,
        createdAt: now,
        updatedAt: now,
        demo: true
      };
      if (choices) doc.choices = choices;
      return doc;
    });
    await bonuses.insertMany(bonusDocs);
    bonusCount += bonusDocs.length;
  }
}

// ── Users and buzz history ────────────────────────────────────────────────
// tossup-data drives the dashboard tiles, the category breakdown and the
// leaderboard. getLeaderboard only counts rows with pp > 0.
const userDocs = DEMO_USERS.map(u => ({
  _id: new ObjectId(),
  username: u.username,
  name: u.name,
  email: `${u.username.replace(/[^a-z0-9]/gi, '')}@example.invalid`,
  usernameSet: true,
  verifiedEmail: true,
  createdAt: now,
  demo: true
}));
await users.insertMany(userDocs);

const random = rng(42);
const buzzes = [];

userDocs.forEach((user, userIndex) => {
  // The dev user gets the richest history so the dashboard looks alive.
  const days = userIndex === 0 ? 45 : 30;
  const perDay = userIndex === 0 ? 12 : 8;
  // Stronger players sit higher on the leaderboard.
  const skill = 0.6 + (userIndex === 0 ? 0.22 : (0.3 - userIndex * 0.05));

  for (let d = days; d >= 0; d--) {
    // Not every day has reading in it.
    if (random() < 0.25) continue;
    const when = new Date(now.getTime() - d * 86400000 + Math.floor(random() * 36000000));
    const count = 3 + Math.floor(random() * perDay);

    for (let i = 0; i < count; i++) {
      const q = seededTossups[Math.floor(random() * seededTossups.length)];
      const correct = random() < skill;
      // buzzFraction: 0 is the first word, 1 is the last; lower is faster.
      const buzzFraction = correct ? 0.35 + random() * 0.55 : 0;
      // A correct interrupt (buzz before the end) is worth the same 4 points.
      // Keep pp as a speed stat for the existing dashboard and leaderboard.
      const pp = correct ? Math.round(((1 - buzzFraction) * 100 + (buzzFraction < 0.25 ? 40 : 0)) * 10) / 10 : 0;
      buzzes.push({
        _id: idAt(when),
        user_id: user._id,
        tossup_id: q._id,
        set_id: q.setId,
        category: q.category,
        subcategory: q.subcategory,
        difficulty: q.difficulty,
        isCorrect: correct,
        pointValue: correct ? 4 : 0,
        celerity: buzzFraction,
        pp,
        multiplayer: false,
        createdAt: when,
        demo: true
      });
    }
  }
});

await tossupData.insertMany(buzzes);

console.log(`Seeded ${SETS.length} sets, ${tossupCount} tossups, ${bonusCount} bonuses,`);
console.log(`        ${userDocs.length} users and ${buzzes.length} buzzes.`);
console.log(`        (cleared ${removed} previous demo documents)`);
console.log('Run "npm run seed:demo -- --drop" to remove it all again.');

await client.close();
