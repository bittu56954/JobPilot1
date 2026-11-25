const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config();

async function runAudit() {
  await mongoose.connect(process.env.MONGODB_URI.trim());

  const Job = require('../src/models/Job');
  const Application = require('../src/models/Application');
  const Resume = require('../src/models/Resume');
  const JobPlatformConnection = require('../src/models/JobPlatformConnection');
  const JobMatch = require('../src/models/JobMatch');
  const User = require('../src/models/User');

  console.log('--- 1. JOB SOURCES BREAKDOWN ---');
  const sources = await Job.distinct('source');
  for (const s of sources) {
    const count = await Job.countDocuments({ source: s });
    const sample = await Job.findOne({ source: s }).select('title company sourceUrl');
    console.log(`Source: "${s}" | Count: ${count} | Sample: "${sample.title}" at ${sample.company} | URL: ${sample.sourceUrl}`);
  }

  console.log('\n--- 2. APPLICATION RECORDS & STATUSES ---');
  const apps = await Application.find().populate('jobId', 'title company source');
  console.log(`Total Application records in DB: ${apps.length}`);
  apps.forEach((a, i) => {
    console.log(`[${i+1}] Job: ${a.jobId?.title || 'Unknown'} (${a.jobId?.company || 'Unknown'}) | Status: ${a.status} | Method: ${a.submissionMethod} | RefId: ${a.externalReferenceId || 'None'} | Notes: ${a.notes}`);
  });

  console.log('\n--- 3. RESUME RECORDS ---');
  const resumes = await Resume.find().select('fileName originalName parsedData createdAt');
  console.log(`Total Resume records in DB: ${resumes.length}`);
  resumes.slice(0, 3).forEach((r, i) => {
    console.log(`[${i+1}] Name: ${r.originalName || r.fileName} | Skills Extracted: ${(r.parsedData?.skills || []).slice(0, 5).join(', ')} | Years: ${r.parsedData?.experienceYears}`);
  });

  console.log('\n--- 4. PLATFORM CONNECTIONS (LinkedIn & Naukri) ---');
  const connections = await JobPlatformConnection.find();
  console.log(`Total JobPlatformConnection records in DB: ${connections.length}`);
  connections.forEach((c) => {
    console.log(`Platform: ${c.platformKey} | ProfileUrl: ${c.profileUrl} | isProfileUrlSaved: ${c.isProfileUrlSaved} | isApiAuthorized: ${c.isApiAuthorized} | status: ${c.authorizationStatus}`);
  });

  console.log('\n--- 5. MATCHING RECORDS (80% THRESHOLD CHECK) ---');
  const matches = await JobMatch.find();
  const eligible = matches.filter(m => m.overallScore >= 80);
  const belowThreshold = matches.filter(m => m.overallScore < 80);
  console.log(`Total JobMatches calculated: ${matches.length}`);
  console.log(`Matches >= 80%: ${eligible.length} | Matches < 80%: ${belowThreshold.length}`);
  if (matches.length > 0) {
    console.log(`Sample Match Score: ${matches[0].overallScore}% | isEligible: ${matches[0].isEligible} | Matched Skills: ${(matches[0].matchedSkills || []).join(', ')}`);
  }

  process.exit(0);
}

runAudit().catch(err => {
  console.error('Audit Script Error:', err);
  process.exit(1);
});
