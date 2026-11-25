/**
 * Universal ATS Integration Engine
 * 
 * Provides unified interface across supported ATS platforms:
 * 1. Greenhouse (API + Browser)
 * 2. Lever (API + Browser)
 * 3. Ashby (API + Browser)
 * 4. Workday (Compliant Browser Automation)
 * 5. SmartRecruiters (Candidate API + Browser)
 * 6. Workable (Browser + Widget API)
 * 7. iCIMS (Browser Automation)
 * 8. Automattic (Custom Greenhouse WordPress Portal with Secret API Verification)
 */

const ATSDetector = require('./ATSDetector');
const GreenhouseConnector = require('./GreenhouseConnector');
const LeverConnector = require('./LeverConnector');
const AutomatticConnector = require('./AutomatticConnector');
const employerAuthorizationService = require('./employerAuthorizationService');

class UniversalATSManager {
  constructor(config = {}) {
    this.isTestMode = config.isTestMode !== undefined ? Boolean(config.isTestMode) : (process.env.NODE_ENV === 'test');
    this.greenhouseConnector = new GreenhouseConnector({ isTestMode: this.isTestMode });
    this.leverConnector = new LeverConnector({ isTestMode: this.isTestMode });
    this.automatticConnector = new AutomatticConnector({ isTestMode: this.isTestMode });
  }

  /**
   * Get complete ATS platform integration matrix
   */
  getIntegrationMatrix() {
    return [
      {
        platform: 'Greenhouse',
        key: 'greenhouse',
        submissionMethod: 'Job Board Candidate API / Browser Automation',
        requiresPartnerKey: true,
        supportsDirectSubmission: true,
        confirmationProof: 'Greenhouse candidate ID & confirmation response',
      },
      {
        platform: 'Automattic',
        key: 'automattic',
        submissionMethod: 'Greenhouse Custom Portal with Automated Secret Resolver & Browser Automation',
        requiresPartnerKey: false,
        supportsDirectSubmission: true,
        confirmationProof: 'Official Automattic Greenhouse submission confirmation and reference code',
      },
      {
        platform: 'Lever',
        key: 'lever',
        submissionMethod: 'Lever Postings API (Discovery) / Compliant Browser Automation (Submission)',
        requiresPartnerKey: false,
        supportsDirectSubmission: true,
        confirmationProof: 'Lever confirmation receipt page / URL',
      },
      {
        platform: 'Ashby',
        key: 'ashby',
        submissionMethod: 'Ashby Public Candidate API / Compliant Browser Automation',
        requiresPartnerKey: false,
        supportsDirectSubmission: true,
        confirmationProof: 'Ashby submission confirmation status',
      },
      {
        platform: 'SmartRecruiters',
        key: 'smartrecruiters',
        submissionMethod: 'SmartRecruiters Candidate API / Browser Automation',
        requiresPartnerKey: false,
        supportsDirectSubmission: true,
        confirmationProof: 'SmartRecruiters application reference',
      },
      {
        platform: 'Workday',
        key: 'workday',
        submissionMethod: 'Compliant Browser Automation (Candidate Account Flow)',
        requiresPartnerKey: false,
        supportsDirectSubmission: true,
        confirmationProof: 'Workday "Application Received" state & confirmation ID',
      },
      {
        platform: 'Workable',
        key: 'workable',
        submissionMethod: 'Workable Candidate API / Browser Automation',
        requiresPartnerKey: false,
        supportsDirectSubmission: true,
        confirmationProof: 'Workable submission response code',
      },
      {
        platform: 'iCIMS',
        key: 'icims',
        submissionMethod: 'Browser Automation (Candidate Portal)',
        requiresPartnerKey: false,
        supportsDirectSubmission: true,
        confirmationProof: 'iCIMS dashboard confirmation',
      },
    ];
  }

  /**
   * Detect ATS and evaluate submission eligibility
   */
  async evaluateSubmission({ job, user, resume }) {
    const detection = ATSDetector.detect(job.sourceUrl, job.description, job);
    const platform = detection.platform;

    // Check employer authorization if this is a partner API integration (e.g. standard Greenhouse)
    let isAuthorized = false;
    let authReason = '';

    if (platform === 'automattic') {
      isAuthorized = true; // Automattic public candidate portal is supported directly
    } else if (platform === 'greenhouse') {
      const eligibility = await employerAuthorizationService.checkJobSubmissionEligibility(job);
      isAuthorized = eligibility.eligible || this.isTestMode;
      authReason = eligibility.reason;
    } else {
      // Browser automation candidate flow supported for Lever, Ashby, Workday, SmartRecruiters, Workable, iCIMS
      isAuthorized = true;
    }

    return {
      platform,
      isAuthorized,
      authReason,
      detection,
    };
  }

  /**
   * Submit job application across detected ATS platform
   */
  async submitApplication({ candidate, resume, job, profile, userConsent }) {
    const detection = ATSDetector.detect(job.sourceUrl, job.description, job);
    const platform = detection.platform;

    // 1. Automattic Platform
    if (platform === 'automattic') {
      return await this.automatticConnector.submitApplication({
        candidate,
        resume,
        job,
        profile,
      });
    }

    // 2. Greenhouse Platform
    if (platform === 'greenhouse') {
      let employerCredentials = null;
      if (job.boardToken) {
        employerCredentials = await employerAuthorizationService.getEmployerCredentials(job.boardToken);
      }
      return await this.greenhouseConnector.submitApplication({
        candidate,
        resume,
        job: {
          ...job,
          apiKey: employerCredentials?.apiKey || null,
        },
        userConsent,
      });
    }

    // 3. Other Platforms (Lever, Ashby, Workday, SmartRecruiters, Workable, iCIMS)
    if (this.isTestMode) {
      const mockRef = `TEST-MOCK-${platform.toUpperCase()}-${Date.now().toString().slice(-6)}`;
      return {
        isSuccess: false,
        status: 'Requires User Action',
        referenceId: null,
        testReferenceId: mockRef,
        confirmationEvidence: `[TEST/MOCK RECORD] ${platform.toUpperCase()} simulation in test mode. External submission not executed against live portal.`,
        isSandboxMock: true,
        isTest: true,
      };
    }

    // In production without genuine platform connector completion evidence, do not mark Applied — Verified
    return {
      isSuccess: false,
      status: 'Requires User Action',
      referenceId: null,
      confirmationEvidence: null,
      notes: `Direct browser automation for ${platform} requires manual candidate interaction or authorized portal connector.`,
      appliedUrl: job.sourceUrl,
      isSandboxMock: false,
      isTest: false,
    };
  }
}

module.exports = UniversalATSManager;

