const path = require('path');
const NaukriAgent = require('./scripts/naukri_agent');

async function testMatching() {
  const sampleResume = {
    parsedData: {
      targetJobTitles: ['Software Developer'],
      headline: 'Full Stack MERN Developer',
      skills: ['javascript', 'react', 'node.js', 'express', 'mongodb', 'html', 'css', 'git'],
      experienceYears: 1,
    }
  };

  const agent = new NaukriAgent({ resume: sampleResume, minMatchThreshold: 65 });

  const testJobs = [
    {
      title: 'MERN Stack Developer',
      company: 'TechCorp',
      requiredSkills: ['react', 'node.js', 'mongodb'],
      description: 'Looking for MERN stack developer with React and Node.js experience.',
      expectedEligible: true,
    },
    {
      title: 'Python Django Developer',
      company: 'DataCorp',
      requiredSkills: ['python', 'django', 'postgresql'],
      description: 'Looking for Python backend developer with Django.',
      expectedEligible: false,
    },
    {
      title: 'Flutter Mobile App Developer',
      company: 'MobileApp Inc',
      requiredSkills: ['flutter', 'dart', 'mobile'],
      description: 'Looking for Flutter developer.',
      expectedEligible: false,
    },
    {
      title: 'Project Manager',
      company: 'Consulting Global',
      requiredSkills: ['project management', 'agile', 'scrum', 'jira'],
      description: 'Looking for Senior Project Manager.',
      expectedEligible: false,
    },
    {
      title: 'HR Recruiter',
      company: 'Staffing Solutions',
      requiredSkills: ['talent acquisition', 'screening', 'onboarding'],
      description: 'Looking for HR Executive.',
      expectedEligible: false,
    },
    {
      title: 'Frontend React Developer',
      company: 'Innovate Soft',
      requiredSkills: ['react', 'javascript', 'css'],
      description: 'React developer for building modern UI dashboards.',
      expectedEligible: true,
    },
    {
      title: 'Software Developer (C# / .NET)',
      company: 'Legacy Corp',
      requiredSkills: ['c#', 'asp.net', 'sql server'],
      description: 'Build enterprise services using C# .NET.',
      expectedEligible: false,
    }
  ];

  console.log('=== TESTING STRICT RESUME & TECH MATCHING ===');
  let allPassed = true;
  for (const job of testJobs) {
    const res = agent.evaluateMatch(job, sampleResume);
    const passed = Boolean(res.isEligible) === job.expectedEligible;
    console.log(`- Job: "${job.title}" | Score: ${res.overallScore}% | Eligible: ${res.isEligible} | Expected: ${job.expectedEligible} -> ${passed ? '✓ PASS' : '✗ FAIL'}`);
    if (!passed) allPassed = false;
    console.log(`  Explanation: ${res.explanation}`);
  }

  if (allPassed) {
    console.log('\n✓ ALL STRICT MATCHING TESTS PASSED 100%!');
    process.exit(0);
  } else {
    console.error('\n✗ SOME TESTS FAILED');
    process.exit(1);
  }
}

testMatching().catch((e) => {
  console.error(e);
  process.exit(1);
});
