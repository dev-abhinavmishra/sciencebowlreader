import { packets } from './collections.js';
import { getBuiltInSetList, getBuiltInPackets } from '../../server/nsb-packets.js';
import { canonicalRound, roundLabel } from '../../client/utilities/rounds.js';

function roundSortKey (label) {
  const extras = /\s+Extras$/i.test(label) ? 1 : 0;
  const base = label.replace(/\s+Extras$/i, '');
  const numbered = /^(Round|Packet)\s+(\d+)$/.exec(base);
  if (numbered) {
    return [numbered[1] === 'Round' ? 0 : 1, Number(numbered[2]), extras];
  }
  const order = { Quarterfinals: 2, Semifinals: 3, Finals: 4, Tiebreakers: 5 };
  return [order[base] ?? 6, 0, extras];
}

function compareRoundLabels (a, b) {
  const ka = roundSortKey(a);
  const kb = roundSortKey(b);
  for (let i = 0; i < ka.length; i++) {
    if (ka[i] !== kb[i]) return ka[i] - kb[i];
  }
  return a.localeCompare(b);
}

/**
 * Round labels present in the data, sorted in play order (numbered rounds,
 * numbered packets, then named elimination rounds).
 * @returns {Promise<string[]>}
 */
async function getAvailableRounds () {
  const labels = new Set();

  for (const setName of getBuiltInSetList()) {
    for (const packet of getBuiltInPackets(setName)) {
      labels.add(roundLabel(packet));
    }
  }

  try {
    const names = await packets.distinct('name');
    for (const name of names) {
      if (typeof name !== 'string' || !name.trim()) continue;
      const label = roundLabel({ name });
      const canonical = canonicalRound(label) ?? label;
      if (canonical) labels.add(canonical);
    }
  } catch (err) {
    console.error('Could not read packets for available rounds:', err.message);
  }

  return [...labels].filter(Boolean).sort(compareRoundLabels);
}

export default getAvailableRounds;
