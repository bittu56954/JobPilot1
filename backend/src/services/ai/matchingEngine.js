/**
 * JobPilot AI Explainable Matching Engine
 * Weights:
 * - Skills match: 40%
 * - Experience relevance: 25%
 * - Responsibilities & Description relevance: 15%
 * - Education & Certifications: 10%
 * - Location & Work preferences: 10%
 */

function calculateJobMatch(resume, job, userPreference = null) {
  const resumeSkills = (resume?.parsedData?.skills || []).map((s) => s.toLowerCase());
  const jobRequiredSkills = (job.requiredSkills || []).map((s) => s.toLowerCase());
  const jobPreferredSkills = (job.preferredSkills || []).map((s) => s.toLowerCase());

  // 1. Skills Matching (40%)
  const matchedSkills = [];
  const missingSkills = [];

  const rawResumeText = (resume?.rawText || '').toLowerCase();

  // Concept synonyms and semantic equivalences across multiple career domains
  // Supports: Tech (MERN, Python, Java, DevOps, Data), Management (Project/Product), HR, Sales & Marketing
  const skillSynonyms = {
    // Software Development & Web
    'frontend': ['front end', 'front-end', 'ui', 'react', 'html', 'css', 'javascript', 'vue', 'angular'],
    'front end': ['frontend', 'front-end', 'ui', 'react', 'html', 'css', 'javascript', 'vue', 'angular'],
    'backend': ['back end', 'back-end', 'node', 'express', 'rest api', 'api', 'server', 'database', 'spring', 'django', 'fastapi'],
    'back end': ['backend', 'back-end', 'node', 'express', 'rest api', 'api', 'server', 'database', 'spring', 'django', 'fastapi'],
    'version control': ['git', 'github', 'gitlab', 'bitbucket'],
    'debugging': ['debug', 'bug', 'troubleshooting', 'testing', 'postman', 'unit test'],
    'web services': ['rest api', 'restful', 'apis', 'rest', 'endpoints', 'soap', 'microservices'],
    'development': ['developer', 'software', 'mern', 'full stack', 'coding', 'programming'],
    'web development': ['mern', 'react', 'node', 'html', 'css', 'javascript', 'web technologies'],
    'web technologies': ['mern', 'react', 'node', 'html', 'css', 'javascript'],
    'nosql': ['mongodb', 'cassandra', 'dynamodb'],
    'crud': ['mongodb', 'rest api', 'database', 'sql'],
    'api': ['rest', 'restful', 'endpoints', 'postman', 'graphql'],
    'fullstack development': ['mern', 'full stack', 'fullstack', 'react', 'node'],
    'full stack': ['mern', 'fullstack', 'fullstack development', 'react', 'node'],
    'mern': ['mern stack', 'react', 'node', 'express', 'mongodb'],
    'mern stack': ['mern', 'react', 'node', 'express', 'mongodb'],

    // Python & Data Science
    'python': ['python3', 'django', 'fastapi', 'flask', 'pandas', 'numpy'],
    'data analysis': ['sql', 'excel', 'power bi', 'tableau', 'python', 'pandas'],

    // Java
    'java': ['core java', 'spring', 'springboot', 'spring boot', 'hibernate', 'oop'],

    // Project & Product Management
    'project management': ['pmp', 'scrum', 'agile', 'sprint', 'jira', 'confluence', 'stakeholder management'],
    'agile': ['scrum', 'kanban', 'sprint', 'jira', 'agile methodology'],
    'scrum': ['agile', 'sprint', 'scrum master', 'standup', 'retrospective'],

    // Human Resources (HR)
    'recruitment': ['talent acquisition', 'sourcing', 'hiring', 'interviewing', 'onboarding', 'screening'],
    'human resources': ['hr', 'recruitment', 'payroll', 'employee relations', 'hris', 'hrms'],
    'hr': ['human resources', 'talent acquisition', 'sourcing', 'hiring', 'payroll'],

    // Sales & Business Development
    'sales': ['business development', 'b2b', 'b2c', 'lead generation', 'cold calling', 'closing', 'client acquisition', 'crm'],
    'business development': ['sales', 'client relations', 'lead generation', 'b2b', 'revenue growth'],
    'lead generation': ['sales', 'cold outreach', 'prospecting', 'business development'],
  };

  const isSkillMatched = (targetSkill) => {
    const s = targetSkill.toLowerCase().trim();
    if (resumeSkills.some((rs) => rs.includes(s) || s.includes(rs))) return true;

    // Direct check against candidate full resume text
    const normalizedS = s.replace(/[-_]/g, ' ');
    if (rawResumeText.includes(s) || rawResumeText.includes(normalizedS)) return true;

    // Check semantic synonyms
    for (const [key, synList] of Object.entries(skillSynonyms)) {
      if (s === key || s.includes(key)) {
        if (synList.some((syn) => resumeSkills.some((rs) => rs.includes(syn)) || rawResumeText.includes(syn))) {
          return true;
        }
      }
    }
    return false;
  };

  const allTargetSkills = [...new Set([...jobRequiredSkills, ...jobPreferredSkills])];
  allTargetSkills.forEach((skill) => {
    if (isSkillMatched(skill)) {
      matchedSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  });

  let skillsRatio = 0.5; // Baseline if no skills listed in job
  if (allTargetSkills.length > 0) {
    skillsRatio = matchedSkills.length / allTargetSkills.length;
  }
  // Fine-grained continuous skill score calculation (preserving single decimal precision before rounding)
  const skillsScore = Math.round(skillsRatio * 40 * 10) / 10;

  // 2. Experience Relevance (25%)
  // Use verified candidate experience without assuming an unverified 1-year default
  const hasExp = resume?.parsedData?.experienceYears !== undefined && resume?.parsedData?.experienceYears !== null;
  const userExpYears = hasExp ? resume.parsedData.experienceYears : 0;
  let requiredYears = 2; // default
  if (job.experienceLevel === 'entry') requiredYears = 1;
  if (job.experienceLevel === 'mid') requiredYears = 3;
  if (job.experienceLevel === 'senior') requiredYears = 5;
  if (job.experienceLevel === 'lead') requiredYears = 7;

  let experienceScore = 0;
  if (job.experienceLevel === 'entry') {
    // For entry level jobs, lack of formal years is expected; score positively if candidate has skills
    experienceScore = userExpYears >= requiredYears ? 25 : 15;
  } else if (hasExp && userExpYears > 0) {
    if (userExpYears >= requiredYears) {
      experienceScore = 25;
    } else {
      experienceScore = Math.round(Math.max(5, (userExpYears / requiredYears) * 25));
    }
  } else {
    // Missing or zero experience for mid/senior/lead roles
    experienceScore = 5;
  }

  // 3. Responsibilities Relevance (15%)
  // Deterministic keyword overlap between resume profile and job description
  const jobText = (job.description || '').toLowerCase();
  let keywordHits = 0;
  resumeSkills.forEach((skill) => {
    if (jobText.includes(skill)) keywordHits++;
  });
  const respRatio = resumeSkills.length > 0 ? Math.min(1, keywordHits / Math.max(3, resumeSkills.length)) : 0.5;
  const responsibilitiesScore = Math.round(respRatio * 15);

  // 4. Education & Certifications (10%)
  const hasEducation = (resume?.parsedData?.education || []).length > 0;
  const educationScore = hasEducation ? 10 : 5;

  // 5. Location & Workplace Preferences (10%)
  let preferencesScore = 10;
  const eligibilityReasons = [];

  if (userPreference) {
    // Workplace type check (remote, hybrid, on-site)
    if (
      userPreference.workplaceType &&
      userPreference.workplaceType !== 'any' &&
      userPreference.workplaceType !== job.workplaceType
    ) {
      preferencesScore -= 5;
      eligibilityReasons.push(`Preferred workplace type is ${userPreference.workplaceType}, but job is ${job.workplaceType}.`);
    }

    // Excluded companies hard eligibility check
    if (userPreference.excludedCompanies && userPreference.excludedCompanies.length > 0) {
      const isExcluded = userPreference.excludedCompanies.some((c) =>
        c.toLowerCase().trim() === job.company.toLowerCase().trim()
      );
      if (isExcluded) {
        eligibilityReasons.push(`Company "${job.company}" is listed in your excluded companies.`);
      }
    }
  }

  preferencesScore = Math.max(0, preferencesScore);

  const overallScore = Math.min(
    100,
    Math.max(0, Math.round(skillsScore + experienceScore + responsibilitiesScore + educationScore + preferencesScore))
  );

  const { DEFAULT_MATCH_THRESHOLD } = require('../../config/constants');
  const minThreshold = userPreference?.minMatchPercentage !== undefined ? userPreference.minMatchPercentage : DEFAULT_MATCH_THRESHOLD;
  const isEligible = overallScore >= minThreshold && eligibilityReasons.length === 0;

  let explanation = `Match score is ${overallScore}%. Candidate possesses ${matchedSkills.length} out of ${allTargetSkills.length} required/preferred technologies. `;
  if (missingSkills.length > 0) {
    explanation += `Growth areas include: ${missingSkills.slice(0, 3).join(', ')}.`;
  } else {
    explanation += `Full skill alignment with target vacancy.`;
  }

  return {
    overallScore,
    breakdown: {
      skillsScore,
      experienceScore,
      responsibilitiesScore,
      educationScore,
      preferencesScore,
    },
    matchedSkills,
    missingSkills,
    isEligible,
    eligibilityReasons,
    explanation,
    scoringVersion: 'v1.0-weighted-deterministic',
  };
}

module.exports = {
  calculateJobMatch,
};
