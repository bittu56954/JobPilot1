const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

async function check() {
  await mongoose.connect(process.env.MONGODB_URI);
  const Application = mongoose.model('Application', new mongoose.Schema({}, { strict: false }));
  const Resume = mongoose.model('Resume', new mongoose.Schema({}, { strict: false }));
  const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));
  const AutomationSettings = mongoose.model('AutomationSettings', new mongoose.Schema({}, { strict: false }));
  const Job = mongoose.model('Job', new mongoose.Schema({}, { strict: false }));

  const user = await User.findOne({ email: 'chintu@gmail.com' });
  console.log('User id:', user?._id);

  const settings = await AutomationSettings.findOne({ userId: user._id });
  console.log('Settings:', {
    naukriSearchKeywords: settings?.naukriSearchKeywords,
    naukriLocation: settings?.naukriLocation,
    naukriExperienceYears: settings?.naukriExperienceYears,
    minMatchScore: settings?.minMatchScore,
    dailyApplicationLimit: settings?.dailyApplicationLimit
  });

  const resumes = await Resume.find({ userId: user._id });
  console.log('Resumes found:', resumes.length);
  if (resumes.length > 0) {
    console.log('Resume parsedData skills:', resumes[0].parsedData?.skills);
    console.log('Resume exp:', resumes[0].parsedData?.experienceYears);
  }

  const apps = await Application.find({ userId: user._id }).sort({ updatedAt: -1 }).limit(10);
  console.log('Recent applications for user:', apps.length);
  apps.forEach(a => {
    console.log({
      status: a.status,
      matchScore: a.matchScore,
      notes: a.notes?.slice(0, 100),
      appliedUrl: a.appliedUrl,
      updatedAt: a.updatedAt
    });
  });

  const statusCounts = await Application.aggregate([
    { $match: { userId: user._id } },
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]);
  console.log('Status counts:', statusCounts);

  const totalJobs = await Job.countDocuments();
  console.log('Total jobs in DB:', totalJobs);

  process.exit(0);
}
check().catch(e => { console.error(e); process.exit(1); });
