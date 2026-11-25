const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const mongoose = require('mongoose');
require('dotenv').config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const User = mongoose.model('User', new mongoose.Schema({ email: String, name: String }));
  const Application = mongoose.model('Application', new mongoose.Schema({ userId: mongoose.Schema.Types.ObjectId, status: String, appliedAt: Date, createdAt: Date }, { strict: false }));
  const user = await User.findOne({ email: 'chintu@gmail.com' });
  console.log('User:', user?.email, user?._id);

  const apps = await Application.find({ userId: user._id }).lean();
  const counts = {};
  for (const a of apps) {
    counts[a.status] = (counts[a.status] || 0) + 1;
  }
  console.log('Status breakdown:', counts);

  const appliedApps = apps.filter(a => a.status && a.status.includes('Applied'));
  console.log('Total Applied Apps count:', appliedApps.length);
  if (appliedApps.length > 0) {
    console.log('Sample applied app:', appliedApps[0]);
  }

  const jobs = await mongoose.model('Job', new mongoose.Schema({}, { strict: false })).find({ userId: user._id }).limit(5);
  console.log('Jobs with userId count:', jobs.length);

  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
