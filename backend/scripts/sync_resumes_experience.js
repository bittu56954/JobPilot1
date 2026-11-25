const dns = require('dns');
try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch(e){}

const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const Resume = require('../src/models/Resume');
const CandidateProfile = require('../src/models/CandidateProfile');
const { parseResumeDetails } = require('../src/services/resumes/resumeParser');

async function syncResume() {
  await mongoose.connect(process.env.MONGODB_URI);
  const resumes = await Resume.find({});
  console.log(`Found ${resumes.length} resumes to sync.`);

  for (const r of resumes) {
    if (r.rawText) {
      const parsed = parseResumeDetails(r.rawText);
      r.parsedData = parsed;
      await r.save();
      console.log(`Updated resume ${r._id}: experienceYears = ${parsed.experienceYears}, workExperience:`, parsed.workExperience);

      if (r.userId) {
        await CandidateProfile.findOneAndUpdate(
          { userId: r.userId },
          {
            $set: {
              experienceYears: parsed.experienceYears || 1,
              skills: parsed.skills || [],
              targetRoles: parsed.targetJobTitles || ['Software Developer'],
            }
          },
          { upsert: true }
        );
        console.log(`Updated CandidateProfile for userId: ${r.userId}`);
      }
    }
  }

  await mongoose.disconnect();
  console.log('All resumes and profiles synced successfully.');
}

syncResume().catch(console.error);
