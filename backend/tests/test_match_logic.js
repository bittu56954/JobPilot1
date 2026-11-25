const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

async function testMatchLogic() {
  await mongoose.connect(process.env.MONGODB_URI);
  const Resume = mongoose.model('Resume', new mongoose.Schema({}, { strict: false }));
  const userResume = await Resume.findOne({ userId: new mongoose.Types.ObjectId('6ade355498b2a11604d29ad4') });

  const NaukriAgent = require('../scripts/naukri_agent');

  const agent = new NaukriAgent({
    userId: '6ade355498b2a11604d29ad4',
    resume: userResume,
    minMatchThreshold: 75
  });

  console.log('Agent isFresher:', agent.isFresher, 'experienceYears:', agent.experienceYears);

  const testJobs = [
    {
      title: 'React Developer (Fresher)',
      company: 'Tech Corp',
      experience: '0-1 Yrs',
      requiredSkills: ['React', 'JavaScript', 'HTML', 'CSS', 'Node.js'],
      description: 'Looking for enthusiastic React developers freshers welcome.'
    },
    {
      title: 'React Developer',
      company: 'ABC Tech',
      experience: '1-3 Yrs',
      requiredSkills: ['React.js', 'JavaScript', 'Redux', 'CSS'],
      description: 'Frontend React developer needed.'
    },
    {
      title: 'Frontend React Developer',
      company: 'XYZ Inc',
      experience: '0-2 Yrs',
      requiredSkills: ['React.js', 'JavaScript', 'CSS', 'HTML'],
      description: 'React developer entry level'
    },
    {
      title: 'React JS Developer',
      company: 'Infosys',
      experience: '2-5 Yrs',
      requiredSkills: ['React.js', 'JavaScript', 'HTML', 'CSS'],
      description: 'Experienced React developer'
    }
  ];

  testJobs.forEach(job => {
    const res = agent.evaluateMatch(job, userResume);
    console.log('--- Job:', job.title, '| Exp:', job.experience);
    console.log('  Score:', res.overallScore, '| Eligible:', res.isEligible);
    console.log('  Explanation:', res.explanation);
  });
  process.exit(0);
}
testMatchLogic().catch(e => { console.error(e); process.exit(1); });
