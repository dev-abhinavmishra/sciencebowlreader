import { accountInfo, sciencebowlreader } from '../databases.js';

const sets = sciencebowlreader.collection('sets');
const packets = sciencebowlreader.collection('packets');
const tossups = sciencebowlreader.collection('tossups');
const bonuses = sciencebowlreader.collection('bonuses');
const questionReports = sciencebowlreader.collection('questionReports');

const tossupData = accountInfo.collection('tossup-data');
const bonusData = accountInfo.collection('bonus-data');

// The questions are looked up by set and packet on almost every request.
// Building these takes a second or two, once, and doesn't block reads.
tossups.createIndex({ 'set.name': 1, 'packet.number': 1, number: 1 }).catch(() => {});
tossups.createIndex({ 'packet._id': 1, number: 1 }).catch(() => {});
bonuses.createIndex({ 'set.name': 1, 'packet.number': 1, tossupNumber: 1 }).catch(() => {});
bonuses.createIndex({ 'packet._id': 1, number: 1 }).catch(() => {});
packets.createIndex({ 'set.name': 1, number: 1 }).catch(() => {});
sets.createIndex({ name: 1 }).catch(() => {});

export {
  sets,
  packets,
  tossups,
  bonuses,
  tossupData,
  bonusData,
  questionReports
};
