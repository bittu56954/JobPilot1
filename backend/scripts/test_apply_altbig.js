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
  const testUrl = 'https://www.naukri.com/job-listings-mern-stack-developer-altbig-gurugram-gurugram-1-to-5-years-171126934026';
  await page.goto(testUrl, { waitUntil: 'networkidle2', timeout: 30000 });
  
  await page.evaluate(() => {
    const btn = document.querySelector('button#apply-button, button.apply-button');
    if (btn) btn.click();
  });
  await new Promise(r => setTimeout(r, 4500));
  
  const allBtns = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('button, a, div[class*="apply"]')).map(el => ({
      tag: el.tagName,
      class: el.className,
      id: el.id,
      text: el.innerText ? el.innerText.trim().replace(/\n/g, ' ') : ''
    })).filter(el => el.text.length > 0 && el.text.length < 50);
  });
  console.log('DOM elements with text:', allBtns.slice(0, 15));
  console.log('Final Page URL:', page.url());
  await browser.close();
  process.exit(0);
})();
