const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function updateThreshold() {
  await mongoose.connect(process.env.MONGODB_URI);
  const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));
  const Auto = mongoose.model('AutomationSettings', new mongoose.Schema({}, { strict: false }));
  
  const user = await User.findOne({ email: 'bittu@gmail.com' });
  if (user) {
    const updated = await Auto.findOneAndUpdate(
      { userId: user._id },
      { $set: { minMatchScore: 65 } },
      { new: true }
    );
    console.log('Updated user minMatchScore:', updated?.minMatchScore);
  }
  await mongoose.disconnect();
}

updateThreshold().then(() => process.exit(0)).catch(err => {
  console.error(err);
  process.exit(1);
});
