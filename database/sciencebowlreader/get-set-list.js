import { sets } from './collections.js';
import { getBuiltInSetInfo, getBuiltInSetList } from '../../server/nsb-packets.js';
import { levelValueForSet } from '../../client/utilities/levels.js';

/**
 * @param {string | null} [username] - the verified username of the requester.
 *   Private (user-uploaded) sets are only listed for their owner; pass null
 *   (the default) to list public sets only.
 * @returns {Promise<{
 *   setList: string[],
 *   setMeta: Object<string,{createdAt?:string, private?:boolean, level?:number}>
 * }>}
 *   setList is the array of set names (legacy shape). setMeta is keyed by
 *   set name and carries createdAt for recent sets, private for the requester's
 *   own uploads, and level (5 High School, 1 Middle School, 10 College).
 */
async function getSetList (username = null) {
  const visibility = [{ private: { $ne: true } }];
  if (username) {
    visibility.push({ owner: username });
  }

  const rows = await sets.find(
    { $or: visibility },
    { projection: { _id: 0, year: 1, name: 1, createdAt: 1, private: 1, difficulty: 1, division: 1 }, sort: { year: -1, name: 1 } }
  ).toArray();
  const setList = rows.map(set => set.name);
  const setMeta = {};
  for (const r of rows) {
    const level = levelValueForSet(r.name, r);
    const meta = {};
    if (r.createdAt) meta.createdAt = new Date(r.createdAt).toISOString();
    if (r.private) meta.private = true;
    if (level) meta.level = level;
    if (Object.keys(meta).length) setMeta[r.name] = meta;
  }
  const seen = new Set(setList);
  for (const name of getBuiltInSetList()) {
    if (!seen.has(name)) {
      setList.push(name);
      seen.add(name);
    }
    const level = levelValueForSet(name, getBuiltInSetInfo(name));
    if (level) {
      setMeta[name] = { ...(setMeta[name] || {}), level };
    }
  }
  return { setList, setMeta };
}

export default getSetList;
