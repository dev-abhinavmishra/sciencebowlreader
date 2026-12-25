import { MongoClient } from 'mongodb';

// Production (Vercel and the Docker image set NODE_ENV=production) always uses
// a remote database: MONGO_URI or MONGODB_URI, or a variable that Vercel's
// MongoDB Atlas integration named with a prefix (for example
// ATLAS_MONGODB_URI). Anything else defaults to a MongoDB on this machine —
// LOCAL_MONGO_URI, or mongodb://127.0.0.1:27017 — so local runs never touch
// the live database. `npm run start:remote` (USE_REMOTE_DB=true) opts back into
// the remote database.
const useRemote = process.env.NODE_ENV === 'production' || process.env.USE_REMOTE_DB === 'true';
const remoteUri = process.env.MONGO_URI || process.env.MONGODB_URI ||
  Object.entries(process.env).find(([name, value]) => name.endsWith('_MONGODB_URI') && value)?.[1];
const uri = useRemote ? remoteUri : (process.env.LOCAL_MONGO_URI || 'mongodb://127.0.0.1:27017');
if (!uri) {
  throw new Error('MONGO_URI or MONGODB_URI environment variable is required');
}
const client = new MongoClient(uri);
const isLocalDb = /^mongodb:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/.test(uri);

async function connectToDatabase (log = false) {
  await client.connect();

  if (log) {
    console.log(`connected to mongodb (${isLocalDb ? `LOCAL ${uri}` : 'remote'})`);
  }
}

async function closeDatabase () {
  await client.close();
}

await connectToDatabase(true);

const sciencebowlreader = client.db('sciencebowlreader');
const accountInfo = client.db('account-info');

export {
  connectToDatabase,
  closeDatabase,
  sciencebowlreader,
  accountInfo
};
