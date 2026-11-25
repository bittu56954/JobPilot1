const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function checkAndCleanNotifs() {
  await mongoose.connect(process.env.MONGODB_URI);
  const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));
  const Notif = mongoose.model('Notification', new mongoose.Schema({}, { strict: false }));
  
  const u = await User.findOne({ email: 'bittu@gmail.com' });
  const notifs = await Notif.find({ userId: u._id }).sort({ createdAt: -1 }).limit(10);
  console.log('Recent 10 notifs:', notifs.map(n => ({ id: n._id, title: n.title, message: n.message?.slice(0, 60), isRead: n.isRead, type: n.type })));

  // Mark all previous 'Action Needed' warnings as read so they stop popping up
  const res = await Notif.updateMany(
    { userId: u._id, type: 'awaiting_approval' },
    { $set: { isRead: true } }
  );
  console.log('Marked old warnings as read:', res);

  await mongoose.disconnect();
}

checkAndCleanNotifs().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
