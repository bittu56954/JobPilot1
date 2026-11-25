/**
 * Universal ATS Integration - ATS Detector & Dispatcher
 * 
 * Supports:
 * - Greenhouse (API + Browser)
 * - Lever (API + Browser)
 * - Ashby (API + Browser)
 * - Workday (Compliant Browser Automation)
 * - SmartRecruiters (Candidate API + Browser)
 * - Workable (Browser + Widget API)
 * - iCIMS (Browser Automation)
 * - Automattic (Custom Greenhouse WordPress endpoint + secret retrieval API)
 */

class ATSDetector {
  /**
   * Detect ATS platform from URL, page DOM, or job metadata
   * @param {string} url 
   * @param {string} html 
   * @param {object} jobMeta
   * @returns {{ platform: string, isAutomattic: boolean, confidence: number }}
   */
  static detect(url = '', html = '', jobMeta = {}) {
    const rawUrl = (url || '').toLowerCase();
    const rawHtml = (html || '').toLowerCase();
    const company = (jobMeta.company || '').toLowerCase();

    // 1. Automattic Special Detection
    if (
      company === 'automattic' ||
      rawUrl.includes('automattic.com/work-with-us') ||
      rawUrl.includes('automattic.com/jobs') ||
      rawHtml.includes('greenhouse_handle_form_save') ||
      rawHtml.includes('work-with-us and paste the value of the secret here')
    ) {
      return { platform: 'automattic', isAutomattic: true, confidence: 1.0 };
    }

    // 2. Greenhouse
    if (
      rawUrl.includes('boards.greenhouse.io') ||
      rawUrl.includes('gh_jid=') ||
      rawUrl.includes('greenhouse.io') ||
      rawHtml.includes('id="embedded_job_board"') ||
      rawHtml.includes('boards-api.greenhouse.io') ||
      rawHtml.includes('action="https://boards.greenhouse.io') ||
      rawHtml.includes('data-mapped="greenhouse"') ||
      (rawHtml.includes('greenhouse') && (rawHtml.includes('<form') || rawHtml.includes('input')))
    ) {
      return { platform: 'greenhouse', isAutomattic: false, confidence: 0.95 };
    }

    // 3. Lever
    if (
      rawUrl.includes('jobs.lever.co') ||
      rawUrl.includes('api.lever.co') ||
      rawHtml.includes('lever-job-posting') ||
      rawHtml.includes('data-qa="btn-apply"') ||
      rawHtml.includes('class="application-form"') && rawHtml.includes('lever')
    ) {
      return { platform: 'lever', isAutomattic: false, confidence: 0.95 };
    }

    // 4. Ashby
    if (
      rawUrl.includes('jobs.ashbyhq.com') ||
      rawUrl.includes('ashbyhq.com') ||
      rawHtml.includes('ashby-application-form') ||
      rawHtml.includes('data-test="ashby-apply-button"')
    ) {
      return { platform: 'ashby', isAutomattic: false, confidence: 0.95 };
    }

    // 5. Workday
    if (
      rawUrl.includes('myworkdayjobs.com') ||
      rawUrl.includes('workday.com') ||
      rawHtml.includes('wd-form') ||
      rawHtml.includes('workday-application')
    ) {
      return { platform: 'workday', isAutomattic: false, confidence: 0.95 };
    }

    // 6. SmartRecruiters
    if (
      rawUrl.includes('smartrecruiters.com') ||
      rawHtml.includes('smartrecruiters') ||
      rawHtml.includes('data-qa="apply-button"')
    ) {
      return { platform: 'smartrecruiters', isAutomattic: false, confidence: 0.95 };
    }

    // 7. Workable
    if (
      rawUrl.includes('apply.workable.com') ||
      rawUrl.includes('workable.com') ||
      rawHtml.includes('workable-application')
    ) {
      return { platform: 'workable', isAutomattic: false, confidence: 0.95 };
    }

    // 8. iCIMS
    if (
      rawUrl.includes('icims.com') ||
      rawHtml.includes('icims') ||
      rawHtml.includes('iCIMS_Content')
    ) {
      return { platform: 'icims', isAutomattic: false, confidence: 0.95 };
    }

    return { platform: 'unknown', isAutomattic: false, confidence: 0.0 };
  }
}

module.exports = ATSDetector;

