const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    headless: false,
    userDataDir: 'C:/Users/Admin/OneDrive/Desktop/LEARN TRAINING/MERN PROJECT 1 MONTH/Tranding Project/backend/scratch/naukri_browser_profile_6aeb8df0126e06485db9566a',
    args: ['--window-position=-32000,-32000', '--window-size=1280,850', '--no-sandbox']
  });
  const page = await browser.newPage();
  const testUrl = 'https://www.naukri.com/job-listings-mern-stack-developer-alea-it-solutions-jaipur-1-to-3-years-140525501717';
  await page.goto(testUrl, { waitUntil: 'networkidle2', timeout: 30000 });
  const details = await page.evaluate(() => {
    const sel = 'button#apply-button, button.apply-button, .apply-message-container button, a#apply-button, a.apply-button';
    const els = Array.from(document.querySelectorAll(sel));
    return els.map(e => ({ tag: e.tagName, text: e.innerText, id: e.id, class: e.className }));
  });
  console.log('Details:', details);
  await browser.close();
  process.exit(0);
})();
