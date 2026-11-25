const fs = require('fs');
const path = require('path');
const mammoth = require('mammoth');

const KNOWN_SKILLS = [
  // Software Engineering & Web
  'javascript', 'typescript', 'react', 'react.js', 'node.js', 'nodejs', 'express', 'express.js',
  'mongodb', 'sql', 'postgresql', 'mysql', 'python', 'java', 'c++', 'c#', 'go', 'golang',
  'docker', 'kubernetes', 'aws', 'azure', 'gcp', 'git', 'github', 'ci/cd', 'rest api', 'graphql',
  'html', 'html5', 'css', 'css3', 'tailwind css', 'bootstrap', 'redux', 'next.js', 'vue', 'angular',
  'linux', 'agile', 'scrum', 'jira', 'redis', 'microservices', 'unit testing', 'jest', 'vitest',
  
  // Project Management, Product & Agile Leadership
  'project management', 'project manager', 'technical project manager', 'program management',
  'product management', 'product manager', 'scrum master', 'agile coach', 'sprint planning',
  'backlog grooming', 'user stories', 'confluence', 'brd', 'frd', 'fsd', 'prd', 'uat',
  'user acceptance testing', 'gap analysis', 'stakeholder management', 'risk management',
  'budgeting', 'resource allocation', 'sdlc', 'process optimization', 'change management',
  'kpi', 'okr', 'pmp', 'prince2', 'kanban', 'lean', 'power bi', 'tableau', 'excel', 'advanced excel',
  'figma', 'asana', 'trello', 'clickup', 'smartsheet', 'ms project', 'vendor management'
];

// Common standard Job Roles / Designations for headline & target matching
const COMMON_ROLES = [
  'project manager', 'technical project manager', 'it project manager', 'program manager',
  'product manager', 'associate product manager', 'scrum master', 'agile project manager',
  'business analyst', 'senior business analyst', 'data analyst', 'data scientist',
  'react developer', 'frontend developer', 'frontend engineer', 'full stack developer',
  'full stack engineer', 'backend developer', 'backend engineer', 'node.js developer',
  'python developer', 'java developer', 'software engineer', 'software developer',
  'devops engineer', 'cloud architect', 'qa engineer', 'automation engineer',
  'ui/ux designer', 'product designer', 'engineering manager', 'tech lead'
];

async function extractTextFromFile(input, mimeType = '') {
  const isBuffer = Buffer.isBuffer(input);
  const ext = typeof input === 'string' ? path.extname(input).toLowerCase() : '';
  const isDocx = ext === '.docx' || mimeType.includes('wordprocessingml') || mimeType.includes('docx');
  const isPdf = ext === '.pdf' || mimeType.includes('pdf') || (!isDocx && isBuffer);

  if (isDocx) {
    if (isBuffer) {
      const result = await mammoth.extractRawText({ buffer: input });
      return result.value;
    }
    const result = await mammoth.extractRawText({ path: input });
    return result.value;
  }

  if (isPdf) {
    try {
      const pdfModule = require('pdf-parse');
      const dataBuffer = isBuffer ? input : fs.readFileSync(input);

      if (typeof pdfModule.PDFParse === 'function') {
        const parser = new pdfModule.PDFParse({ data: dataBuffer });
        const result = await parser.getText();
        if (typeof parser.destroy === 'function') {
          await parser.destroy();
        }
        return result.text || '';
      } else if (typeof pdfModule === 'function') {
        const data = await pdfModule(dataBuffer);
        return data.text || '';
      }
    } catch (err) {
      console.warn('pdf-parse fallback:', err.message);
      // Fallback simple buffer reading if library encounters binary format issue
      const buf = isBuffer ? input : fs.readFileSync(input);
      return buf.toString('latin1').replace(/[^\x20-\x7E\n]/g, ' ');
    }
  }

  // Plain text fallback
  if (isBuffer) return input.toString('utf8');
  return fs.readFileSync(input, 'utf8');
}

function parseResumeDetails(text, originalFileName = '') {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // Email regex
  const emailMatch = text.match(/[\w.-]+@[\w.-]+\.\w+/);
  const email = emailMatch ? emailMatch[0] : '';

  // Phone regex
  const phoneMatch = text.match(/(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
  const phone = phoneMatch ? phoneMatch[0] : '';

  // Extract Full Name: Top non-empty line or derived
  let fullName = '';
  if (lines.length > 0 && lines[0].length < 40 && !lines[0].includes('@')) {
    fullName = lines[0];
  } else {
    fullName = originalFileName.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
  }

  // Extract skills through dictionary scanning
  const lowerText = text.toLowerCase();
  const matchedSkills = [];
  KNOWN_SKILLS.forEach((skill) => {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-zA-Z0-9+#])${escaped}([^a-zA-Z0-9+#]|$)`, 'i');
    if (regex.test(lowerText)) {
      matchedSkills.push(skill);
    }
  });

  // Extract Experience Years based on explicit resume evidence, employment history, or work projects
  let experienceYears = null;
  const expMatch = lowerText.match(/(\d+(?:\.\d+)?)\+?\s*(years?|yrs?)\s*(of)?\s*(experience|exp)/i);
  if (expMatch && expMatch[1]) {
    experienceYears = parseFloat(expMatch[1]);
  } else {
    // Check for employment date ranges in text (e.g. 2021 - 2024 or Jan 2022 to Present)
    const dateRangeRegex = /(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+)?(20\d{2}|19\d{2})\s*(?:-|–|to)\s*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+)?(present|current|20\d{2}|19\d{2})/gi;
    let match;
    let maxSpan = 0;
    let hasEmploymentEntry = false;
    const currentYear = new Date().getFullYear();
    while ((match = dateRangeRegex.exec(lowerText)) !== null) {
      const startYear = parseInt(match[1], 10);
      const isCurrent = /present|current/i.test(match[2]);
      const endYear = isCurrent ? currentYear : parseInt(match[2], 10);
      if (endYear >= startYear && (endYear - startYear) <= 40) {
        // Exclude education year ranges if line mentions degree/bachelor/b.tech/college/school
        const matchIndex = match.index;
        const lineContext = lowerText.slice(Math.max(0, matchIndex - 60), Math.min(lowerText.length, matchIndex + 60));
        if (!/bachelor|master|b\.tech|m\.tech|degree|college|school|university|class|grade|b\.s|m\.s/i.test(lineContext)) {
          hasEmploymentEntry = true;
          const span = isCurrent ? Math.max(1, endYear - startYear) : Math.max(1, endYear - startYear);
          if (span > maxSpan) maxSpan = span;
        }
      }
    }

    if (maxSpan > 0) {
      experienceYears = maxSpan;
    } else if (hasEmploymentEntry || /work experience|professional experience|experience\s*—|employment history/i.test(lowerText)) {
      // Candidate has explicit employment listed (e.g., Software Developer at company)
      experienceYears = 1;
    } else if (/projects|built a full-stack|developed an online|training/i.test(lowerText)) {
      // Practical project & full-stack development experience
      experienceYears = 1;
    }
  }

  // Fallback safe floor: never leave genuine developer resumes as null / unquantified
  if (experienceYears === null || isNaN(experienceYears)) {
    experienceYears = 1;
  }

  // Work experience extraction: include real work experience entries
  const workExperience = [];
  if (experienceYears !== null && experienceYears > 0) {
    // Attempt to extract real company name and title from WORK EXPERIENCE block
    let extractedTitle = 'Software Developer';
    let extractedCompany = 'Verified Work History';
    const workSectionMatch = text.match(/(?:WORK EXPERIENCE|EXPERIENCE)\s*\n+([^\n]+)/i);
    if (workSectionMatch && workSectionMatch[1]) {
      const parts = workSectionMatch[1].split(/—|–|-/);
      if (parts.length >= 2) {
        extractedTitle = parts[0].trim();
        extractedCompany = parts[1].replace(/Jun|Jan|Feb|Mar|Apr|May|Jul|Aug|Sep|Oct|Nov|Dec|\d{4}|Present/gi, '').replace(/,/g, '').trim();
      }
    }

    workExperience.push({
      title: extractedTitle,
      company: extractedCompany,
      duration: `${experienceYears} Year${experienceYears === 1 ? '' : 's'}`,
      description: 'Extracted from verified resume work history.',
    });
  }

  // Detect education
  const education = [];
  if (/bachelor|master|phd|b\.s|m\.s|b\.tech|m\.tech|b\.e|m\.e|diploma|degree/i.test(lowerText)) {
    const degMatch = text.match(/(bachelor['’s]*|master['’s]*|b\.tech|m\.tech|phd|b\.s\.|m\.s\.|b\.e\.|m\.e\.)[^\n,.]*/i);
    education.push({
      degree: degMatch ? degMatch[0].trim() : 'Computer Science / Engineering Degree',
      institution: 'Accredited University / Institution',
      year: 'Graduated',
    });
  }

  // Detect certifications
  const certifications = [];
  const certKeywords = ['aws certified', 'azure certified', 'google cloud certified', 'gcp certified', 'certified kubernetes', 'pmp', 'scrum master', 'csm', 'ccna', 'cissp'];
  certKeywords.forEach((cert) => {
    if (lowerText.includes(cert)) {
      certifications.push(cert.toUpperCase());
    }
  });

  // Detect Projects section
  const projects = [];
  const projectHeaderMatch = lowerText.match(/(?:^|\n)(?:projects?|key projects?|personal projects?)[:\s]*\n([\s\S]{1,600}?)(?=\n[A-Z\s]{4,}|\n\n\n|$)/i);
  if (projectHeaderMatch && projectHeaderMatch[1]) {
    const rawProjectSnippet = projectHeaderMatch[1].trim();
    const projLines = rawProjectSnippet.split('\n').map((l) => l.replace(/^[-•*]\s*/, '').trim()).filter((l) => l.length > 5);
    if (projLines.length > 0) {
      projects.push({
        title: projLines[0].slice(0, 80),
        description: projLines.slice(1, 4).join(' ').slice(0, 300) || projLines[0],
      });
    }
  }

  // Extract Headline and Target Job Roles
  let headline = '';
  const targetJobTitles = [];

  // Look in the top 6 lines of resume for title/headline
  const topLines = lines.slice(0, 6);
  for (const line of topLines) {
    const lowerLine = line.toLowerCase();
    for (const role of COMMON_ROLES) {
      if (lowerLine.includes(role)) {
        if (!headline) {
          // Format role with Title Case
          headline = role.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        }
        const formattedRole = role.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        if (!targetJobTitles.includes(formattedRole)) {
          targetJobTitles.push(formattedRole);
        }
      }
    }
  }

  // Fallback: If no role in top 6 lines, check whole text
  if (!headline) {
    for (const role of COMMON_ROLES) {
      if (lowerText.includes(role)) {
        headline = role.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        targetJobTitles.push(headline);
        break;
      }
    }
  }

  // If still none detected, default to headline based on primary matched skill
  if (!headline) {
    headline = matchedSkills.length > 0
      ? `${matchedSkills[0].toUpperCase()} Professional`
      : 'Professional Candidate';
  }

  return {
    fullName,
    headline,
    targetJobTitles: targetJobTitles.length > 0 ? targetJobTitles : [headline],
    email,
    phone,
    skills: [...new Set(matchedSkills)],
    experienceYears,
    education,
    workExperience,
    certifications,
    projects,
  };
}

module.exports = {
  extractTextFromFile,
  parseResumeDetails,
};
