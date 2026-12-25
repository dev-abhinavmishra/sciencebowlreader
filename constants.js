// Ranked play is switched off for now: its pages redirect home, its API answers
// 404 and match sockets are refused. The code stays; set RANKED_ENABLED=true to
// bring it back (and restore the navbar links).
const RANKED_ENABLED = process.env.RANKED_ENABLED === 'true';

// Tournaments are in beta: only admins can see or open them (see
// server/tournament/beta-gate.js). Set TOURNAMENTS_PUBLIC=true to open them to
// everyone, and drop the admin checks marked "tournaments beta" in client/.
const TOURNAMENTS_PUBLIC = process.env.TOURNAMENTS_PUBLIC === 'true';

const DEFAULT_QUERY_RETURN_LENGTH = 25;
const MAX_QUERY_RETURN_LENGTH = 10000;

const DEFAULT_MIN_YEAR = 2010;
// No upper limit by default: a fixed year here hid every newer set.
const DEFAULT_MAX_YEAR = null;

const DIFFICULTIES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

// Science Bowl subject areas. Must match what server/parser.js tags questions
// with: Life Science, Physical Science (chemistry and physics), Earth and
// Space Science, Energy, Mathematics, and the general Mixed set.
const CATEGORIES = ['Life Science', 'Physical Science', 'Earth and Space Science', 'Energy', 'Mathematics', 'Mixed'];
const SUBCATEGORY_TO_CATEGORY = {
  Biology: 'Life Science',
  Botany: 'Life Science',
  Zoology: 'Life Science',
  Genetics: 'Life Science',
  Anatomy: 'Life Science',
  Physiology: 'Life Science',
  Ecology: 'Life Science',
  Microbiology: 'Life Science',
  'Life Science': 'Life Science',
  Chemistry: 'Physical Science',
  'Organic Chemistry': 'Physical Science',
  Physics: 'Physical Science',
  Mechanics: 'Physical Science',
  Electromagnetism: 'Physical Science',
  Optics: 'Physical Science',
  'Physical Science': 'Physical Science',
  'Earth Science': 'Earth and Space Science',
  Geology: 'Earth and Space Science',
  Meteorology: 'Earth and Space Science',
  Oceanography: 'Earth and Space Science',
  Astronomy: 'Earth and Space Science',
  Astrophysics: 'Earth and Space Science',
  'Earth and Space Science': 'Earth and Space Science',
  Energy: 'Energy',
  'Renewable Energy': 'Energy',
  'Energy Science': 'Energy',
  Mathematics: 'Mathematics',
  Math: 'Mathematics',
  Algebra: 'Mathematics',
  Geometry: 'Mathematics',
  Calculus: 'Mathematics',
  'Number Theory': 'Mathematics',
  Computation: 'Mathematics',
  'Computer Science': 'Mathematics',
  'General Science': 'Mixed',
  Mixed: 'Mixed'
};
const SUBCATEGORIES_FLATTENED = Object.keys(SUBCATEGORY_TO_CATEGORY);

const ALTERNATE_SUBCATEGORY_TO_CATEGORY = {
  'Life Science': 'Life Science',
  'Physical Science': 'Physical Science',
  'Earth and Space Science': 'Earth and Space Science',
  Energy: 'Energy',
  Mathematics: 'Mathematics',
  Mixed: 'Mixed'
};
const ALTERNATE_SUBCATEGORIES_FLATTENED = Object.keys(ALTERNATE_SUBCATEGORY_TO_CATEGORY);

const COOKIE_MAX_AGE = 1000 * 60 * 60 * 24 * 7; // 7 days
const WEBSOCKET_MAX_PAYLOAD = 1024 * 10 * 1; // 10 KB

const ADJECTIVES = ['adaptable', 'adept', 'affectionate', 'agreeable', 'alluring', 'amazing', 'ambitious', 'amiable', 'ample', 'approachable', 'awesome', 'blithesome', 'bountiful', 'brave', 'breathtaking', 'bright', 'brilliant', 'capable', 'captivating', 'charming', 'competitive', 'confident', 'considerate', 'courageous', 'creative', 'dazzling', 'determined', 'devoted', 'diligent', 'diplomatic', 'dynamic', 'educated', 'efficient', 'elegant', 'enchanting', 'energetic', 'engaging', 'excellent', 'fabulous', 'faithful', 'fantastic', 'favorable', 'fearless', 'flexible', 'focused', 'fortuitous', 'frank', 'friendly', 'funny', 'generous', 'giving', 'gleaming', 'glimmering', 'glistening', 'glittering', 'glowing', 'gorgeous', 'gregarious', 'gripping', 'hardworking', 'helpful', 'hilarious', 'honest', 'humorous', 'imaginative', 'incredible', 'independent', 'inquisitive', 'insightful', 'kind', 'knowledgeable', 'likable', 'lovely', 'loving', 'loyal', 'lustrous', 'magnificent', 'marvelous', 'mirthful', 'moving', 'nice', 'optimistic', 'organized', 'outstanding', 'passionate', 'patient', 'perfect', 'persistent', 'personable', 'philosophical', 'plucky', 'polite', 'powerful', 'productive', 'proficient', 'propitious', 'qualified', 'ravishing', 'relaxed', 'remarkable', 'resourceful', 'responsible', 'romantic', 'rousing', 'sensible', 'shimmering', 'shining', 'sincere', 'sleek', 'sparkling', 'spectacular', 'spellbinding', 'splendid', 'stellar', 'stunning', 'stupendous', 'super', 'technological', 'thoughtful', 'twinkling', 'unique', 'upbeat', 'vibrant', 'vivacious', 'vivid', 'warmhearted', 'willing', 'wondrous', 'zestful'];
const ANIMALS = ['aardvark', 'alligator', 'alpaca', 'anaconda', 'ant', 'anteater', 'antelope', 'aphid', 'armadillo', 'baboon', 'badger', 'barracuda', 'bat', 'beaver', 'bedbug', 'bee', 'bird', 'bison', 'bobcat', 'buffalo', 'butterfly', 'buzzard', 'camel', 'carp', 'cat', 'caterpillar', 'catfish', 'cheetah', 'chicken', 'chimpanzee', 'chipmunk', 'cobra', 'cod', 'condor', 'cougar', 'cow', 'coyote', 'crab', 'cricket', 'crocodile', 'crow', 'cuckoo', 'deer', 'dinosaur', 'dog', 'dolphin', 'donkey', 'dove', 'dragonfly', 'duck', 'eagle', 'eel', 'elephant', 'emu', 'falcon', 'ferret', 'finch', 'fish', 'flamingo', 'flea', 'fly', 'fox', 'frog', 'goat', 'goose', 'gopher', 'gorilla', 'hamster', 'hare', 'hawk', 'hippopotamus', 'horse', 'hummingbird', 'husky', 'iguana', 'impala', 'kangaroo', 'lemur', 'leopard', 'lion', 'lizard', 'llama', 'lobster', 'margay', 'monkey', 'moose', 'mosquito', 'moth', 'mouse', 'mule', 'octopus', 'orca', 'ostrich', 'otter', 'owl', 'ox', 'oyster', 'panda', 'parrot', 'peacock', 'pelican', 'penguin', 'perch', 'pheasant', 'pig', 'pigeon', 'porcupine', 'quagga', 'rabbit', 'raccoon', 'rat', 'rattlesnake', 'rooster', 'seal', 'sheep', 'skunk', 'sloth', 'snail', 'snake', 'spider', 'tiger', 'whale', 'wolf', 'wombat', 'zebra'];

const SCIENCEBOWLREADER_EMAIL_ADDRESS = 'noreply@sciencebowlreader.org';

export {
  DEFAULT_QUERY_RETURN_LENGTH,
  MAX_QUERY_RETURN_LENGTH,
  DEFAULT_MIN_YEAR,
  DEFAULT_MAX_YEAR,
  DIFFICULTIES,
  CATEGORIES,
  SUBCATEGORY_TO_CATEGORY,
  ALTERNATE_SUBCATEGORY_TO_CATEGORY,
  ALTERNATE_SUBCATEGORIES_FLATTENED,
  SUBCATEGORIES_FLATTENED,
  COOKIE_MAX_AGE,
  WEBSOCKET_MAX_PAYLOAD,
  ADJECTIVES,
  ANIMALS,
  SCIENCEBOWLREADER_EMAIL_ADDRESS,
  RANKED_ENABLED,
  TOURNAMENTS_PUBLIC
};
