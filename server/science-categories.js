import { CATEGORY_INFO, SCIENCE_BOWL_CATEGORIES, MIXED_CATEGORY, categoryForLabel, normalizeCategory, detectQuestionType, parseMultipleChoice, QUESTION_TYPES } from '../lib/science-bowl.js';

// Keyword classifier for Science Bowl packets that do not name a subject area
// on each question. Each subject area has a set of strong keywords; the area
// with the most hits wins, and ties or no hits fall back to the mixed set.
const KEYWORDS = {
  'Life Science': [
    'cell', 'cells', 'cellular', 'dna', 'rna', 'gene', 'genes', 'genetic', 'genetics', 'genome',
    'chromosome', 'chromosomes', 'protein', 'proteins', 'enzyme', 'enzymes', 'amino acid', 'amino acids',
    'mitosis', 'meiosis', 'mitochondria', 'mitochondrion', 'ribosome', 'nucleus', 'organelle', 'organelles',
    'photosynthesis', 'respiration', 'atp', 'metabolism', 'bacteria', 'bacterium', 'virus', 'viruses',
    'fungi', 'fungus', 'plant', 'plants', 'animal', 'animals', 'species', 'organism', 'organisms',
    'tissue', 'tissues', 'organ', 'organs', 'blood', 'heart', 'brain', 'neuron', 'neurons', 'muscle',
    'bone', 'bones', 'skeleton', 'digestive', 'circulatory', 'nervous', 'immune', 'hormone', 'hormones',
    'insulin', 'evolution', 'natural selection', 'darwin', 'ecosystem', 'ecology', 'food web', 'habitat',
    'population', 'biome', 'biodiversity', 'taxonomy', 'genus', 'phylum', 'mammal', 'mammals', 'bird',
    'birds', 'fish', 'insect', 'insects', 'amphibian', 'reptile', 'reptiles', 'invertebrate', 'vertebrate',
    'photosynthetic', 'chloroplast', 'chlorophyll', 'fermentation', 'glycolysis', 'krebs', 'calvin cycle',
    'antibody', 'antibodies', 'antigen', 'pathogen', 'vaccine', 'antibiotic', 'bacteria', 'protist',
    'fungus', 'mold', 'yeast', 'moss', 'fern', 'seed', 'flower', 'pollination', 'germination',
    'botany', 'zoology', 'anatomy', 'physiology', 'biochemistry', 'molecular biology', 'microbiology',
    'mitochondrial', 'ribosomes', 'eukaryote', 'prokaryote', 'prokaryotic', 'eukaryotic', 'diffusion',
    'osmosis', 'homeostasis', 'dna replication', 'transcription', 'translation', 'mutation', 'mutations',
    'allele', 'alleles', 'phenotype', 'genotype', 'dominant', 'recessive', 'punnett', 'pedigree',
    'biodiversity', 'symbiosis', 'parasite', 'predator', 'prey', 'producer', 'consumer', 'decomposer'
  ],
  'Physical Science': [
    'atom', 'atoms', 'atomic', 'molecule', 'molecules', 'molecular', 'element', 'elements', 'compound',
    'compounds', 'ion', 'ions', 'ionic', 'covalent', 'bond', 'bonds', 'bonding', 'electron', 'electrons',
    'proton', 'protons', 'neutron', 'neutrons', 'isotope', 'isotopes', 'periodic table', 'periodic',
    'reaction', 'reactions', 'reactant', 'reactants', 'product', 'products', 'acid', 'acids', 'base',
    'bases', 'ph', 'molar', 'molarity', 'mole', 'moles', 'avogadro', 'stoichiometry', 'solute', 'solvent',
    'solution', 'solutions', 'concentration', 'titration', 'oxidation', 'reduction', 'redox', 'catalyst',
    'equilibrium', 'enthalpy', 'entropy', 'thermochemistry', 'organic', 'hydrocarbon', 'alkane', 'alkene',
    'alkyne', 'alcohol', 'carboxylic', 'ester', 'polymer', 'isomer', 'functional group', 'benzene',
    'force', 'forces', 'motion', 'velocity', 'acceleration', 'momentum', 'inertia', 'newton', 'newtons',
    'gravity', 'gravitational', 'friction', 'mass', 'weight', 'energy', 'kinetic', 'potential', 'work',
    'power', 'joule', 'watt', 'torque', 'angular', 'circular motion', 'projectile', 'trajectory',
    'wave', 'waves', 'wavelength', 'frequency', 'amplitude', 'sound', 'light', 'refraction', 'reflection',
    'lens', 'mirror', 'optics', 'electromagnetic', 'spectrum', 'photon', 'photons', 'quantum', 'electronvolt',
    'electric', 'electricity', 'charge', 'current', 'voltage', 'resistance', 'ohm', 'circuit', 'circuits',
    'capacitor', 'inductor', 'magnetic', 'magnetic field', 'electromagnet', 'faraday', 'maxwell',
    'pressure', 'density', 'buoyancy', 'fluid', 'viscosity', 'pascal', 'bernoulli', 'temperature', 'heat',
    'thermal', 'conduction', 'convection', 'radiation', 'specific heat', 'phase change', 'gas', 'gas laws',
    'ideal gas', 'pressure', 'plasma', 'solid', 'liquid', 'melting', 'boiling', 'sublimation',
    'nuclear', 'radioactive', 'radioactivity', 'fission', 'fusion', 'half-life', 'alpha', 'beta', 'gamma',
    'relativity', 'einstein', 'photoelectric', 'interference', 'diffraction', 'doppler', 'polarization',
    'chemistry', 'physics', 'chemical', 'physical', 'compound', 'mixture', 'distillation', 'filtration',
    'chromatography', 'solubility', 'precipitate', 'electrolysis', 'galvanic', 'battery', 'electrode',
    'anode', 'cathode', 'valence', 'orbital', 'orbitals', 'quantum number', 'pauli', 'hund', 'aufbau',
    'le chatelier', 'gibbs', 'free energy', 'hess', 'calorimetry', 'colligative', 'buffers', 'buffer',
    'ph scale', 'strong acid', 'weak acid', 'amphoteric', 'alloy', 'metallic bond', 'intermolecular',
    'hydrogen bond', 'dipole', 'polarity', 'resonance', 'lewis structure', 'vsepr', 'hybridization'
  ],
  'Earth and Space Science': [
    'earth', 'planet', 'planets', 'solar system', 'sun', 'moon', 'star', 'stars', 'galaxy', 'galaxies',
    'universe', 'cosmos', 'cosmology', 'asteroid', 'asteroids', 'comet', 'comets', 'meteor', 'meteorite',
    'orbit', 'orbits', 'revolution', 'rotation', 'eclipse', 'solar eclipse', 'lunar eclipse', 'tide', 'tides',
    'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'venus', 'satellite',
    'nebula', 'supernova', 'black hole', 'neutron star', 'white dwarf', 'red giant', 'main sequence',
    'big bang', 'light year', 'parsec', 'astronomical unit', 'constellation', 'zodiac', 'hubble',
    'kepler', 'copernicus', 'galileo', 'telescope', 'spectroscopy', 'redshift', 'blueshift', 'parallax',
    'rock', 'rocks', 'mineral', 'minerals', 'igneous', 'sedimentary', 'metamorphic', 'magma', 'lava',
    'volcano', 'volcanoes', 'volcanic', 'earthquake', 'earthquakes', 'seismic', 'seismograph', 'fault',
    'plate tectonics', 'tectonic', 'plate', 'plates', 'continental drift', 'pangaea', 'subduction',
    'erosion', 'weathering', 'deposition', 'sediment', 'soil', 'soil profile', 'strata', 'fossil', 'fossils',
    'geology', 'geologic', 'crust', 'mantle', 'outer core', 'inner core', 'lithosphere', 'asthenosphere',
    'mountain', 'mountains', 'valley', 'canyon', 'delta', 'river', 'rivers', 'lake', 'ocean', 'oceans',
    'sea', 'seas', 'water cycle', 'evaporation', 'condensation', 'precipitation', 'transpiration',
    'weather', 'climate', 'atmosphere', 'troposphere', 'stratosphere', 'mesosphere', 'thermosphere',
    'ozone', 'greenhouse', 'front', 'cold front', 'warm front', 'hurricane', 'tornado', 'typhoon',
    'cyclone', 'storm', 'thunderstorm', 'lightning', 'wind', 'barometric', 'humidity', 'dew point',
    'el nino', 'la nina', 'jet stream', 'coriolis', 'seasons', 'solstice', 'equinox', 'latitude',
    'longitude', 'map', 'topographic', 'contour', 'earthquake', 'tsunami', 'geyser', 'hot spring',
    'glacier', 'glaciers', 'ice age', 'permafrost', 'desert', 'rainforest', 'tundra', 'savanna',
    'oceanography', 'salinity', 'current', 'gulf stream', 'thermohaline', 'upwelling', 'abyssal',
    'trench', 'mid-ocean ridge', 'seafloor', 'astronomy', 'astrophysics', 'meteorology', 'geoscience'
  ],
  Energy: [
    'energy', 'energies', 'renewable', 'nonrenewable', 'non-renewable', 'fossil fuel', 'fossil fuels',
    'coal', 'petroleum', 'oil', 'natural gas', 'gasoline', 'diesel', 'refinery', 'combustion',
    'greenhouse gas', 'carbon dioxide', 'carbon footprint', 'efficiency', 'conservation', 'insulation',
    'solar', 'solar cell', 'photovoltaic', 'solar panel', 'solar thermal', 'wind turbine', 'wind power',
    'hydroelectric', 'hydro power', 'dam', 'tidal', 'wave power', 'geothermal', 'biomass', 'biofuel',
    'ethanol', 'biodiesel', 'nuclear power', 'nuclear reactor', 'nuclear energy', 'uranium', 'fuel cell',
    'hydrogen', 'battery', 'batteries', 'lithium', 'rechargeable', 'generator', 'turbine', 'steam',
    'electricity', 'grid', 'transmission', 'transformer', 'power plant', 'powerplant', 'kilowatt',
    'megawatt', 'gigawatt', 'therm', 'btu', 'calorie', 'kilocalorie', 'energy transfer', 'energy conversion',
    'photosynthesis', 'metabolism', 'calorimeter', 'heat engine', 'carnot', 'entropy', 'joule', 'watt-hour',
    'kwh', 'light bulb', 'led', 'incandescent', 'fluorescent', 'appliance', 'smart grid', 'energy storage',
    'flywheel', 'capacitor', 'supercapacitor', 'oil spill', 'drilling', 'fracking', 'mining', 'tar sands',
    'cogeneration', 'district heating', 'energy policy', 'department of energy', 'doe', 'eia', 'efficiency'
  ],
  Mathematics: [
    'integer', 'integers', 'rational', 'irrational', 'real number', 'complex number', 'imaginary',
    'prime', 'primes', 'composite', 'factor', 'factors', 'multiple', 'multiples', 'divisor', 'divisors',
    'remainder', 'modulo', 'modular', 'gcd', 'lcm', 'fraction', 'fractions', 'decimal', 'percent',
    'ratio', 'proportion', 'average', 'mean', 'median', 'mode', 'standard deviation', 'variance',
    'probability', 'permutation', 'combination', 'factorial', 'binomial', 'series', 'sequence', 'arithmetic',
    'geometric sequence', 'fibonacci', 'algebra', 'equation', 'equations', 'expression', 'variable', 'solve',
    'quadratic', 'polynomial', 'degree', 'root', 'roots', 'function', 'functions', 'domain', 'range',
    'slope', 'intercept', 'linear', 'exponential', 'logarithm', 'log', 'logarithmic', 'matrix', 'matrices',
    'determinant', 'vector', 'vectors', 'geometry', 'triangle', 'triangles', 'circle', 'circles', 'square',
    'rectangle', 'polygon', 'polygons', 'angle', 'angles', 'perimeter', 'area', 'volume', 'surface area',
    'radius', 'diameter', 'circumference', 'hypotenuse', 'pythagorean', 'congruent', 'similar', 'tangent',
    'sine', 'cosine', 'secant', 'cosecant', 'cotangent', 'trigonometry', 'radian', 'radians', 'degree',
    'coordinate', 'coordinates', 'midpoint', 'distance formula', 'parabola', 'ellipse', 'hyperbola', 'conic',
    'calculus', 'derivative', 'derivatives', 'integral', 'integrals', 'limit', 'limits', 'continuous',
    'differentiate', 'integrate', 'taylor', 'maclaurin', 'arithmetic', 'addition', 'subtraction',
    'multiplication', 'division', 'sum', 'product', 'computation', 'compute', 'calculate', 'evaluate',
    'simplify', 'nearest tenth', 'nearest hundredth', 'nearest integer', 'significant figures', 'set',
    'sets', 'subset', 'union', 'intersection', 'venn', 'graph', 'graphs', 'vertex', 'vertices', 'edge',
    'edges', 'topology', 'knot', 'group', 'ring', 'field', 'number theory', 'diophantine', 'pigeonhole',
    'induction', 'proof', 'theorem', 'conjecture', 'euler', 'gauss', 'fibonacci', 'pascal', 'fermat'
  ]
};

function tokenize (text) {
  return String(text ?? '').toLowerCase().replace(/<\/?[A-Za-z][^>]*>/g, ' ').replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Classify a Science Bowl question into one of the six categories from its text.
 * @param {string} text
 * @param {string} [hint] optional raw category label (wins when recognised)
 * @returns {string}
 */
export function classifyScienceQuestion (text, hint) {
  const hinted = categoryForLabel(hint);
  if (hinted) return hinted;
  const normalized = tokenize(text);
  if (!normalized) return MIXED_CATEGORY;

  let best = MIXED_CATEGORY;
  let bestScore = 0;
  for (const category of SCIENCE_BOWL_CATEGORIES) {
    if (category === MIXED_CATEGORY) continue;
    let score = 0;
    for (const keyword of KEYWORDS[category] || []) {
      const k = keyword.toLowerCase();
      if (k.includes(' ')) {
        if (normalized.includes(` ${k} `)) score += 3;
      } else if (new RegExp(`(?:^|\\s)${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:s|es|ical|ic)?(?:\\s|$)`).test(normalized)) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = category;
    }
  }
  return best;
}

/** Finer subject label for display, e.g. Chemistry / Physics under Physical Science. */
export function scienceSubcategory (text, category, hint) {
  const hinted = categoryForLabel(hint);
  const normalized = tokenize(text);
  if (category === 'Physical Science') {
    const chemHits = ['chemistry', 'chemical', 'reaction', 'acid', 'base', 'molecule', 'atom', 'mole', 'molar', 'bond', 'compound', 'element', 'periodic', 'organic', 'ph']
      .filter(k => normalized.includes(` ${k}`)).length;
    const physHits = ['force', 'velocity', 'acceleration', 'motion', 'newton', 'wave', 'light', 'lens', 'electric', 'magnetic', 'circuit', 'energy', 'momentum', 'gravity', 'optics', 'quantum']
      .filter(k => normalized.includes(` ${k}`)).length;
    if (/chem/i.test(String(hint || '')) || chemHits > physHits) return 'Chemistry';
    if (/physic/i.test(String(hint || '')) || physHits > chemHits) return 'Physics';
    return '';
  }
  if (category === 'Life Science') return /bio|life/i.test(String(hint || '')) ? 'Biology' : '';
  if (category === 'Earth and Space Science') {
    if (/earth|geolog|meteor|ocean/i.test(String(hint || ''))) return 'Earth Science';
    if (/astron|space|astro/i.test(String(hint || ''))) return 'Astronomy';
  }
  if (category === 'Mathematics') return /comput/i.test(String(hint || '')) ? 'Computation' : '';
  return '';
}

export { CATEGORY_INFO, SCIENCE_BOWL_CATEGORIES, MIXED_CATEGORY, categoryForLabel, normalizeCategory, detectQuestionType, parseMultipleChoice, QUESTION_TYPES };
