const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const puppeteer = require('puppeteer');
const mongoose = require('mongoose');
require('dotenv').config();
const naukriService = require('../src/services/providers/naukriService');

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const creds = await naukriService.getDecryptedCredentials('6aeb8df0126e06485db9566a');
  
  const browser = await puppeteer.launch({
    headless: false,
    userDataDir: 'C:/Users/Admin/OneDrive/Desktop/LEARN TRAINING/MERN PROJECT 1 MONTH/Tranding Project/backend/scratch/naukri_browser_profile_6aeb8df0126e06485db9566a',
    args: ['--window-position=-32000,-32000', '--window-size=1280,850', '--no-sandbox']
  });
  const page = await browser.newPage();
  console.log('Navigating to login page...');
  await page.goto('https://www.naukri.com/nlogin/login', { waitUntil: 'networkidle2', timeout: 30000 });
  
  const fields = await page.evaluate(() => {
    const userInput = document.querySelector('input#usernameField, input[type="email"], input[type="text"]');
    const passInput = document.querySelector('input#passwordField, input[type="password"]');
    const submitBtn = document.querySelector('button[type="submit"], button.loginButton, .login-btn');
    return {
      hasUser: Boolean(userInput),
      hasPass: Boolean(passInput),
      hasSubmit: Boolean(submitBtn),
      url: window.location.href
    };
  });
  console.log('Fields on login page:', fields);
  
  if (fields.hasUser && fields.hasPass) {
    const userSel = 'input#usernameField, input[type="email"], input[type="text"]';
    const passSel = 'input#passwordField, input[type="password"]';
    const btnSel = 'button[type="submit"], button.loginButton, .login-btn';
    
    await page.type(userSel, creds.username, { delay: 30 });
    await page.type(passSel, creds.password, { delay: 30 });
    await page.click(btnSel);
    console.log('Clicked login button. Waiting 8s...');
    await new Promise(r => setTimeout(r, 8000));
    console.log('Current URL after submit:', page.url());
    const cookies = await page.cookies();
    const authCookies = cookies.filter(c => ['nlogin_token', 'nauk_auth', 'AUTH_USER', 'nauk_user'].includes(c.name));
    console.log('Auth cookies after submit:', authCookies.map(c => c.name));
    const bodySnippet = (await page.evaluate(() => document.body.innerText || '')).substring(0, 300);
    console.log('Page snippet after submit:', bodySnippet);
  }
  await browser.close();
  process.exit(0);
})();
