const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const mongoose = require('mongoose');
require('dotenv').config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const App = mongoose.model('App', new mongoose.Schema({ userId: mongoose.Schema.Types.ObjectId, status: String }, { strict: false }), 'applications');
  const User = mongoose.model('User', new mongoose.Schema({ email: String, name: String }, { strict: false }), 'users');

  const users = await User.find({ email: /bittu|chintu/i });
  console.log('Matching users found:');
  for (const u of users) {
    const total = await App.countDocuments({ userId: u._id });
    const applied = await App.countDocuments({ userId: u._id, status: { $in: ['Applied — Verified', 'Applied'] } });
    console.log(`- Email: ${u.email} | ID: ${u._id} | Name: ${u.name} | Total Apps: ${total} | Applied Apps: ${applied}`);
  }

  process.exit(0);
}

run().catch(e => { console.error(e); process.exit(1); });
