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
  const testUrls = [
    'https://www.naukri.com/job-listings-mern-stack-developer-altbig-gurugram-gurugram-1-to-5-years-171126934026',
    'https://www.naukri.com/job-listings-mern-stack-developer-avani-enterprises-gurugram-1-to-3-years-111126503688'
  ];
  for (let u of testUrls) {
    await page.goto(u, { waitUntil: 'networkidle2', timeout: 30000 });
    const btn = await page.evaluate(() => {
      const b = document.querySelector('button#apply-button, button.apply-button, a#apply-button, button#company-site-button, button[class*="company-site"]');
      return b ? { text: b.innerText.trim(), id: b.id, class: b.className } : null;
    });
    console.log(u, 'Button:', btn);
  }
  await browser.close();
  process.exit(0);
})();
