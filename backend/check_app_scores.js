const mongoose = require('mongoose');
require('dotenv').config();

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const Application = mongoose.model('Application', new mongoose.Schema({}, { strict: false }));
    const Job = mongoose.model('Job', new mongoose.Schema({}, { strict: false }));
    const Resume = mongoose.model('Resume', new mongoose.Schema({}, { strict: false }));
    const { calculateJobMatch } = require('./src/services/ai/matchingEngine');

    const apps = await Application.find({ status: { $regex: /applied/i } }).sort({ updatedAt: -1 }).limit(10);
    console.log('Found', apps.length, 'applied apps in DB');
    for (const a of apps) {
      const job = a.jobId ? await Job.findById(a.jobId) : null;
      const resume = a.resumeId ? await Resume.findById(a.resumeId) : null;
      if (job && resume) {
        const match = calculateJobMatch(resume, job);
        console.log(`Job: "${job.title}" at "${job.company}"`);
        console.log(`  Stored in DB: ${a.matchScore}%`);
        console.log(`  Engine Calculated: ${match.overallScore}% (Skills: ${match.breakdown?.skillsScore}/40, Exp: ${match.breakdown?.experienceScore}/25, Resp: ${match.breakdown?.responsibilitiesScore}/15, Edu: ${match.breakdown?.educationScore}/10, Pref: ${match.breakdown?.preferencesScore}/10)`);
        console.log(`  Matched Skills (${match.matchedSkills.length}): ${match.matchedSkills.join(', ')}`);
        console.log(`  Job Required Skills: ${(job.requiredSkills || []).join(', ')}`);
        console.log('----------------------------------------------------');
      } else {
        console.log(`App ${a._id}: Stored ${a.matchScore}% (No Job or Resume doc attached)`);
      }
    }
  } catch (err) {
    console.error(err);
  } finally {
    await mongoose.disconnect();
  }
})();
