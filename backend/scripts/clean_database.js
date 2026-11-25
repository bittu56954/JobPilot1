const dns = require('dns');
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {
  console.log('DNS setServers error:', e.message);
}

const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

async function cleanDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is not defined in backend/.env');
    process.exit(1);
  }

  console.log('Connecting to MongoDB...');
  await mongoose.connect(uri);
  console.log('Connected to MongoDB successfully.');

  const db = mongoose.connection.db;
  const collections = await db.collections();

  console.log(`Found ${collections.length} collections.`);
  for (const col of collections) {
    const colName = col.collectionName;
    const count = await col.countDocuments();
    const result = await col.deleteMany({});
    console.log(`Cleared [${colName}]: deleted ${result.deletedCount} (was ${count})`);
  }

  console.log('All collections have been emptied successfully.');
  await mongoose.disconnect();
  console.log('Disconnected cleanly.');
  process.exit(0);
}

cleanDatabase().catch((err) => {
  console.error('Error cleaning database:', err);
  process.exit(1);
});
