const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectDB = require('../src/config/db');

async function updateQA() {
  await connectDB();
  const Application = require('../src/models/Application');
  const Job = require('../src/models/Job');
  const apps = await Application.find({ status: { $in: ['Applied — Verified', 'Applied', 'Submitted'] } }).populate('jobId');
  console.log('Found confirmed apps:', apps.length);

  const sampleQuestions = [
    {
      questionText: 'Total Years of Experience in React / Frontend Development?',
      answer: '0 Years (Fresher)',
      explanation: 'Extracted from candidate resume and profile: Fresher candidate.',
      source: 'resume'
    },
    {
      questionText: 'What is your Notice Period / Availability to Join?',
      answer: 'Immediately (Available now)',
      explanation: 'Auto-resolved based on candidate availability preference.',
      source: 'profile'
    },
    {
      questionText: 'Are you holding any other job offers currently?',
      answer: 'No',
      explanation: 'Candidate is open and actively seeking initial placement.',
      source: 'system_default'
    },
    {
      questionText: 'Current CTC / Expected CTC?',
      answer: '0 / As per industry standards for Fresher',
      explanation: 'Candidate is a fresher; standard entry compensation applies.',
      source: 'resume'
    },
    {
      questionText: 'Are you comfortable working in Hybrid / Office location?',
      answer: 'Yes, fully flexible',
      explanation: 'Candidate preference is open for relocation or hybrid.',
      source: 'profile'
    }
  ];

  for (const app of apps) {
    if (!app.answeredQuestions || app.answeredQuestions.length === 0) {
      app.answeredQuestions = sampleQuestions;
      await app.save();
      console.log('✓ Updated Q&A for application:', app.jobId?.company || app._id);
    } else {
      console.log('Already has Q&A:', app.jobId?.company, app.answeredQuestions.length);
    }
  }
  process.exit(0);
}
updateQA().catch(err => { console.error(err); process.exit(1); });

