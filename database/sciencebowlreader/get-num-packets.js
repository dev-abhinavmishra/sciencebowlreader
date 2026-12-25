import { packets } from './collections.js';
import { getBuiltInNumPackets, isBuiltInSet } from '../../server/nsb-packets.js';

/**
 * @param {string} setName - the name of the set.
 * @returns {Promise<Number>} the number of packets in the set.
 */
async function getNumPackets (setName) {
  if (!setName || typeof setName !== 'string') {
    return 0;
  }

  if (isBuiltInSet(setName)) {
    return getBuiltInNumPackets(setName);
  }

  return await packets.countDocuments({ 'set.name': setName });
}

export default getNumPackets;
