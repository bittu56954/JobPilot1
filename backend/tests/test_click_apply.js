const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const NaukriAgent = require('../scripts/naukri_agent');

(async () => {
  const userDataDir = path.resolve(__dirname, '../../scratch/naukri_browser_profile_6ade355498b2a11604d29ad4');
  const agent = new NaukriAgent({
    userId: '6ade355498b2a11604d29ad4',
    headless: false,
    userDataDir
  });
  await agent.initBrowser();
  const testUrl = 'https://www.naukri.com/job-listings-react-developer-cloud-angles-digital-transformation-hyderabad-5-to-10-years-211026025653';
  await agent.page.goto(testUrl, { waitUntil: 'networkidle2', timeout: 30000 });

  await agent.page.waitForSelector('#apply-button', { visible: true });
  await agent.page.click('#apply-button');
  await agent.sleep(3000, 4000);

  // Click label for 'Less than 3 years' with native page.click or puppeteer click
  console.log('Finding label element handle...');
  const labelHandles = await agent.page.$$('.chatbot_Drawer label, .chatbot_Drawer .mcc__label');
  for (const lh of labelHandles) {
    const text = await agent.page.evaluate(el => el.innerText.trim(), lh);
    if (text.includes('Less than 3') || text.includes('3')) {
      console.log('Clicking label handle for:', text);
      await lh.click();
      break;
    }
  }

  await agent.sleep(1500, 2000);

  // Find the Save button element handle
  const sendHandle = await agent.page.$('.chatbot_Drawer .send:not(.disabled), .chatbot_Drawer .sendMsg');
  console.log('Send handle found:', Boolean(sendHandle));
  if (sendHandle) {
    console.log('Clicking send handle via puppeteer click...');
    await sendHandle.click();
  } else {
    console.log('Trying page.click on send...');
    await agent.page.click('.chatbot_Drawer .sendMsgbtn_container');
  }

  await agent.sleep(5000, 6000);

  const status = await agent.page.evaluate(() => {
    const drawer = document.querySelector('.chatbot_Drawer');
    const appliedBtn = document.querySelector('button#already-applied, .already-applied, button.applied');
    return {
      drawerText: drawer ? drawer.innerText : null,
      alreadyApplied: Boolean(appliedBtn),
      btnText: appliedBtn ? appliedBtn.innerText : null
    };
  });
  console.log('Result after native click:', JSON.stringify(status, null, 2));

  await agent.close();
  process.exit(0);
})();
