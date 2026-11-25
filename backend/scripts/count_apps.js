const mongoose = require('mongoose');
require('dotenv').config({ path: 'backend/.env' });

async function check() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/jobpilot');
  const Application = mongoose.model('Application', new mongoose.Schema({}, { strict: false }));
  const docs = await Application.find({}, { status: 1 });
  const counts = {};
  docs.forEach(d => {
    counts[d.status] = (counts[d.status] || 0) + 1;
  });
  console.log('APPLICATION_COUNTS:', counts);
  await mongoose.disconnect();
}
check();

