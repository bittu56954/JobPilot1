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
  
  // Scroll into view first, then evaluate click
  const clickResult = await page.evaluate(() => {
    const btn = document.querySelector('button#apply-button, button.apply-button');
    if (!btn) return { found: false };
    btn.scrollIntoView({ behavior: 'instant', block: 'center' });
    btn.click();
    return { found: true, text: btn.innerText.trim() };
  });
  console.log('DOM clickResult:', clickResult);
  await new Promise(r => setTimeout(r, 4000));
  
  const pages = await browser.pages();
  console.log('Open pages count:', pages.length);
  for (let p of pages) {
    console.log('Page Title:', await p.title(), 'URL:', p.url());
  }
  
  const statusAfterClick = await page.evaluate(() => {
    const drawer = document.querySelector('.chatbot_Drawer, .apply-drawer, .drawer-wrapper');
    const appliedBtn = document.querySelector('button#already-applied, .already-applied, button.applied');
    const mainBtn = document.querySelector('button#apply-button, button.apply-button');
    return {
      hasDrawer: Boolean(drawer),
      drawerText: drawer ? drawer.innerText.substring(0, 150) : null,
      hasAppliedBtn: Boolean(appliedBtn),
      appliedBtnText: appliedBtn ? appliedBtn.innerText.trim() : null,
      mainBtnText: mainBtn ? mainBtn.innerText.trim() : null,
    };
  });
  console.log('statusAfterClick:', statusAfterClick);
  await browser.close();
  process.exit(0);
})();
