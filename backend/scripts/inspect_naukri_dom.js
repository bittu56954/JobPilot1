const puppeteer = require('puppeteer');

(async () => {
  try {
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox']
    });
    const page = await browser.newPage();
    console.log('Navigating to naukri homepage...');
    await page.goto('https://www.naukri.com', { waitUntil: 'domcontentloaded', timeout: 30000 });
    console.log('Homepage URL:', page.url());
    console.log('Homepage Title:', await page.title());
    
    // Check selectors on homepage
    const profileSelector = [
      'a[href*="/mnjuser/profile"]',
      'a[href*="/profile"]',
      'a[title="View Profile"]',
      '.user-name',
      '.profile-name',
      '.nI-gNb-drawer__bars',
      '.view-profile-wrapper',
      '.nI-gNb-header__profile-btn',
      '.nI-gNb-drawer',
      '.user-details',
      'a[title="Logout"]',
      'a[href*="logout"]',
    ].join(', ');
    const foundProfile = await page.$(profileSelector);
    console.log('foundProfile on homepage:', !!foundProfile);
    if (foundProfile) {
      const tag = await page.evaluate(el => el.outerHTML.slice(0, 150), foundProfile);
      console.log('foundProfile tag:', tag);
    }
    
    const loginBtnSelector = [
      'a#login_Layer',
      'a[title="Jobseeker Login"]',
      '.nI-gNb-header__login-btn',
      'button.loginButton',
      'a.login-btn',
    ].join(', ');
    const foundLoginBtn = await page.$(loginBtnSelector);
    console.log('foundLoginBtn on homepage:', !!foundLoginBtn);
    
    const cookies = await page.cookies();
    console.log('Cookie count on homepage:', cookies.length);
    console.log('Cookie names:', cookies.map(c => c.name));
    
    await browser.close();
  } catch(e) {
    console.error('Error:', e.message);
  }
})();
