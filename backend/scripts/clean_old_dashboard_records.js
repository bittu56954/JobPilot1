const dns = require('dns');
try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch(e){}
const { MongoClient } = require('mongodb');

const uri = 'mongodb+srv://krbittu803111_db_user:hPiq84q2RFZd64T4@cluster0.blz2v4l.mongodb.net/jobpilot_ai?retryWrites=true&w=majority';

async function main() {
  const client = new MongoClient(uri, { family: 4 });
  await client.connect();
  const db = client.db('jobpilot_ai');
  const query = {};
  query['status'] = {};
  query['status']['$ne'] = 'Applied — Verified';
  const res = await db.collection('applications').deleteMany(query);
  console.log('REMOVED_NON_APPLIED_RECORDS:', res.deletedCount);
  const remaining = await db.collection('applications').find().toArray();
  console.log('ONLY_GENUINELY_APPLIED_COUNT:', remaining.length);
  await client.close();
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
