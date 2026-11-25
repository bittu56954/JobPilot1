const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);

const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config({ path: './backend/.env' });

async function checkDb() {
  console.log('Connecting with custom DNS servers...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB successfully!');
  
  const User = mongoose.model('User', new mongoose.Schema({ name: String, email: String, role: String }));
  const users = await User.find({}).lean();
  console.log('Total users:', users.length);
  users.forEach(u => console.log('User:', u._id, u.email, u.name));

  const Application = mongoose.model('Application', new mongoose.Schema({ userId: mongoose.Schema.Types.ObjectId, status: String, matchScore: Number }));
  const totalApps = await Application.countDocuments({});
  console.log('Total applications in DB:', totalApps);

  const byStatus = await Application.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]);
  console.log('Status counts:', byStatus);

  const JobPlatformConnection = mongoose.model('JobPlatformConnection', new mongoose.Schema({ userId: mongoose.Schema.Types.ObjectId, platformKey: String, authorizationStatus: String, naukriAccountIdentifier: String }));
  const connections = await JobPlatformConnection.find({ platformKey: 'naukri' }).lean();
  console.log('Naukri connections:', connections);

  const AutomationSettings = mongoose.model('AutomationSettings', new mongoose.Schema({ userId: mongoose.Schema.Types.ObjectId, isEnabled: Boolean, naukriEnabled: Boolean, automationStatus: String, nextScheduledRun: Date }));
  const autoSettings = await AutomationSettings.find({}).lean();
  console.log('AutomationSettings:', autoSettings);

  const CandidateProfile = mongoose.model('CandidateProfile', new mongoose.Schema({ userId: mongoose.Schema.Types.ObjectId, noticePeriodText: String, totalExperienceYears: Number, currentSalary: Number, expectedSalary: Number, customAnswers: Array }));
  const profiles = await CandidateProfile.find({}).lean();
  console.log('CandidateProfiles:', profiles);

  process.exit(0);
}

checkDb().catch(err => {
  console.error('DB Error:', err);
  process.exit(1);
});
