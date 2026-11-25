/**
 * JobPilot AI - Authorized Lever Postings Connector
 * 
 * Verified against official Lever Postings API:
 * 1. Candidate Job Postings Discovery (Public GET, no auth required):
 *    - GET https://api.lever.co/v0/postings/{site}
 *    - GET https://api.lever.co/v0/postings/{site}?mode=json
 * 
 * 2. Application Submission:
 *    - Candidate direct posting endpoint on official Lever job site.
 *    - Official candidate submission via Lever Partner / Career site integrations
 *      requires organization client authorization or candidate submission on career page.
 */

const https = require('https');

class LeverConnector {
  constructor(config = {}) {
    this.providerKey = 'lever';
    this.providerName = 'Lever Postings API';
    this.site = config.site || process.env.LEVER_SITE || '';
    this.apiKey = config.apiKey || process.env.LEVER_API_KEY || '';
    this.baseUrl = 'https://api.lever.co/v0';
  }

  /**
   * Validate Lever configuration
   */
  validateConfig() {
    return {
      providerKey: this.providerKey,
      providerName: this.providerName,
      site: this.site || null,
      supportsDirectApply: false,
      discoveryEndpoint: 'GET https://api.lever.co/v0/postings/{site}?mode=json',
      submissionType: 'REQUIRES_USER_ACTION_OR_PARTNER_CREDENTIALS',
      notice: 'Lever public postings API allows real-time job discovery. Candidate application submissions redirect to official Lever application URL unless partner enterprise authorization is configured.',
    };
  }

  /**
   * Discover published jobs from Lever Postings API
   * @param {string} siteSlug (e.g., 'netflix', 'atlassian', etc.)
   */
  async discoverJobs(siteSlug = null) {
    const site = (siteSlug || this.site || '').trim();
    if (!site) {
      throw new Error('Lever site slug is required for job discovery (e.g. "netflix")');
    }

    const endpoint = `/postings/${encodeURIComponent(site)}?mode=json`;
    const postings = await this._get(endpoint);

    if (!Array.isArray(postings)) {
      return [];
    }

    return postings.map((p) => {
      // Extract required skills / lists from lists section if present
      const extractedSkills = [];
      if (Array.isArray(p.lists)) {
        p.lists.forEach((item) => {
          if (item.content) {
            const words = item.content.toLowerCase().split(/[\s,]+/);
            words.forEach((w) => {
              if (w.length > 2 && !extractedSkills.includes(w)) {
                extractedSkills.push(w);
              }
            });
          }
        });
      }

      const descriptionText = [
        p.descriptionPlain || '',
        p.additionalPlain || '',
      ].filter(Boolean).join('\n\n');

      return {
        source: `Lever (${site})`,
        sourceJobId: String(p.id),
        title: p.text || 'Untitled Position',
        company: site.charAt(0).toUpperCase() + site.slice(1),
        location: p.categories?.location || (p.workplaceType === 'remote' ? 'Remote' : 'Multiple Locations'),
        workplaceType: p.workplaceType === 'remote' ? 'remote' : (p.workplaceType === 'hybrid' ? 'hybrid' : 'on-site'),
        employmentType: p.categories?.commitment === 'Full-time' ? 'full-time' : 'full-time',
        experienceLevel: 'mid',
        description: descriptionText || p.text || '',
        requiredSkills: extractedSkills.slice(0, 10),
        preferredSkills: [],
        sourceUrl: p.hostedUrl || p.applyUrl || `https://jobs.lever.co/${site}/${p.id}`,
        isDirectApplySupported: false, // Requires user action on official Lever apply site
        boardToken: site,
        postedDate: p.createdAt ? new Date(p.createdAt) : new Date(),
        status: 'active',
      };
    });
  }

  _get(endpoint) {
    return new Promise((resolve, reject) => {
      const url = new URL(this.baseUrl + endpoint);
      const options = {
        hostname: url.hostname,
        port: 443,
        path: url.pathname + url.search,
        method: 'GET',
        headers: {
          'User-Agent': 'JobPilot-AI-Engine/1.0',
          'Accept': 'application/json',
        },
        timeout: 10000,
      };

      const req = https.request(options, (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(body || '[]');
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(parsed);
            } else {
              const err = new Error(parsed.message || `Lever HTTP ${res.statusCode}`);
              err.statusCode = res.statusCode;
              reject(err);
            }
          } catch (e) {
            reject(new Error(`Failed to parse Lever response: ${body.slice(0, 100)}`));
          }
        });
      });

      req.on('timeout', () => req.destroy(new Error('Lever API request timeout')));
      req.on('error', (err) => reject(err));
      req.end();
    });
  }
}

module.exports = LeverConnector;
