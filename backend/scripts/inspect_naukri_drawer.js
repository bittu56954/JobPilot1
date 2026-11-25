const puppeteer = require('puppeteer');
const { resolveUsableProfileDir } = require('../src/utils/profileLockManager');

async function testApply() {
  const profileDir = resolveUsableProfileDir('6b05c69c5ccfd23968dfb4d3');
  const browser = await puppeteer.launch({
    headless: false,
    userDataDir: profileDir,
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    args: ['--no-sandbox']
  });
  const page = await browser.newPage();
  
  // Set real browser user-agent
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
  
  await page.goto('https://www.naukri.com/mnjuser/homepage', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 2000));
  console.log('HOMEPAGE_URL:', page.url());

  await page.goto('https://www.naukri.com/job-listings-software-developer-ltm-bengaluru-0-to-2-years-131126027602', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 3000));
  console.log('JOB_URL:', page.url());

  // Click apply button
  const btn = await page.$('button#apply-button, button.apply-button, button[id*="apply"]');
  if (btn) {
    const text = await page.evaluate(el => el.innerText, btn);
    console.log('CLICKING_BUTTON:', text);
    await btn.click();
    await new Promise(r => setTimeout(r, 4000));

    // Get drawer details
    const drawerDetails = await page.evaluate(() => {
      const drawer = document.querySelector('[class*="chatbot_Drawer"]');
      if (!drawer) return { hasDrawer: false };
      
      const botItems = Array.from(drawer.querySelectorAll('.botItem, [class*="botItem"]')).map(el => el.innerText.trim());
      const chips = Array.from(drawer.querySelectorAll('.chip, [class*="chip"], .quick-reply, [class*="optionBtn"], .chipMsg, label, button')).map(el => ({
        tag: el.tagName,
        className: el.className,
        text: el.innerText.trim()
      }));
      const inputs = Array.from(drawer.querySelectorAll('input, textarea, [contenteditable]')).map(el => ({
        tag: el.tagName,
        type: el.type,
        className: el.className
      }));

      return { hasDrawer: true, botItems, chips: chips.slice(0, 15), inputs };
    });
    console.log('DRAWER_DETAILS:', JSON.stringify(drawerDetails, null, 2));
  } else {
    console.log('NO_APPLY_BUTTON_FOUND');
  }

  await browser.close();
}
testApply().catch(e => console.error(e));
