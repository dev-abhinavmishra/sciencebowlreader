// Browser speech helpers for singleplayer voice mode.
//
// Uses the Web Speech API (speechSynthesis and, optionally,
// SpeechRecognition). No API key, no server calls, no extra dependencies.

export const SPEECH_UNSUPPORTED_MESSAGE = 'This browser does not support speech synthesis, so voice mode is unavailable. Text reading still works.';
export const RECOGNITION_UNSUPPORTED_MESSAGE = 'This browser does not support speech recognition. Type your answers instead.';

export const SPEECH_RATE_MIN = 0.5;
export const SPEECH_RATE_MAX = 2;
export const SPEECH_PITCH_MIN = 0.5;
export const SPEECH_PITCH_MAX = 1.5;

// A short pause between the statement of a tossup and its question.
export const SPEECH_PAUSE_MS = 450;
export const SPEECH_PREVIEW_TEXT = 'What is the molar mass of H2SO4? Give your answer in grams per mole.';

function clamp (value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function clampSpeechRate (value) {
  return clamp(value, SPEECH_RATE_MIN, SPEECH_RATE_MAX, 1);
}

export function clampSpeechPitch (value) {
  return clamp(value, SPEECH_PITCH_MIN, SPEECH_PITCH_MAX, 1);
}

const ENTITY_MAP = {
  nbsp: ' ',
  amp: '&',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  mdash: '—',
  ndash: '–',
  hellip: '...',
  lsquo: "'",
  rsquo: "'",
  ldquo: '"',
  rdquo: '"',
  rarr: '→',
  larr: '←',
  harr: '↔',
  times: '×',
  deg: '°',
  middot: '·',
  bull: '•',
  sup2: '²',
  sup3: '³',
  frac12: '½',
  frac14: '¼',
  frac34: '¾'
};

function decodeEntity (match, name) {
  const lower = name.toLowerCase();
  if (lower.startsWith('#x')) {
    const code = parseInt(name.slice(2), 16);
    return Number.isFinite(code) && code > 0 && code <= 0x10FFFF ? String.fromCodePoint(code) : match;
  }
  if (name.startsWith('#')) {
    const code = parseInt(name.slice(1), 10);
    return Number.isFinite(code) && code > 0 && code <= 0x10FFFF ? String.fromCodePoint(code) : match;
  }
  return ENTITY_MAP[lower] ?? match;
}

// Strips HTML tags and the entities packets use, so speech synthesis reads
// the words and not markup. Collapses runs of whitespace.
export function cleanSpeechText (html) {
  return String(html ?? '')
    // Superscript and subscript tags usually sit inside a word: 1<sup>st</sup>,
    // or hold a charge or isotope mass: 10<sup>8</sup>, <sup>14</sup>C.
    .replace(/<sup\b[^>]*>([^<]*)<\/sup>/gi, (match, inner, offset, whole) => {
      const sup = inner.trim();
      // Ordinal suffixes stay attached: 1<sup>st</sup> -> 1st.
      if (/^(?:st|nd|rd|th)$/i.test(sup)) return sup;
      // Ionic charges: Fe<sup>3+</sup> -> Fe3 plus, SO<sub>4</sub><sup>2-</sup> -> SO4 2 minus.
      if (/^\d*[+−-]$/.test(sup)) {
        const digits = sup.slice(0, -1);
        return ` ${digits ? digits + ' ' : ''}${sup.endsWith('+') ? 'plus' : 'minus'}`;
      }
      const prev = whole[offset - 1] || '';
      const next = whole[offset + match.length] || '';
      // Exponents: 10<sup>8</sup>, x<sup>2</sup>, (x + 1)<sup>3</sup>.
      if (/[A-Za-z0-9)\]]/.test(prev) && /^[+\-−]?\d+$/.test(sup)) return '^' + sup;
      // Isotope mass numbers: <sup>14</sup>C reads as "14 C".
      if (/[A-Za-z]/.test(next) && /^\d+$/.test(sup)) return ' ' + sup + ' ';
      return sup;
    })
    .replace(/<sub\b[^>]*>([^<]*)<\/sub>/gi, (match, inner) => inner.trim())
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, decodeEntity)
    .replace(/\s+/g, ' ')
    .trim();
}

// ── Pronunciation rules ─────────────────────────────────────────────────────
// Everything that changes what the voice says lives in this one object, so
// pronunciation can be tuned without touching the reader. Rules run in the
// order they are listed in prepareSpeechText().
export const PRONUNCIATION_RULES = {
  // Symbols and marks said as words, never as characters.
  symbols: [
    ['⟶', ' yields '],
    ['→', ' yields '],
    ['->', ' yields '],
    ['⇒', ' implies '],
    ['←', ' from '],
    ['⟵', ' from '],
    ['<-', ' from '],
    ['↔', ' and '],
    ['&', ' and '],
    ['±', ' plus or minus '],
    ['≈', ' approximately '],
    ['≠', ' is not equal to '],
    ['≤', ' is less than or equal to '],
    ['≥', ' is greater than or equal to '],
    ['≡', ' is equivalent to '],
    ['≅', ' is congruent to '],
    ['∝', ' is proportional to '],
    ['∞', ' infinity '],
    ['∑', ' the sum of '],
    ['∫', ' the integral of '],
    ['∂', ' partial '],
    ['∇', ' del '],
    ['∠', ' angle '],
    ['⊥', ' perpendicular to '],
    ['∥', ' parallel to '],
    ['√', ' the square root of '],
    ['∛', ' the cube root of '],
    ['^', ' to the power of '],
    ['+', ' plus '],
    ['=', ' equals '],
    ['×', ' times '],
    ['÷', ' divided by '],
    ['°C', ' degrees Celsius '],
    ['°F', ' degrees Fahrenheit '],
    ['°', ' degrees '],
    ['%', ' percent '],
    ['§', ' section '],
    ['№', ' number '],
    ['#', ' number '],
    ['•', ', '],
    ['·', ' times '],
    ['†', ''],
    ['‡', ''],
    ['…', '...'],
    // Greek letters used as variables and constants.
    ['Α', ' Alpha '], ['α', ' alpha '],
    ['Β', ' Beta '], ['β', ' beta '],
    ['Γ', ' Gamma '], ['γ', ' gamma '],
    ['Δ', ' Delta '], ['δ', ' delta '],
    ['Ε', ' Epsilon '], ['ε', ' epsilon '],
    ['Ζ', ' Zeta '], ['ζ', ' zeta '],
    ['Η', ' Eta '], ['η', ' eta '],
    ['Θ', ' Theta '], ['θ', ' theta '],
    ['Ι', ' Iota '], ['ι', ' iota '],
    ['Κ', ' Kappa '], ['κ', ' kappa '],
    ['Λ', ' Lambda '], ['λ', ' lambda '],
    ['Μ', ' Mu '], ['μ', ' mu '],
    ['Ν', ' Nu '], ['ν', ' nu '],
    ['Ξ', ' Xi '], ['ξ', ' xi '],
    ['Ο', ' Omicron '], ['ο', ' omicron '],
    ['Π', ' Pi '], ['π', ' pi '],
    ['Ρ', ' Rho '], ['ρ', ' rho '],
    ['Σ', ' Sigma '], ['σ', ' sigma '], ['ς', ' sigma '],
    ['Τ', ' Tau '], ['τ', ' tau '],
    ['Υ', ' Upsilon '], ['υ', ' upsilon '],
    ['Φ', ' Phi '], ['φ', ' phi '],
    ['Χ', ' Chi '], ['χ', ' chi '],
    ['Ψ', ' Psi '], ['ψ', ' psi '],
    ['Ω', ' Omega '], ['ω', ' omega ']
  ],
  // Abbreviations said as full words. Dotted forms go before the short ones.
  abbreviations: [
    [/\be\.g\./gi, 'for example'],
    [/\bi\.e\./gi, 'that is'],
    [/\betc\./gi, 'et cetera'],
    [/\bet al\./gi, 'and others'],
    [/\bvs\.?(?=\s|$)/gi, 'versus'],
    [/\bMr\./g, 'Mister'],
    [/\bMrs\./g, 'Missus'],
    [/\bMs\./g, 'Miss'],
    [/\bDr\./g, 'Doctor'],
    [/\bProf\./g, 'Professor'],
    [/\bJr\./g, 'Junior'],
    [/\bSr\./g, 'Senior'],
    [/\bNo\.(?=\s*\d)/g, 'number'],
    [/\bNum\.(?=\s*\d)/g, 'number'],
    [/\bapprox\./gi, 'approximately'],
    [/\bcf\./gi, 'compare'],
    [/\bca\.(?=\s*\d)/gi, 'circa'],
    [/\bc\.(?=\s*\d)/g, 'circa'],
    [/\bCh\.(?=\s*\d)/g, 'Chapter'],
    [/\bVol\.(?=\s*\d)/g, 'Volume'],
    [/\bFig\.(?=\s*\d)/g, 'Figure'],
    [/\bEq\.(?=\s*\d)/g, 'Equation'],
    [/\bpp\.(?=\s*\d)/g, 'pages'],
    [/\bp\.(?=\s*\d)/g, 'page'],
    // Era labels keep a period when they end a sentence ("... in 44 B.C. Who")
    // but not when a year or a lowercase word follows.
    [/\bB\.C\.E\./g, 'B C E.'],
    [/\bB\.C\./g, 'B C.'],
    [/\bA\.D\.(?=\s*\d)/g, 'A D'],
    [/\bA\.D\./g, 'A D.'],
    [/\bC\.E\.(?=\s*\d)/g, 'C E'],
    [/\bC\.E\./g, 'C E.']
  ],
  // Eponyms and scientific names English voices often stress wrongly.
  // Keys are lowercase and may contain a space; values are how the voice says them.
  names: {
    euler: 'OY-ler',
    eulerian: 'oy-LAIR-ee-an',
    gauss: 'gows',
    gaussian: 'GOW-see-an',
    fourier: 'FOO-ree-ay',
    laplace: 'luh-PLAHSS',
    lagrange: 'luh-GRAWNZH',
    lagrangian: 'luh-GRAWN-jee-an',
    leibniz: 'LYBE-nits',
    descartes: 'day-KART',
    pythagoras: 'pih-THAG-uh-russ',
    pythagorean: 'pih-thag-uh-REE-an',
    archimedes: 'ar-kih-MEE-deez',
    euclid: 'YOO-klid',
    euclidean: 'yoo-KLID-ee-an',
    avogadro: 'ah-voh-GAH-droh',
    bohr: 'bore',
    planck: 'plahnk',
    heisenberg: 'HY-zen-bairg',
    schrodinger: 'SHROH-ding-er',
    rontgen: 'RENT-gun',
    roentgen: 'RENT-gun',
    becquerel: 'bek-uh-REL',
    chandrasekhar: 'chun-druh-SAY-kar',
    moseley: 'MOHZ-lee',
    boltzmann: 'BOHLTS-mahn',
    gibbs: 'gibz',
    nernst: 'nairnst',
    faraday: 'FAIR-uh-day',
    ampere: 'AM-peer',
    volta: 'VOHL-tuh',
    joule: 'jool',
    coulomb: 'KOO-lom',
    ohm: 'ome',
    pascal: 'pass-KAL',
    torricelli: 'tor-ih-CHEL-ee',
    bernoulli: 'ber-NOO-lee',
    doppler: 'DOP-ler',
    hertz: 'hurts',
    kepler: 'KEP-ler',
    galileo: 'gal-ih-LAY-oh',
    copernicus: 'koh-PUR-nih-kuss',
    hubble: 'HUB-ul',
    fermi: 'FAIR-mee',
    pauli: 'POW-lee',
    dirac: 'dih-RAK',
    feynman: 'FINE-mun',
    noether: 'NUR-ter',
    curie: 'kyoo-REE',
    linnaeus: 'lih-NAY-us',
    mendel: 'MEN-dul',
    pasteur: 'pass-TUR',
    leuwenhoek: 'LAY-ven-hook',
    leeuwenhoek: 'LAY-ven-hook',
    spallanzani: 'spah-lahn-ZAH-nee',
    lavoisier: 'lah-vwah-zee-AY',
    priestley: 'PREEST-lee',
    dalton: 'DAWL-tun',
    rutherford: 'RUTH-er-furd',
    thomson: 'TOM-sun',
    millikan: 'MIL-ih-kun',
    chadwick: 'CHAD-wik',
    oppenheimer: 'OP-en-hy-mer',
    turing: 'TOOR-ing',
    godel: 'GUR-del',
    riemann: 'REE-mahn',
    loewi: 'LOH-ee',
    krebs: 'krebz',
    calvin: 'KAL-vin',
    pasteurization: 'pass-chur-ih-ZAY-shun',
    watson: 'WAHT-sun',
    crick: 'krik',
    darwin: 'DAR-win',
    wallace: 'WAWL-iss',
    hooke: 'hook',
    halsted: 'HAWL-sted',
    boas: 'BOH-az',
    'de broglie': 'duh BROH-lee',
    'le chatelier': 'luh shah-tel-YAY',
    'van der waals': 'van der wahlz',
    'avogadro': 'ah-voh-GAH-droh',
    'arrhenius': 'uh-RAY-nee-us',
    'maxwell': 'MAKS-wel',
    'celsius': 'SEL-see-us',
    'fahrenheit': 'FAIR-un-hite',
    'kelvin': 'KEL-vin',
    'parsec': 'PAR-sek',
    'parsecs': 'PAR-seks',
    'angstrom': 'ANG-strum',
    'angstroms': 'ANG-strumz',
    'mitochondria': 'my-toh-KON-dree-uh',
    'mitochondrion': 'my-toh-KON-dree-un',
    'ribosome': 'RY-buh-sohm',
    'lysosome': 'LY-suh-sohm',
    'golgi': 'GOL-jee',
    'eukaryote': 'yoo-KAIR-ee-oht',
    'prokaryote': 'proh-KAIR-ee-oht',
    'phylum': 'FY-lum',
    'phyla': 'FY-luh',
    'cnidaria': 'ny-DAIR-ee-uh',
    'chitin': 'KY-tin',
    'coelacanth': 'SEE-luh-kanth',
    'archaea': 'ar-KEE-uh',
    'bacteriophage': 'bak-TEER-ee-oh-fayj',
    'homeostasis': 'hoh-mee-oh-STAY-sis',
    'osmosis': 'oz-MOH-sis',
    'meiosis': 'my-OH-sis',
    'mitosis': 'my-TOH-sis',
    'apoptosis': 'ay-pop-TOH-sis',
    'quasar': 'KWAY-zar',
    'quasars': 'KWAY-zarz',
    'pulsar': 'PUL-sar',
    'pulsars': 'PUL-sarz',
    'nucleus': 'NOO-klee-us',
    'neutrino': 'noo-TREE-noh',
    'neutrinos': 'noo-TREE-nohz',
    'boson': 'BOH-son',
    'bosons': 'BOH-sonz',
    'lepton': 'LEP-ton',
    'leptons': 'LEP-tonz',
    'hadron': 'HAD-ron',
    'hadrons': 'HAD-ronz',
    'meson': 'MAY-zon',
    'mesons': 'MAY-zonz',
    'baryon': 'BAIR-ee-on',
    'baryons': 'BAIR-ee-onz',
    'quark': 'kwark',
    'quarks': 'kwarx',
    'gluon': 'GLOO-on',
    'gluons': 'GLOO-onz',
    'muon': 'MYOO-on',
    'muons': 'MYOO-onz',
    'pion': 'PY-on',
    'pions': 'PY-onz',
    'kaon': 'KAY-on',
    'kaons': 'KAY-onz',
    'axion': 'AK-see-on',
    'axions': 'AK-see-onz'
  },
  // All-caps acronyms that should be said letter by letter. Mixed-case forms
  // such as mRNA are matched exactly too.
  spelledAcronyms: [
    'DNA', 'RNA', 'mRNA', 'tRNA', 'rRNA', 'siRNA', 'miRNA', 'snRNA',
    'ATP', 'ADP', 'AMP', 'GTP', 'GDP', 'NAD', 'NADH', 'NADP', 'NADPH', 'FAD', 'FADH2',
    'PCR', 'RT-PCR', 'MRI', 'fMRI', 'EEG', 'ECG', 'EKG', 'EMG', 'HIV', 'HPV',
    'PVC', 'PCB', 'PCBs', 'CFC', 'CFCs', 'HCFC', 'LED', 'LCD', 'CPU', 'GPU',
    'RAM', 'ROM', 'USB', 'TNT', 'TCA', 'DNP', 'BMR', 'BMI', 'CFU', 'LD50', 'LD',
    'pH', 'pOH', 'Ka', 'Kb', 'Kw', 'Keq', 'IUPAC', 'SI', 'CGS', 'MKS',
    'BRCA1', 'BRCA2', 'TP53', 'CFTR', 'EGFR', 'HER2', 'HLA', 'ABO', 'CD4', 'CD8',
    'MYC', 'KRAS', 'RAS', 'RB1', 'APC', 'ATM', 'PTEN', 'VEGF', 'ACE2',
    'US', 'USA', 'UK', 'USSR', 'ID', 'DC', 'MD', 'CD', 'CC', 'MM', 'MC',
    'CRT', 'DIP', 'RPM', 'RMS', 'AC', 'DC', 'EMF', 'UV', 'IR', 'XRF', 'NMR',
    'CT', 'PET', 'SPECT', 'LASIK', 'BUN', 'WBC', 'RBC', 'ECM', 'ERV', 'Hfr'
  ],
  // Acronyms that are said as a word instead of letter by letter.
  saidAsWords: {
    NASA: 'Nasa',
    NOA: 'Noa',
    NOAA: 'Noah',
    USGS: 'U S G S',
    CDC: 'C D C',
    WHO: 'W H O',
    EPA: 'E P A',
    DOE: 'D O E',
    NSF: 'N S F',
    CRISPR: 'crisper',
    ELISA: 'elisa',
    LASER: 'laser',
    RADAR: 'radar',
    SONAR: 'sonar',
    SCUBA: 'scuba',
    AIDS: 'aids',
    SARS: 'sars',
    MERS: 'mers',
    COVID: 'covid',
    ASCII: 'askee',
    POSITRON: 'positron'
  },
  // Common formulas always read symbol by symbol and number by number.
  commonFormulas: [
    'H2O', 'CO2', 'CO', 'H2SO4', 'H2SO3', 'HNO3', 'HCl', 'NaOH', 'KOH',
    'NaCl', 'NH3', 'CH4', 'O2', 'N2', 'H2', 'C6H12O6', 'H2O2', 'CaCO3',
    'H3PO4', 'SO2', 'SO3', 'NO2', 'NO', 'N2O', 'O3', 'CH3OH', 'C2H5OH',
    'Fe2O3', 'MgO', 'Al2O3', 'KMnO4', 'NaHCO3', 'C2H2', 'C2H4', 'C2H6',
    'NH4Cl', 'AgNO3', 'CuSO4', 'ZnO', 'PbO', 'H2S', 'HF', 'HBr', 'HI',
    'PCl5', 'SF6', 'BF3', 'SiCl4', 'H2CO3', 'Ca(OH)2', 'Al(OH)3', 'FeSO4',
    'CuCl2', 'K2SO4', 'Na2CO3', 'CCl4', 'CHCl3', 'CH3COOH', 'Na2SO4',
    'KNO3', 'CaCl2', 'MgCl2', 'FeCl3', 'CuO', 'SiO2', 'N2O4', 'HCN'
  ],
  // Unit abbreviations expanded when they follow a number.
  units: [
    ['m/s^2', 'meters per second squared'],
    ['m/s²', 'meters per second squared'],
    ['m/s', 'meters per second'],
    ['km/s', 'kilometers per second'],
    ['cm/s', 'centimeters per second'],
    ['km/h', 'kilometers per hour'],
    ['kg/m^3', 'kilograms per cubic meter'],
    ['kg/m³', 'kilograms per cubic meter'],
    ['g/cm^3', 'grams per cubic centimeter'],
    ['g/cm³', 'grams per cubic centimeter'],
    ['kJ/mol', 'kilojoules per mole'],
    ['g/mol', 'grams per mole'],
    ['mol/L', 'moles per liter'],
    ['J/g', 'joules per gram'],
    ['mi/h', 'miles per hour'],
    ['ft/s^2', 'feet per second squared'],
    ['ft/s', 'feet per second']
  ],
  // Roman numerals: words that turn a numeral into a cardinal after it.
  romanKeywords: [
    'war', 'wars', 'book', 'chapter', 'part', 'volume', 'act', 'scene', 'legion',
    'section', 'class', 'grade', 'page', 'line', 'number', 'appendix', 'type',
    'group', 'period', 'phase', 'stage', 'level', 'factor', 'complex', 'form',
    'kind', 'series', 'canto', 'tablet', 'dynasty', 'olympiad'
  ],
  romanNameStopwords: [
    'the', 'a', 'an', 'in', 'on', 'at', 'of', 'to', 'for', 'from', 'by', 'with',
    'and', 'or', 'but', 'this', 'that', 'these', 'those', 'he', 'she', 'it',
    'they', 'we', 'you', 'his', 'her', 'its', 'their', 'our', 'my', 'when',
    'while', 'after', 'before', 'during', 'since', 'because', 'although', 'if',
    'as', 'so', 'then', 'there', 'here', 'also', 'however'
  ],
  // All-caps words that look like Roman numerals but are not.
  romanWordExceptions: ['MIX', 'CIV', 'DIV', 'LIV', 'DC', 'MD', 'CD', 'CC', 'MM', 'MC', 'CML', 'DIM']
};

const SPELLED_ACRONYM_SET = new Set(PRONUNCIATION_RULES.spelledAcronyms);
const SPELLED_ACRONYM_LOOKUP = new Map(PRONUNCIATION_RULES.spelledAcronyms.map(a => [a.toLowerCase(), a]));
const SAID_AS_WORDS = new Map(Object.entries(PRONUNCIATION_RULES.saidAsWords));
const SAID_AS_WORDS_LOWER = new Map(Object.entries(PRONUNCIATION_RULES.saidAsWords).map(([k, v]) => [k.toLowerCase(), v]));
const COMMON_FORMULAS = new Set(PRONUNCIATION_RULES.commonFormulas);
const ROMAN_KEYWORDS = new Set(PRONUNCIATION_RULES.romanKeywords);
const ROMAN_NAME_STOPWORDS = new Set(PRONUNCIATION_RULES.romanNameStopwords);
const ROMAN_WORD_EXCEPTIONS = new Set(PRONUNCIATION_RULES.romanWordExceptions);

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

export function numberToWords (value) {
  const n = Math.max(0, Math.min(3999, Math.floor(Number(value) || 0)));
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
  if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + numberToWords(n % 100) : '');
  return ONES[Math.floor(n / 1000)] + ' thousand' + (n % 1000 ? ' ' + numberToWords(n % 1000) : '');
}

const ORDINAL_WORDS = {
  one: 'first', two: 'second', three: 'third', four: 'fourth', five: 'fifth',
  six: 'sixth', seven: 'seventh', eight: 'eighth', nine: 'ninth', ten: 'tenth',
  eleven: 'eleventh', twelve: 'twelfth', thirteen: 'thirteenth', fourteen: 'fourteenth',
  fifteen: 'fifteenth', sixteen: 'sixteenth', seventeen: 'seventeenth', eighteen: 'eighteenth',
  nineteen: 'nineteenth', twenty: 'twentieth', thirty: 'thirtieth', forty: 'fortieth',
  fifty: 'fiftieth', sixty: 'sixtieth', seventy: 'seventieth', eighty: 'eightieth',
  ninety: 'ninetieth', hundred: 'hundredth', thousand: 'thousandth'
};

export function ordinalWord (value) {
  const words = numberToWords(value);
  const parts = words.split(/([ -])/);
  for (let i = parts.length - 1; i >= 0; i--) {
    if (ORDINAL_WORDS[parts[i]]) {
      parts[i] = ORDINAL_WORDS[parts[i]];
      break;
    }
  }
  return parts.join('');
}

// Returns 0 when the token is not a well-formed Roman numeral.
export function romanToNumber (roman) {
  const token = String(roman ?? '');
  if (!/^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(token) || !token) return 0;
  const values = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < token.length; i++) {
    const current = values[token[i]];
    const next = values[token[i + 1]] || 0;
    total += current < next ? -current : current;
  }
  return total;
}

function escapeRegExp (value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const NAME_KEYS = Object.keys(PRONUNCIATION_RULES.names).sort((a, b) => b.length - a.length);
const NAMES_RE = new RegExp(
  `\\b(?:${NAME_KEYS.map(escapeRegExp).join('|')})\\b`,
  'gi'
);

const QUESTION_START = /^(?:Who|Whom|Whose|What|Which|Where|When|Why|How|In\s+(?:which|what)|On\s+(?:which|what)|By\s+(?:which|what)|For\s+(?:which|what)|From\s+(?:which|what)|Of\s+(?:which|what)|To\s+(?:which|what)|With\s+(?:which|what)|According\s+to|Name|Give|Identify|Describe|Calculate|Compute|Determine|Find|Solve|Evaluate|Simplify|Balance|Convert|Define|Explain|State|List|Order|Rank)\b/i;

function normalizeDashesAndQuotes (text) {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, ch => '^' + '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(ch))
    .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, ch => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(ch)))
    .replace(/½/g, ' one half ')
    .replace(/¼/g, ' one quarter ')
    .replace(/¾/g, ' three quarters ')
    .replace(/(\d)\s*[-–—]\s*(\d)/g, '$1 to $2')
    .replace(/\s*[–—]\s*/g, ', ');
}

// ── Chemical formulas ───────────────────────────────────────────────────────
// The 118 official element symbols. A token is read as a formula only when
// every letter group in it is a real element (so TP53 and BRCA1 are not).
const ELEMENTS = new Set([
  'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne', 'Na', 'Mg', 'Al', 'Si', 'P', 'S',
  'Cl', 'Ar', 'K', 'Ca', 'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn', 'Ga', 'Ge',
  'As', 'Se', 'Br', 'Kr', 'Rb', 'Sr', 'Y', 'Zr', 'Nb', 'Mo', 'Tc', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd',
  'In', 'Sn', 'Sb', 'Te', 'I', 'Xe', 'Cs', 'Ba', 'La', 'Ce', 'Pr', 'Nd', 'Pm', 'Sm', 'Eu', 'Gd',
  'Tb', 'Dy', 'Ho', 'Er', 'Tm', 'Yb', 'Lu', 'Hf', 'Ta', 'W', 'Re', 'Os', 'Ir', 'Pt', 'Au', 'Hg',
  'Tl', 'Pb', 'Bi', 'Po', 'At', 'Rn', 'Fr', 'Ra', 'Ac', 'Th', 'Pa', 'U', 'Np', 'Pu', 'Am', 'Cm',
  'Bk', 'Cf', 'Es', 'Fm', 'Md', 'No', 'Lr', 'Rf', 'Db', 'Sg', 'Bh', 'Hs', 'Mt', 'Ds', 'Rg', 'Cn',
  'Nh', 'Fl', 'Mc', 'Lv', 'Ts', 'Og'
]);

function formulaToSpeech (formula) {
  const tokens = String(formula).match(/[A-Z][a-z]?|\d+|[()]/g) || [];
  const out = [];
  for (const tok of tokens) {
    if (/^\d+$/.test(tok)) {
      out.push(numberToWords(Number(tok)));
    } else if (/^[A-Z][a-z]$/.test(tok)) {
      // Say both letters of a two-letter element symbol: Na -> N A.
      out.push(tok[0].toUpperCase(), tok[1].toUpperCase());
    } else if (/^[A-Z]$/.test(tok)) {
      out.push(tok);
    } else if (tok === '(' || tok === ')') {
      // Parentheses are silent in formulas.
    }
  }
  return out.join(' ');
}

function expandFormulas (text) {
  // Optional leading coefficient (2H2 + O2) stays in front of the spoken formula.
  return text.replace(/(^|[^A-Za-z0-9])(\d*)([A-Z][A-Za-z0-9()]*)\b/g, (match, lead, coefficient, formula) => {
    if (formula.length < 2 || formula.length > 24) return match;
    if (!/^[A-Za-z0-9()]+$/.test(formula)) return match;
    if (!/^(?:[A-Z][a-z]?|\(|\)|\d)+$/.test(formula)) return match;
    // Known gene/protein names (TP53, BRCA1) are spelled, not read as formulas.
    if (SPELLED_ACRONYM_LOOKUP.has(formula.toLowerCase())) return match;
    const hasDigit = /\d/.test(formula);
    const elementTokens = formula.match(/[A-Z][a-z]?/g) || [];
    if (elementTokens.length < 2) return match;
    if (!elementTokens.every(t => ELEMENTS.has(t))) return match;
    const hasMultiLetterElement = elementTokens.some(t => t.length === 2);
    const isKnown = COMMON_FORMULAS.has(formula);
    if (!isKnown && !hasDigit && !hasMultiLetterElement) return match;
    const spoken = formulaToSpeech(formula);
    return `${lead}${coefficient ? coefficient + ' ' : ''}${spoken}`;
  });
}

// ── Unit abbreviations after numbers ────────────────────────────────────────
function expandUnits (text) {
  let result = text;
  for (const [unit, spoken] of PRONUNCIATION_RULES.units) {
    const re = new RegExp(`(\\d(?:[\\d.,]*\\d)?)\\s*${escapeRegExp(unit)}(?![A-Za-z])`, 'g');
    result = result.replace(re, `$1 ${spoken}`);
  }
  // Single-letter units only when they directly follow a number.
  const simpleUnits = [
    [/\b(\d+(?:\.\d+)?)\s*mA\b/g, '$1 milliamps'],
    [/\b(\d+(?:\.\d+)?)\s*mV\b/g, '$1 millivolts'],
    [/\b(\d+(?:\.\d+)?)\s*kV\b/g, '$1 kilovolts'],
    [/\b(\d+(?:\.\d+)?)\s*kW\b/g, '$1 kilowatts'],
    [/\b(\d+(?:\.\d+)?)\s*MW\b/g, '$1 megawatts'],
    [/\b(\d+(?:\.\d+)?)\s*GW\b/g, '$1 gigawatts'],
    [/\b(\d+(?:\.\d+)?)\s*kJ\b/g, '$1 kilojoules'],
    [/\b(\d+(?:\.\d+)?)\s*kPa\b/g, '$1 kilopascals'],
    [/\b(\d+(?:\.\d+)?)\s*MPa\b/g, '$1 megapascals'],
    [/\b(\d+(?:\.\d+)?)\s*K\b/g, '$1 kelvins'],
    [/\b(\d+(?:\.\d+)?)\s*m\b/g, '$1 meters'],
    [/\b(\d+(?:\.\d+)?)\s*Hz\b/g, '$1 hertz'],
    [/\b(\d+(?:\.\d+)?)\s*kHz\b/g, '$1 kilohertz'],
    [/\b(\d+(?:\.\d+)?)\s*MHz\b/g, '$1 megahertz'],
    [/\b(\d+(?:\.\d+)?)\s*GHz\b/g, '$1 gigahertz'],
    [/\b(\d+(?:\.\d+)?)\s*mL\b/g, '$1 milliliters'],
    [/\b(\d+(?:\.\d+)?)\s*mL\b/g, '$1 milliliters'],
    [/\b(\d+(?:\.\d+)?)\s*kg\b/g, '$1 kilograms'],
    [/\b(\d+(?:\.\d+)?)\s*mg\b/g, '$1 milligrams'],
    [/\b(\d+(?:\.\d+)?)\s*µg\b/g, '$1 micrograms'],
    [/\b(\d+(?:\.\d+)?)\s*km\b/g, '$1 kilometers'],
    [/\b(\d+(?:\.\d+)?)\s*cm\b/g, '$1 centimeters'],
    [/\b(\d+(?:\.\d+)?)\s*mm\b/g, '$1 millimeters'],
    [/\b(\d+(?:\.\d+)?)\s*nm\b/g, '$1 nanometers'],
    [/\b(\d+(?:\.\d+)?)\s*µm\b/g, '$1 micrometers'],
    [/\b(\d+(?:\.\d+)?)\s*J\b/g, '$1 joules'],
    [/\b(\d+(?:\.\d+)?)\s*N\b/g, '$1 newtons'],
    [/\b(\d+(?:\.\d+)?)\s*W\b/g, '$1 watts'],
    [/\b(\d+(?:\.\d+)?)\s*V\b/g, '$1 volts'],
    [/\b(\d+(?:\.\d+)?)\s*A\b/g, '$1 amps'],
    [/\b(\d+(?:\.\d+)?)\s*Ω\b/g, '$1 ohms'],
    [/\b(\d+(?:\.\d+)?)\s*mol\b/g, '$1 moles'],
    [/\b(\d+(?:\.\d+)?)\s*L\b/g, '$1 liters'],
    [/\b(\d+(?:\.\d+)?)\s*kcal\b/g, '$1 kilocalories'],
    [/\b(\d+(?:\.\d+)?)\s*cal\b/g, '$1 calories']
  ];
  for (const [re, replacement] of simpleUnits) result = result.replace(re, replacement);
  // Compound units left over after an exponent was spoken ("ten to the eighth m/s").
  for (const [unit, spoken] of PRONUNCIATION_RULES.units) {
    if (unit.includes('/') && !/\^|²|³/.test(unit)) {
      result = result.replace(new RegExp(`(?<![A-Za-z/])${escapeRegExp(unit)}(?![A-Za-z/])`, 'g'), spoken);
    }
  }
  return result;
}

// ── Math notation ───────────────────────────────────────────────────────────
function exponentSpeech (exp) {
  const n = Number(exp);
  if (!Number.isFinite(n)) return `to the ${exp}`;
  if (n === 2) return 'squared';
  if (n === 3) return 'cubed';
  return `to the ${n < 0 ? 'negative ' : ''}${ordinalWord(Math.abs(n))}`;
}

function expandMath (text) {
  let result = text;
  // Scientific notation: 3.0 × 10^8 / 3.0 x 10^8 / 10^8.
  result = result.replace(
    /(\d+(?:\.\d+)?)\s*(?:×|x|\*|times)\s*10\s*\^\s*\(?([+-]?\d+)\)?/gi,
    (m, base, exp) => `${base} times ten ${exponentSpeech(exp)}`
  );
  result = result.replace(/10\s*\^\s*\(?([+-]?\d+)\)?/g, (m, exp) => `ten ${exponentSpeech(exp)}`);
  // Powers of variables and parenthesised expressions: x^2, (x + 1)^3.
  result = result.replace(
    /(\([^()]+\)|[A-Za-z][A-Za-z0-9]*|\d+)\s*\^\s*\(?([+-]?\d+)\)?/g,
    (m, base, exp) => `${base} ${exponentSpeech(exp)}`
  );
  // Roots.
  result = result.replace(/√\s*\(([^()]+)\)/g, ' the square root of $1 ');
  result = result.replace(/∛\s*\(([^()]+)\)/g, ' the cube root of $1 ');
  result = result.replace(/√\s*([A-Za-z0-9.]+)/g, ' the square root of $1 ');
  // Simple fractions with digits on both sides (not part of a unit or date).
  result = result.replace(/\b(\d+)\s*\/\s*(\d+)\b(?!\s*\/)/g, (m, a, b) => `${a} over ${b}`);
  // Unicode minus before a number is negative, not a hyphen.
  result = result.replace(/−\s*(\d)/g, 'negative $1');
  // A dash attached to a number (or leading an expression) is a negative sign.
  result = result.replace(/(^|[=(])\s*-\s*(\d+(?:\.\d+)?)\b/g, '$1negative $2');
  result = result.replace(/(^|\s)-(\d+(?:\.\d+)?)\b/g, '$1negative $2');
  // A spaced dash between terms is subtraction: "3x - 4" reads "3x minus 4".
  result = result.replace(/\s-\s+(?=\d)/g, ' minus ');
  return result;
}

function applySymbols (text) {
  let result = text;
  for (const [symbol, replacement] of PRONUNCIATION_RULES.symbols) {
    result = result.split(symbol).join(replacement);
  }
  return result;
}

function applyAbbreviations (text) {
  let result = text;
  for (const [pattern, replacement] of PRONUNCIATION_RULES.abbreviations) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

function normalizeParentheticals (text) {
  return text
    // Square brackets usually hold moderator or editor notes ([prompt on …]),
    // not words for the reader to say.
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\(([^()]*)\)/g, (match, inner, offset, whole) => {
      const trimmed = inner.trim();
      if (!trimmed) return ' ';
      const before = whole[offset - 1] || '';
      const after = whole[offset + match.length] || '';
      // Pronunciation guides such as "(OY-ler)" are for the eye only.
      if (/^[A-Za-z'\".,\-\s]+$/.test(trimmed) && /[A-Z]{2,}[\s-]/.test(trimmed)) return ' ';
      // State labels such as "(s)", "(l)", "(g)" and "(aq)" are silent.
      if (/^(?:s|l|g|aq)$/i.test(trimmed)) return ' ';
      // Optional prefix inside a word: keep the word whole.
      if (/[A-Za-z]/.test(after) && /\s/.test(trimmed)) return trimmed;
      if (/[A-Za-z]/.test(before) && /[A-Za-z]/.test(after)) return trimmed;
      return `, ${trimmed}, `;
    });
}

function replaceRomanNumerals (text) {
  return text.replace(/\b([IVXLCDM]{1,15})\b/g, (match, token, offset, whole) => {
    if (ROMAN_WORD_EXCEPTIONS.has(token)) return match;
    const value = romanToNumber(token);
    if (!value) return match;

    const before = whole.slice(0, offset);
    const after = whole.slice(offset + match.length);
    const prevMatch = before.match(/([A-Za-z]+)\s*$/);
    const prevWord = prevMatch ? prevMatch[1] : '';
    const keyword = Boolean(prevMatch) && ROMAN_KEYWORDS.has(prevWord.toLowerCase());
    const named = /^[A-Z][a-z]+$/.test(prevWord) && !ROMAN_NAME_STOPWORDS.has(prevWord.toLowerCase());
    const single = token.length === 1;

    if (single && !keyword && !named) return match;
    if (token === 'I' && !keyword && /^[a-z]/.test(after.trimStart()) &&
      !/^(?:was|is|reigned|became|ruled|succeeded|died|born|of|the|and|who)\b/i.test(after.trimStart())) return match;

    if (keyword) return numberToWords(value);
    if (named) return `the ${ordinalWord(value)}`;
    return numberToWords(value);
  });
}

function applyNames (text) {
  return text.replace(NAMES_RE, match => PRONUNCIATION_RULES.names[match.toLowerCase()] ?? match);
}

function normalizeDates (text) {
  return text.replace(/\b(BCE|BC|AD|CE)\b/g, match => match.split('').join(' '));
}

function spellToken (token) {
  return token.split('').map(ch => {
    if (/[0-9]/.test(ch)) return ONES[Number(ch)];
    return ch;
  }).join(' ');
}

function applyScienceAcronyms (text) {
  // Mixed-case acronyms (mRNA, pH, RT-PCR) are matched before all-caps
  // normalization can change their shape. Plain lowercase words are left alone.
  return text.replace(/\b[A-Za-z][A-Za-z0-9-]*\b/g, (word) => {
    if (word === word.toLowerCase()) return word;
    if (SAID_AS_WORDS.has(word)) return SAID_AS_WORDS.get(word);
    const lower = word.toLowerCase();
    if (SAID_AS_WORDS_LOWER.has(lower) && word === word.toUpperCase()) return SAID_AS_WORDS_LOWER.get(lower);
    // Exact-case match for spelled acronyms including mixed-case forms.
    const spelled = SPELLED_ACRONYM_LOOKUP.get(lower);
    if (spelled && (word === spelled || word === spelled.toUpperCase())) return spellToken(spelled);
    return word;
  });
}

function normalizeAllCaps (text) {
  return text
    // Dotted initialisms: "S.P.Q.R." -> "S P Q R", "J.R.R." -> "J R R".
    .replace(/\b(?:[A-Z]\.){2,}/g, match => match.replace(/\./g, ' ').trim())
    // Gene and protein names with digits such as CDK2 or BRCA1.
    .replace(/\b[A-Z][A-Z0-9]{1,7}\b/g, word => /\d/.test(word) ? spellToken(word) : word)
    .replace(/\b[A-Z]{2,}\b/g, word => {
      if (SAID_AS_WORDS.has(word)) return SAID_AS_WORDS.get(word);
      if (SPELLED_ACRONYM_SET.has(word)) return spellToken(word);
      // Gene and protein names such as TP53, BRCA1, CD4.
      if (/\d/.test(word) && word.length <= 8) return spellToken(word);
      if (!/[AEIOUY]/.test(word) && word.length <= 5) return spellToken(word);
      return word[0] + word.slice(1).toLowerCase();
    });
}

function tidyPunctuation (text) {
  return text
    // A period kept for "B C." is dropped when a lowercase word continues the sentence.
    .replace(/([A-Z](?: [A-Z])+)\.(?=\s+[a-z])/g, '$1')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;:])\s*(?=[,.;:!?])/g, '')
    .replace(/\.(?=[,;:!?])/g, '')
    .replace(/\s*,\s*,+\s*/g, ', ')
    .replace(/^[\s,;:]+/, '')
    .replace(/[\s,;:]+$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// Everything the speech engine receives goes through here: chemical formulas,
// units, math notation, symbols, eponyms, acronyms, gene names, numbers and
// all-caps handling.
export function prepareSpeechText (raw) {
  let text = cleanSpeechText(raw);
  if (!text) return '';
  text = normalizeDashesAndQuotes(text);
  text = expandFormulas(text);
  text = expandMath(text);
  text = expandUnits(text);
  text = applySymbols(text);
  text = applyAbbreviations(text);
  text = normalizeParentheticals(text);
  text = replaceRomanNumerals(text);
  text = applyScienceAcronyms(text);
  text = normalizeAllCaps(text);
  // Drop accents before eponym lookup so Schrödinger -> Schrodinger matches.
  text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  text = applyNames(text);
  text = normalizeDates(text);
  return tidyPunctuation(text);
}

export function formatAnswerForSpeech (answer) {
  let text = String(answer ?? '');
  // Directives and alternative forms are for the eye; say the first form.
  text = text.replace(/\[[^\]]*\]/g, ' ');
  text = text.replace(/\{([^{}]*)\}/g, (match, inner) => inner.split(/\/+/)[0].trim());
  text = text.replace(/\s+\/\s+/g, ' or ');
  text = text.replace(/^\s*ANSWER:\s*/i, '');
  return prepareSpeechText(text);
}

// The words a reader says for one bonus part. The leadin is only said before
// the first part.
export function buildBonusSpeech (bonus, partIndex = 0) {
  const parts = bonus?.parts;
  if (!Array.isArray(parts) || !parts[partIndex]) return '';
  const part = `Bonus part ${partIndex + 1}. ${prepareSpeechText(parts[partIndex])}`;
  if (partIndex === 0 && bonus.leadin) {
    return `${prepareSpeechText(bonus.leadin)} ${part}`;
  }
  return part;
}

// Splits a tossup into its statement and final question, with a pause between
// them so the reader sounds like a moderator. Returns chunks for the queue.
export function splitTossupSpeech (raw) {
  const text = prepareSpeechText(raw);
  if (!text) return [];
  const sentences = text.split(/(?<=[.!?])\s+/).map(sentence => sentence.trim()).filter(Boolean);
  if (sentences.length > 1) {
    const last = sentences[sentences.length - 1];
    const probe = last.replace(/^["'“”]+|["'“”]+$/g, '');
    if (QUESTION_START.test(probe) || /\?$/.test(probe)) {
      return [
        { text: sentences.slice(0, -1).join(' '), pauseAfterMs: SPEECH_PAUSE_MS },
        { text: last, pauseAfterMs: 0 }
      ];
    }
  }
  return [{ text, pauseAfterMs: 0 }];
}

// Where to start speaking again after a pause. A boundary that lands inside
// a word goes back to the start of that word, and a boundary on a space moves
// on to the next word.
export function resumeSpeechIndex (text, index) {
  const s = String(text ?? '');
  const isWord = ch => Boolean(ch) && /[A-Za-z0-9\u00C0-\u024F']/.test(ch);
  let i = Math.max(0, Math.min(s.length, Math.floor(Number(index) || 0)));
  while (i > 0 && isWord(s[i - 1]) && isWord(s[i] || '')) i--;
  while (i < s.length && /\s/.test(s[i])) i++;
  return i;
}

// Picks the saved voice, or a sensible English default, or the first voice.
export function chooseVoice (voices, voiceURI) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  if (voiceURI) {
    const saved = voices.find(voice => voice.voiceURI === voiceURI || voice.name === voiceURI);
    if (saved) return saved;
  }
  const english = voices.filter(voice => /^en([-_]|$)/i.test(voice.lang || ''));
  const pool = english.length > 0 ? english : voices;
  return pool.find(voice => voice.default) ||
    pool.find(voice => /^en-US([-_]|$)/i.test(voice.lang || '')) ||
    pool[0];
}

export function sortVoicesForMenu (voices) {
  if (!Array.isArray(voices)) return [];
  const isEnglish = voice => /^en([-_]|$)/i.test(voice.lang || '');
  return voices.slice().sort((a, b) => {
    const englishDiff = Number(isEnglish(b)) - Number(isEnglish(a));
    if (englishDiff !== 0) return englishDiff;
    const langDiff = String(a.lang || '').localeCompare(String(b.lang || ''));
    if (langDiff !== 0) return langDiff;
    return String(a.name || '').localeCompare(String(b.name || ''));
  });
}

export function voiceOptionLabel (voice) {
  const name = voice?.name || 'Voice';
  return voice?.lang ? `${name} (${voice.lang})` : name;
}

function getDefaultSynth () {
  if (typeof window === 'undefined') return null;
  if (window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function') {
    return window.speechSynthesis;
  }
  return null;
}

export function speechSupported () {
  return Boolean(getDefaultSynth());
}

// Reads text aloud through speechSynthesis without blocking the caller.
//
// Options:
//   synth      speechSynthesis-like object (tests inject a fake)
//   Utterance  SpeechSynthesisUtterance-like constructor (tests inject a fake)
//   settings   object or function returning the current settings
//   onStateChange called with { speaking, paused } when state changes
//   setTimeout / clearTimeout  injectable for tests
export class SpeechController {
  constructor ({
    synth = null,
    Utterance = null,
    settings = {},
    onStateChange = () => {},
    setTimeout: setTimeoutFn = null,
    clearTimeout: clearTimeoutFn = null
  } = {}) {
    this.synth = synth || getDefaultSynth();
    this.Utterance = Utterance || (typeof window !== 'undefined' ? window.SpeechSynthesisUtterance : null);
    this.getSettings = typeof settings === 'function' ? settings : () => settings;
    this.onStateChange = onStateChange;
    this.setTimeout = setTimeoutFn || ((fn, ms) => setTimeout(fn, ms));
    this.clearTimeout = clearTimeoutFn || (handle => clearTimeout(handle));
    this.queue = [];
    this.current = null;
    this.paused = false;
    this.pauseTimer = null;
    this.watchdogTimer = null;
    this.token = 0;
  }

  get supported () {
    return Boolean(this.synth) && Boolean(this.Utterance) && typeof this.synth.speak === 'function';
  }

  get speaking () {
    return Boolean(this.current);
  }

  get isPaused () {
    return this.paused;
  }

  _notify () {
    this.onStateChange({ speaking: Boolean(this.current), paused: this.paused });
  }

  _voices () {
    try {
      return typeof this.synth?.getVoices === 'function' ? (this.synth.getVoices() || []) : [];
    } catch {
      return [];
    }
  }

  // Replaces anything currently speaking or queued.
  speak (text, options = {}) {
    this.stop();
    return this.enqueue(text, options);
  }

  // Reads a tossup as its statement and question, with a pause between them.
  speakTossup (text, options = {}) {
    this.stop();
    const chunks = splitTossupSpeech(text);
    if (chunks.length === 0) return false;
    let started = false;
    for (const chunk of chunks) {
      if (this.enqueue(chunk.text, { ...options, pauseAfterMs: chunk.pauseAfterMs })) started = true;
    }
    return started;
  }

  // Adds text to the end of the queue and starts speaking if idle.
  enqueue (text, { rate, pitch, pauseAfterMs = 0 } = {}) {
    const spoken = prepareSpeechText(text);
    if (!this.supported || !spoken) return false;
    this.queue.push({ text: spoken, charIndex: 0, rate, pitch, pauseAfterMs });
    if (!this.current && !this.paused && !this.pauseTimer) this._speakNext(this.token);
    return true;
  }

  _clearWatchdog () {
    if (this.watchdogTimer) {
      this.clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  // Some browsers stop firing events while speech is still marked current.
  // This timer moves the queue on if an utterance never reports its end.
  _startWatchdog (token, item) {
    this._clearWatchdog();
    const prefs = this.getSettings() || {};
    const rate = clampSpeechRate(item.rate ?? prefs.voiceRate);
    const limit = Math.max(10000, Math.ceil((item.text.length * 120) / rate) + 5000);
    this.watchdogTimer = this.setTimeout(() => {
      this.watchdogTimer = null;
      if (token !== this.token || this.current !== item) return;
      if (this.synth && typeof this.synth.cancel === 'function') {
        try {
          this.synth.cancel();
        } catch { /* ignore */ }
      }
      this._afterCurrent(token, item);
    }, limit);
  }

  _afterCurrent (token, item) {
    this._clearWatchdog();
    this.current = null;
    if (item.pauseAfterMs > 0 && this.queue.length > 0) {
      this._notify();
      this.pauseTimer = this.setTimeout(() => {
        this.pauseTimer = null;
        if (token === this.token) this._speakNext(token);
      }, item.pauseAfterMs);
      return;
    }
    this._speakNext(token);
  }

  _speakNext (token) {
    if (token !== this.token || !this.supported || this.paused) return;
    const item = this.queue.shift();
    if (!item) {
      this.current = null;
      this._notify();
      return;
    }
    this.current = item;

    const prefs = this.getSettings() || {};
    const utterance = new this.Utterance(item.text);
    utterance.rate = clampSpeechRate(item.rate ?? prefs.voiceRate);
    utterance.pitch = clampSpeechPitch(item.pitch ?? prefs.voicePitch);
    const voice = chooseVoice(this._voices(), prefs.voiceURI);
    if (voice) {
      utterance.voice = voice;
      if (voice.lang) utterance.lang = voice.lang;
    }
    item.utterance = utterance;

    utterance.onboundary = (event) => {
      if (this.current === item) item.charIndex = Math.max(0, event?.charIndex ?? 0);
    };
    utterance.onend = () => {
      if (token !== this.token || this.current !== item) return;
      this._afterCurrent(token, item);
    };
    utterance.onerror = () => {
      if (token !== this.token || this.current !== item) return;
      // stop()/pause() cancel the utterance and bump the token first, so a
      // cancel that arrives late is ignored. Any other error must not leave
      // the queue stuck: clear the item and move on.
      this._afterCurrent(token, item);
    };

    try {
      this.synth.speak(utterance);
    } catch {
      this.current = null;
      this._speakNext(token);
      return;
    }
    if (this.current === item && token === this.token) this._startWatchdog(token, item);
    this._notify();
  }

  stop () {
    this.token++;
    this.queue = [];
    this.current = null;
    this.paused = false;
    this._clearWatchdog();
    if (this.pauseTimer) {
      this.clearTimeout(this.pauseTimer);
      this.pauseTimer = null;
    }
    if (this.synth && typeof this.synth.cancel === 'function') {
      try {
        this.synth.cancel();
      } catch { /* the browser is shutting speech down */ }
    }
    this._notify();
  }

  // Pause remembers where the reader was (from onboundary events) and stops
  // the synthesizer. Resume speaks the rest, which works on browsers whose
  // native pause() gets stuck.
  pause () {
    if (!this.supported || this.paused) return false;
    if (!this.current && !this.pauseTimer) return false;
    const item = this.current;
    this.paused = true;
    this.token++;
    this._clearWatchdog();
    if (this.pauseTimer) {
      this.clearTimeout(this.pauseTimer);
      this.pauseTimer = null;
    }
    if (item) {
      const start = resumeSpeechIndex(item.text, item.charIndex || 0);
      const rest = item.text.slice(start).trim();
      this.queue = rest
        ? [{ ...item, text: rest, charIndex: 0, utterance: undefined }, ...this.queue]
        : this.queue.slice();
    }
    this.current = null;
    if (this.synth && typeof this.synth.cancel === 'function') {
      try {
        this.synth.cancel();
      } catch { /* ignore */ }
    }
    this._notify();
    return true;
  }

  resume () {
    if (!this.supported || !this.paused) return false;
    this.paused = false;
    if (!this.current && !this.pauseTimer && this.queue.length > 0) this._speakNext(this.token);
    this._notify();
    return true;
  }
}

function getDefaultRecognition () {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function recognitionSupported () {
  return Boolean(getDefaultRecognition());
}

// Optional spoken answers. Listens for one answer and reports interim and
// final transcripts separately. Text input keeps working at the same time.
export class SpeechRecognizer {
  constructor ({ Recognition = null, lang = 'en-US', onResult = () => {}, onEnd = () => {}, onError = () => {} } = {}) {
    this.Recognition = Recognition || getDefaultRecognition();
    this.lang = lang;
    this.onResult = onResult;
    this.onEnd = onEnd;
    this.onError = onError;
    this.recognition = null;
    this.active = false;
  }

  get supported () {
    return Boolean(this.Recognition);
  }

  start () {
    if (!this.supported || this.active) return false;
    let recognition;
    try {
      recognition = new this.Recognition();
    } catch {
      return false;
    }
    recognition.lang = this.lang;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      if (this.recognition !== recognition) return;
      let transcript = '';
      let isFinal = false;
      const results = event?.results || [];
      for (let i = 0; i < results.length; i++) {
        transcript += results[i]?.[0]?.transcript || '';
        if (results[i]?.isFinal) isFinal = true;
      }
      const trimmed = transcript.trim();
      if (trimmed) this.onResult(trimmed, isFinal);
    };
    recognition.onerror = (event) => {
      if (this.recognition && this.recognition !== recognition) return;
      this.active = false;
      this.onError(event?.error || 'error');
    };
    recognition.onend = () => {
      // A stopped session can report its end after a new one has started.
      if (this.recognition && this.recognition !== recognition) return;
      this.active = false;
      this.recognition = null;
      this.onEnd();
    };
    this.recognition = recognition;
    this.active = true;
    try {
      recognition.start();
    } catch {
      this.active = false;
      this.recognition = null;
      return false;
    }
    return true;
  }

  stop () {
    const recognition = this.recognition;
    this.active = false;
    this.recognition = null;
    if (!recognition) return;
    try {
      recognition.abort();
    } catch { /* already stopped */ }
  }
}
