// ============================================================================
// JobTally — per-site detection configs
// ============================================================================
// Each config teaches the detector engine (detector.js) three things:
//
//   isJobPage(url)  -> are we looking at a job posting? (used to *capture*
//                      job title/company early, before the apply flow starts)
//   extract()       -> best-effort scrape of { jobTitle, company } from the
//                      current DOM. Selectors are listed most-specific first;
//                      the engine takes the first one that matches.
//   isSuccess(url)  -> has an application just been submitted? Combines URL
//                      patterns with success phrases found in the page text,
//                      because job sites change their DOM constantly and
//                      plain-text signals rot slowest.
//
// Selectors WILL drift as these sites ship redesigns — that's why every
// config also leans on text phrases and why the popup has a manual-add
// fallback. Keep each site's quirks isolated here.
// ============================================================================

(() => {
  /** First matching selector's trimmed text, or null. */
  const pick = (selectors) => {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      const text = el?.textContent?.trim();
      if (text) return text;
    }
    return null;
  };

  /** Case-insensitive "does the page say one of these phrases" check. */
  const pageSays = (phrases) => {
    const text = (document.body?.innerText || '').toLowerCase();
    return phrases.some((p) => text.includes(p));
  };

  window.JOBTALLY_SITES = [
    // ------------------------------------------------------------------ //
    {
      id: 'linkedin',
      label: 'LinkedIn',
      hosts: /linkedin\.com$/,
      // /jobs/view/123… or the two-pane /jobs/collections|search views
      isJobPage: (url) => /\/jobs\/(view|collections|search)/.test(url.pathname),
      extract: () => ({
        jobTitle: pick([
          '.job-details-jobs-unified-top-card__job-title h1',
          '.job-details-jobs-unified-top-card__job-title',
          '.jobs-unified-top-card__job-title',
          '.t-24.job-details-jobs-unified-top-card__job-title',
          'h1.top-card-layout__title',
          'main h1',
        ]),
        company: pick([
          '.job-details-jobs-unified-top-card__company-name a',
          '.job-details-jobs-unified-top-card__company-name',
          '.jobs-unified-top-card__company-name a',
          '.jobs-unified-top-card__company-name',
          'a.topcard__org-name-link',
          'main a[href*="/company/"]',
        ]),
      }),
      // Easy Apply finishes in a modal on the same URL — text is the signal.
      isSuccess: () =>
        pageSays([
          'your application was sent',
          'application sent to',
          'your application has been submitted',
        ]),
    },

    // ------------------------------------------------------------------ //
    {
      id: 'seek',
      label: 'Seek',
      hosts: /seek\.(com|com\.au|co\.nz)$/,
      isJobPage: (url) => /^\/job\/\d+/.test(url.pathname),
      extract: () => ({
        jobTitle: pick([
          '[data-automation="job-detail-title"]',
          'h1[data-automation="jobTitle"]',
          'h1',
        ]),
        company: pick([
          '[data-automation="advertiser-name"]',
          '[data-automation="jobCompany"]',
        ]),
      }),
      // Seek's apply flow ends on /job/<id>/apply/success
      isSuccess: (url) =>
        /\/apply\/(success|submitted)/.test(url.pathname) ||
        pageSays([
          'your application was sent',
          'application submitted',
          'your application has been submitted',
        ]),
    },

    // ------------------------------------------------------------------ //
    {
      id: 'indeed',
      label: 'Indeed',
      hosts: /indeed\.com$/,
      // viewjob pages AND the smartapply.indeed.com flow (different
      // subdomain — that's why capture is stashed in chrome.storage, not
      // sessionStorage; it has to survive the origin hop).
      isJobPage: (url) =>
        url.pathname.includes('/viewjob') || url.searchParams?.has('vjk'),
      extract: () => ({
        jobTitle: pick([
          'h1[data-testid="jobsearch-JobInfoHeader-title"]',
          '.jobsearch-JobInfoHeader-title',
          'h2[data-testid="simpler-jobTitle"]',
          '[data-testid="job-title"]',
          'h1',
        ]),
        company: pick([
          '[data-testid="inlineHeader-companyName"]',
          '[data-company-name="true"]',
          '[data-testid="company-name"]',
          '.jobsearch-InlineCompanyRating div',
        ]),
      }),
      isSuccess: (url) =>
        ((url.hostname.startsWith('smartapply') ||
          url.pathname.includes('apply')) &&
          /post-?apply|confirmation/.test(url.pathname + url.search)) ||
        pageSays([
          'your application has been submitted',
          'application submitted',
          'you applied to this job',
          'your application was sent',
        ]),
    },

    // ------------------------------------------------------------------ //
    {
      id: 'glassdoor',
      label: 'Glassdoor',
      hosts: /glassdoor\.(com|com\.au)$/,
      isJobPage: (url) =>
        url.pathname.includes('/job-listing/') ||
        url.pathname.includes('/Job/') ||
        url.pathname.includes('/partner/jobListing'),
      extract: () => ({
        jobTitle: pick([
          '[data-test="job-title"]',
          'h1[id*="jd-job-title"]',
          '.JobDetails_jobTitle__rw95f',
          'h1',
        ]),
        company: pick([
          '[data-test="employer-name"]',
          '.EmployerProfile_employerNameHeading__bXBYr h4',
          '[class*="EmployerProfile_employerName"]',
        ]),
      }),
      // Glassdoor "Easy Apply" usually hops to Indeed SmartApply (the
      // indeed config catches that, attributed via the stashed capture).
      // This covers applications that complete on Glassdoor itself.
      isSuccess: () =>
        pageSays([
          'your application has been submitted',
          'application submitted',
          'your application was sent',
        ]),
    },
  ];
})();
