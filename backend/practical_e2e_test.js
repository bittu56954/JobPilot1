const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const FormData = require('form-data');

const API_BASE = 'http://localhost:5000/api';

async function runFullPracticalTesting() {
  console.log('====================================================');
  console.log('  STARTING PRACTICAL END-TO-END SYSTEM TEST SUITE  ');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(name, condition, extra = '') {
    if (condition) {
      console.log(`[PASS] ${name} ${extra ? '(' + extra + ')' : ''}`);
      passed++;
    } else {
      console.error(`[FAIL] ${name} ${extra ? '(' + extra + ')' : ''}`);
      failed++;
    }
  }

  // 1. System Health
  try {
    const health = await axios.get(`${API_BASE}/health`);
    assert('Health Check API', health.status === 200 && health.data?.status === 'healthy', `Status: ${health.data?.status}`);
  } catch (e) {
    assert('Health Check API', false, e.message);
  }

  // 2. Authentication: Register New User
  const timestamp = Date.now();
  const testEmail = `practical_test_${timestamp}@jobpilot.local`;
  const testPassword = 'Password123!';
  let authToken = '';
  let userId = '';

  try {
    const regRes = await axios.post(`${API_BASE}/auth/register`, {
      name: 'Practical QA Tester',
      email: testEmail,
      password: testPassword,
    });
    assert('User Registration', regRes.status === 201 && regRes.data?.token, `Email: ${testEmail}`);
    authToken = regRes.data?.token;
    userId = regRes.data?.user?._id;
  } catch (e) {
    assert('User Registration', false, e.response?.data?.message || e.message);
  }

  // 3. Authentication: Login
  try {
    const loginRes = await axios.post(`${API_BASE}/auth/login`, {
      email: testEmail,
      password: testPassword,
    });
    assert('User Login', loginRes.status === 200 && loginRes.data?.token);
    authToken = loginRes.data?.token;
  } catch (e) {
    assert('User Login', false, e.response?.data?.message || e.message);
  }

  const authHeaders = { headers: { Authorization: `Bearer ${authToken}` } };

  // 4. Auth Profile Verification (/api/auth/me)
  try {
    const meRes = await axios.get(`${API_BASE}/auth/me`, authHeaders);
    assert('Get Authenticated User (/auth/me)', meRes.status === 200 && meRes.data?.user?.email === testEmail);
  } catch (e) {
    assert('Get Authenticated User', false, e.message);
  }

  // 5. Dashboard Summary for Fresh User (Must be 0)
  try {
    const sumRes = await axios.get(`${API_BASE}/dashboard/summary`, authHeaders);
    assert(
      'Fresh User Dashboard Isolation (0 submitted)',
      sumRes.status === 200 && sumRes.data?.summary?.applicationsSubmitted === 0,
      `Applications: ${sumRes.data?.summary?.applicationsSubmitted}`
    );
  } catch (e) {
    assert('Fresh User Dashboard Isolation', false, e.message);
  }

  // 6. Resume Upload (Valid Resume)
  let uploadedResumeId = '';
  try {
    const resumePath = path.resolve(__dirname, 'uploads/resume-1793008436671-848732073.pdf');
    const form = new FormData();
    form.append('resume', fs.createReadStream(resumePath), { filename: 'Bittu_Kumar_QA_Resume.pdf', contentType: 'application/pdf' });

    const upRes = await axios.post(`${API_BASE}/resumes/upload`, form, {
      headers: { ...form.getHeaders(), Authorization: `Bearer ${authToken}` }
    });
    assert(
      'Resume Upload & AI Parsing',
      upRes.status === 201 && upRes.data?.success && upRes.data?.resume?.parsedData?.skills?.length > 0,
      `Extracted Skills: ${upRes.data?.resume?.parsedData?.skills?.length}, Headline: ${upRes.data?.resume?.parsedData?.headline}`
    );
    uploadedResumeId = upRes.data?.resume?._id;
  } catch (e) {
    assert('Resume Upload & AI Parsing', false, e.response?.data?.message || e.message);
  }

  // 7. Get Resumes List
  try {
    const listRes = await axios.get(`${API_BASE}/resumes`, authHeaders);
    assert('Get Resumes List', listRes.status === 200 && listRes.data?.resumes?.length === 1);
  } catch (e) {
    assert('Get Resumes List', false, e.message);
  }

  // 8. 0-Byte Resume Rejection
  try {
    const emptyForm = new FormData();
    emptyForm.append('resume', Buffer.from(''), { filename: 'empty_file.pdf', contentType: 'application/pdf' });
    await axios.post(`${API_BASE}/resumes/upload`, emptyForm, {
      headers: { ...emptyForm.getHeaders(), Authorization: `Bearer ${authToken}` }
    });
    assert('0-Byte Corrupted File Rejection Guard', false, 'Should have rejected empty file');
  } catch (e) {
    assert('0-Byte Corrupted File Rejection Guard', e.response?.status === 400, `Expected 400: ${e.response?.data?.message}`);
  }

  // 9. Candidate Profile Retrieval & Auto-sync
  try {
    const profRes = await axios.get(`${API_BASE}/naukri/candidate-profile`, authHeaders);
    assert(
      'Candidate Profile Auto-Sync from Resume',
      profRes.status === 200 && profRes.data?.profile?.primarySkills?.length > 0,
      `Primary Skills count: ${profRes.data?.profile?.primarySkills?.length}`
    );
  } catch (e) {
    assert('Candidate Profile Auto-Sync', false, e.message);
  }

  // 10. Naukri Status Check (Fresh user has no stored creds)
  try {
    const statusRes = await axios.get(`${API_BASE}/naukri/status`, authHeaders);
    assert(
      'Naukri Agent Status for Fresh User',
      statusRes.status === 200 && statusRes.data?.status?.hasStoredCredentials === false
    );
  } catch (e) {
    assert('Naukri Agent Status', false, e.message);
  }

  // 11. Applications Listing & Filters
  try {
    const appRes = await axios.get(`${API_BASE}/applications`, authHeaders);
    assert('Applications List API', appRes.status === 200 && Array.isArray(appRes.data?.applications));
    const appliedTab = await axios.get(`${API_BASE}/applications?status=applied`, authHeaders);
    assert('Applications Tab Filter (?status=applied)', appliedTab.status === 200 && Array.isArray(appliedTab.data?.applications));
  } catch (e) {
    assert('Applications Listing & Filters', false, e.message);
  }

  // 12. Public Job Listings API
  try {
    const jobsRes = await axios.get(`${API_BASE}/jobs`, authHeaders);
    const count = jobsRes.data?.total || jobsRes.data?.count || jobsRes.data?.items?.length || 0;
    assert('Job Discovery Listings (/jobs)', jobsRes.status === 200 && count > 0, `Total Jobs in DB: ${count}`);
  } catch (e) {
    assert('Job Discovery Listings', false, e.message);
  }

  // 13. Dynamic Question Answering Engine (CTC, Notice, Relocation)
  try {
    const qa = require('./src/services/ai/questionAnsweringEngine');
    const fresherCur = qa.answerQuestion({ text: 'What is your current CTC?' }, { parsedData: { experienceYears: 0 } }, {});
    const fresherExp = qa.answerQuestion({ text: 'Expected CTC in LPA?' }, { parsedData: { experienceYears: 0 } }, {});
    const expCur = qa.answerQuestion({ text: 'Current CTC?' }, { parsedData: { experienceYears: 4.5 } }, {});
    const expExp = qa.answerQuestion({ text: 'Expected CTC?' }, { parsedData: { experienceYears: 4.5 } }, {});
    const notice = qa.answerQuestion({ text: 'What is your notice period?' }, { parsedData: { experienceYears: 4.5 } }, {});

    assert('QA: Fresher Current CTC = 0', fresherCur.answer === 0);
    assert('QA: Fresher Expected CTC = 4 LPA', fresherExp.answer === 4);
    assert('QA: 4.5yr Exp Current CTC = 12 LPA', expCur.answer === 12);
    assert('QA: 4.5yr Exp Expected CTC = 16 LPA', expExp.answer === 16);
    assert('QA: Notice Period = 15 Days', notice.answer === '15 Days');
  } catch (e) {
    assert('Question Answering Engine', false, e.message);
  }

  // 14. Domain Filtering Verification (Technical Resume vs Non-Technical Jobs)
  try {
    const NaukriAgent = require('./scripts/naukri_agent');
    const agent = new NaukriAgent({});
    const techResume = {
      parsedData: {
        headline: 'Software Developer',
        targetJobTitles: ['Software Developer', 'React Developer'],
        skills: ['react', 'node.js', 'mongodb', 'javascript']
      }
    };
    const salesJob = {
      title: 'Sales & Marketing Executive',
      description: 'Lead generation and cold calling',
      requiredSkills: ['Sales', 'Marketing', 'Telecalling'],
      experience: '0-2 years'
    };
    const evalSales = agent.evaluateMatch(salesJob, techResume);
    assert('Domain Shield: Reject Non-Technical Job for Technical Resume', evalSales.overallScore < 50 && evalSales.isEligible === false, `Score: ${evalSales.overallScore}%`);

    const devJob = {
      title: 'React.js Developer - Fresher / Experienced',
      description: 'Hands on React.js, JavaScript, frontend components',
      requiredSkills: ['React', 'Javascript'],
      experience: '0-1 years'
    };
    const evalDev = agent.evaluateMatch(devJob, techResume);
    assert('Match Engine: Qualify Technical Role', evalDev.overallScore >= 75 && evalDev.isEligible === true, `Score: ${evalDev.overallScore}%`);
  } catch (e) {
    assert('Domain Filtering Verification', false, e.message);
  }

  console.log('\n====================================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================');

  process.exit(failed > 0 ? 1 : 0);
}

runFullPracticalTesting().catch(err => {
  console.error('Test script crashed:', err);
  process.exit(1);
});
