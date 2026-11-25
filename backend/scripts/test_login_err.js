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
  await page.goto('https://www.naukri.com/nlogin/login', { waitUntil: 'networkidle2', timeout: 30000 });
  await page.type('input#usernameField', creds.username, { delay: 30 });
  await page.type('input#passwordField', creds.password, { delay: 30 });
  await page.click('button.blue-btn');
  console.log('Clicked login button. Waiting 5s...');
  await new Promise(r => setTimeout(r, 5000));
  
  const errText = await page.evaluate(() => {
    const err = document.querySelector('.server-err, .err, [class*="err"], .error-message, .msg');
    return err ? err.innerText : 'NO_EXPLICIT_ERROR_DIV';
  });
  console.log('Error banner text on login form:', errText);
  
  const cookies = await page.cookies();
  console.log('Cookies present:', cookies.map(c => c.name));
  console.log('Final URL:', page.url());
  
  await browser.close();
  process.exit(0);
})();
