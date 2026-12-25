import { bonusStars } from '../collections.js';

import { bonuses } from '../../sciencebowlreader/collections.js';
import { getBuiltInBonusById } from '../../../server/nsb-packets.js';

/**
 *
 * @param {ObjectId} userId
 * @returns {Promise<types.Bonus[]>}
 */
async function getBonusStars (userId) {
  const aggregation = [
    { $match: { user_id: userId } },
    { $addFields: { insertTime: { $toDate: '$_id' } } },
    { $sort: { insertTime: -1 } }
  ];

  const bonusIds = await bonusStars.aggregate(aggregation).toArray();
  const found = await bonuses.find(
    { _id: { $in: bonusIds.map(bonus => bonus.bonus_id) } },
    {
      sort: {
        'set.name': -1,
        'packet.number': 1,
        number: 1
      }
    }
  ).toArray();
  const foundIds = new Set(found.map(bonus => String(bonus._id)));
  for (const star of bonusIds) {
    const id = String(star.bonus_id);
    if (foundIds.has(id)) continue;
    const builtIn = getBuiltInBonusById(id);
    if (builtIn) found.push(builtIn);
  }
  return found.sort((a, b) => {
    if (a.set.name !== b.set.name) return a.set.name < b.set.name ? 1 : -1;
    if (a.packet.number !== b.packet.number) return a.packet.number - b.packet.number;
    return a.number - b.number;
  });
}

export default getBonusStars;
