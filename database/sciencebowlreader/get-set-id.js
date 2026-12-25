import { sets } from './collections.js';
import { getBuiltInSetId } from '../../server/nsb-packets.js';

import { ObjectId } from 'mongodb';

/**
 * @param {string} name - the name of the set
 * @returns {Promise<ObjectId | null>}
 */
async function getSetId (name) {
  if (typeof name !== 'string') return null;
  const builtInId = getBuiltInSetId(name);
  if (builtInId) return new ObjectId(builtInId);
  const set = await sets.findOne({ name });
  return set ? set._id : null;
}

export default getSetId;
