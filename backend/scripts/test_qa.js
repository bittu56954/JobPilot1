const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const mongoose = require('mongoose');
require('dotenv').config();
const User = require('../src/models/User');
const Resume = require('../src/models/Resume');
const questionAnsweringEngine = require('../src/services/ai/questionAnsweringEngine');

async function testQA() {
  await mongoose.connect(process.env.MONGODB_URI);
  const user = await User.findOne({ email: 'bittu@gmail.com' });
  const resume = await Resume.findOne({ userId: user._id, isDefault: true });

  const testPrompts = [
    "Hi BITTU KUMAR, thank you for showing interest. Kindly answer all the recruiter questions to successfully apply for the job.",
    "1. 10th - SSC (Year of Passing, Percentage/CGPA)",
    "Having knowledge about C/C++ , algorithms and data structure?",
    "What is your total experience in React.js?",
    "Notice period?"
  ];

  testPrompts.forEach(p => {
    const ans = questionAnsweringEngine.answerQuestion({ text: p, isMandatory: true }, resume, user);
    console.log('Q:', p.substring(0, 45), '-> Ans:', JSON.stringify(ans.formattedAnswer !== undefined ? ans.formattedAnswer : ans.rawAnswer), '| type:', ans.questionType);
  });
  process.exit(0);
}

testQA();
