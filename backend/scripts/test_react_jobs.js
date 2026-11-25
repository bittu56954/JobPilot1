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
  const testUrl = 'https://www.naukri.com/React-Developer-jobs?k=React%20Developer&experience=0';
  await page.goto(testUrl, { waitUntil: 'networkidle2', timeout: 35000 });
  
  const cards = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('article.jobTuple, .srp-jobtuple-wrapper, .cust-job-tuple')).slice(0, 8).map(c => {
      const title = c.querySelector('a.title, .title a')?.innerText.trim();
      const comp = c.querySelector('a.comp-name, .subTitle a')?.innerText.trim();
      const url = c.querySelector('a.title, .title a')?.href;
      return { title, comp, url };
    });
  });
  
  console.log('React Developer Search Page Discovered ' + cards.length + ' cards:');
  for (let card of cards.slice(0, 5)) {
    const jobPage = await browser.newPage();
    try {
      await jobPage.goto(card.url, { waitUntil: 'networkidle2', timeout: 25000 });
      const btnInfo = await jobPage.evaluate(() => {
        const applyBtn = document.querySelector('button#apply-button, button.apply-button, a#apply-button, button#company-site-button, button[class*="company-site"]');
        return applyBtn ? { text: applyBtn.innerText.trim(), id: applyBtn.id, class: applyBtn.className } : { text: 'NO_BUTTON_FOUND' };
      });
      console.log(card.comp, '|', card.title, '| Button:', btnInfo);
    } catch (e) {
      console.log('Err loading card:', card.title, e.message);
    } finally {
      await jobPage.close();
    }
  }
  await browser.close();
  process.exit(0);
})();
