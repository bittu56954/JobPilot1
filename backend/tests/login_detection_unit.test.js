const assert = require('assert');
const path = require('path');
const NaukriAgent = require(path.join(__dirname, '../scripts/naukri_agent'));

async function run() {
  console.log('Testing resolveLoginFields & detectHumanVerification...');
  const agent = new NaukriAgent();

  const mockPageSuccess = {
    evaluate: async () => ({
      usernameSelector: 'input#usernameField',
      passwordSelector: 'input#passwordField',
      submitSelector: 'button[type="submit"]',
      hasUsernameField: true,
      hasPasswordField: true,
      hasSubmitBtn: true,
    }),
  };

  const fields = await agent.resolveLoginFields(mockPageSuccess);
  assert.strictEqual(fields.hasUsernameField, true, 'Username field should be detected');
  assert.strictEqual(fields.hasPasswordField, true, 'Password field should be detected');
  assert.strictEqual(fields.hasSubmitBtn, true, 'Submit button should be detected');
  console.log('✓ resolveLoginFields unit test passed');

  const mockPageCaptcha = {
    evaluate: async () => ({
      detected: true,
      type: 'CAPTCHA',
      reason: 'Platform CAPTCHA challenge detected on login page. Human verification required.',
    }),
  };

  const captchaRes = await agent.detectHumanVerification(mockPageCaptcha);
  assert.strictEqual(captchaRes.detected, true, 'Captcha must be detected');
  assert.strictEqual(captchaRes.type, 'CAPTCHA');
  console.log('✓ detectHumanVerification CAPTCHA unit test passed');

  const mockPageOtp = {
    evaluate: async () => ({
      detected: true,
      type: 'OTP/MFA',
      reason: 'One-Time Password (OTP) / MFA verification prompt detected. Human action required.',
    }),
  };

  const otpRes = await agent.detectHumanVerification(mockPageOtp);
  assert.strictEqual(otpRes.detected, true, 'OTP must be detected');
  assert.strictEqual(otpRes.type, 'OTP/MFA');
  console.log('✓ detectHumanVerification OTP unit test passed');

  console.log('ALL UNIT CHECKS PASSED SUCCESSFULLY!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
