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
  const testUrl = 'https://www.naukri.com/job-listings-mern-stack-developer-pwc-india-gurugram-bengaluru-1-to-4-years-211126938210';
  await page.goto(testUrl, { waitUntil: 'networkidle2', timeout: 30000 });
  const applyBtn = await page.$('button#apply-button, button.apply-button');
  if (applyBtn) {
    await applyBtn.click();
    await new Promise(r => setTimeout(r, 4000));
    const drawerHtml = await page.evaluate(() => {
      const drawer = document.querySelector('[class*="chatbot_Drawer"]');
      return drawer ? {
        text: drawer.innerText.substring(0, 300),
        hasInput: Boolean(drawer.querySelector('input, textarea, .textArea, [contenteditable="true"]')),
        inputHtml: drawer.querySelector('.textArea, [contenteditable="true"], input, textarea')?.outerHTML || null,
        buttons: Array.from(drawer.querySelectorAll('button, .sendMsg, [class*="send"]')).map(b => ({ text: b.innerText, class: b.className }))
      } : null;
    });
    console.log('PwC Drawer HTML & inputs:', drawerHtml);
  } else {
    console.log('No apply button on PwC');
  }
  await browser.close();
  process.exit(0);
})();
