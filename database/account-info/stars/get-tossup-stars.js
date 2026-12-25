import { tossupStars } from '../collections.js';

import { tossups } from '../../sciencebowlreader/collections.js';
import { getBuiltInTossupById } from '../../../server/nsb-packets.js';

/**
 *
 * @param {ObjectId} userId
 * @returns {Promise<types.Tossup[]>}
 */
async function getTossupStars (userId) {
  const aggregation = [
    { $match: { user_id: userId } },
    { $addFields: { insertTime: { $toDate: '$_id' } } },
    { $sort: { insertTime: -1 } }
  ];

  const tossupIds = await tossupStars.aggregate(aggregation).toArray();
  const found = await tossups.find(
    { _id: { $in: tossupIds.map(tossup => tossup.tossup_id) } },
    {
      sort: {
        'set.name': -1,
        'packet.number': 1,
        number: 1
      }
    }
  ).toArray();
  const foundIds = new Set(found.map(tossup => String(tossup._id)));
  for (const star of tossupIds) {
    const id = String(star.tossup_id);
    if (foundIds.has(id)) continue;
    const builtIn = getBuiltInTossupById(id);
    if (builtIn) found.push(builtIn);
  }
  return found.sort((a, b) => {
    if (a.set.name !== b.set.name) return a.set.name < b.set.name ? 1 : -1;
    if (a.packet.number !== b.packet.number) return a.packet.number - b.packet.number;
    return a.number - b.number;
  });
}

export default getTossupStars;
