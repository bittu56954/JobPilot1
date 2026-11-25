const dns = require('dns');
try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch(e){}

const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { calculateJobMatch } = require('../src/services/ai/matchingEngine');
const User = require('../src/models/User');
const Resume = require('../src/models/Resume');

async function testResumeAndMatching() {
  console.log('Connecting to DB for validation...');
  await mongoose.connect(process.env.MONGODB_URI);

  let user = await User.findOne().sort({ createdAt: -1 });
  let resume = await Resume.findOne({ userId: user._id });

  const testJob = {
    _id: new mongoose.Types.ObjectId(),
    title: 'Software Developer - React / Node.js',
    company: 'TechCorp Solutions',
    description: 'Looking for a Software Developer with experience in React, Node.js, Express, MongoDB and Javascript.',
    requiredSkills: ['React', 'Node.js', 'Javascript', 'MongoDB'],
    experienceMin: 1,
    experienceMax: 3,
    location: 'Remote'
  };

  const matchResult = calculateJobMatch(resume, testJob);
  console.log('\n--- Matching Engine Test Result ---');
  console.log('Job Title:', testJob.title);
  console.log('Overall Match Score:', matchResult.overallScore, '%');
  console.log('Is Eligible (>= 65%):', matchResult.isEligible ? 'YES (Will Apply)' : 'NO (Skip)');
  console.log('Matched Skills:', matchResult.matchedSkills);
  console.log('Explanation:', matchResult.explanation);

  await mongoose.disconnect();
  console.log('\nResume & Matching Engine validation complete!');
}

testResumeAndMatching().catch(console.error);
