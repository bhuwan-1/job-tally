// ============================================================================
// JobTally — detector engine
// ============================================================================
// Runs on every matched job-site page. Strategy:
//
//   1. CAPTURE — while you're reading a job posting, quietly stash its
//      title/company/url in chrome.storage.local ("lastViewedJob"). Apply
//      flows often navigate away from the page that had the good data
//      (Indeed even hops origins to smartapply.indeed.com), so we remember
//      the last job you looked at.
//
//   2. DETECT — poll + MutationObserver watch for the site's success
//      signal (confirmation URL or "your application was sent" text).
//
//   3. REPORT — on success, send the freshest data we can scrape, falling
//      back to the stash, to the background worker, which dedupes + saves.
//
// All sites are SPAs, so we never assume a page reload: URL changes are
// caught by polling location.href.
// ============================================================================

(() => {
  const sites = window.JOBTALLY_SITES || [];
  const site = sites.find((s) => s.hosts.test(location.hostname.replace(/^www\./, '')));
  if (!site) return;

  const STASH_KEY = 'lastViewedJob';
  const STASH_TTL_MS = 30 * 60 * 1000; // trust a stashed capture for 30 min

  let lastUrl = null;
  let firedForUrl = null; // don't double-report the same confirmation page
  let checkQueued = false;

  const currentUrl = () => new URL(location.href);

  // ---------------------------------------------------------------- capture
  async function captureJobContext() {
    const { jobTitle, company } = site.extract();
    if (!jobTitle) return;
    await chrome.storage.local.set({
      [STASH_KEY]: {
        jobTitle,
        company: company || null,
        url: location.href,
        site: site.id,
        ts: Date.now(),
      },
    });
  }

  // ----------------------------------------------------------------- report
  async function reportApplication() {
    const url = currentUrl();
    if (firedForUrl === url.href) return;
    firedForUrl = url.href;

    // Prefer whatever we can scrape right now; fall back to the stash.
    let { jobTitle, company } = site.extract();
    let siteId = site.id;
    let jobUrl = location.href;

    if (!jobTitle || !company) {
      const data = await chrome.storage.local.get(STASH_KEY);
      const stash = data[STASH_KEY];
      if (stash && Date.now() - stash.ts < STASH_TTL_MS) {
        jobTitle = jobTitle || stash.jobTitle;
        company = company || stash.company;
        jobUrl = stash.url || jobUrl;
        // A Glassdoor job finished on Indeed SmartApply should still be
        // attributed to Glassdoor — the stash knows where it started.
        if (stash.site) siteId = stash.site;
      }
    }

    chrome.runtime.sendMessage({
      type: 'APPLICATION_SUBMITTED',
      payload: {
        jobTitle: jobTitle || 'Untitled role',
        company: company || 'Unknown company',
        site: siteId,
        url: jobUrl,
        timestamp: Date.now(),
      },
    });
  }

  // ------------------------------------------------------------------ check
  async function check() {
    checkQueued = false;
    const url = currentUrl();

    // SPA navigation: new URL means a new chance to fire.
    if (url.href !== lastUrl) {
      lastUrl = url.href;
      firedForUrl = null;
    }

    try {
      if (site.isSuccess(url)) {
        await reportApplication();
      } else if (site.isJobPage(url)) {
        await captureJobContext();
      }
    } catch (e) {
      // Extension got reloaded/updated underneath this page — go quiet.
      if (String(e).includes('Extension context invalidated')) {
        observer.disconnect();
        clearInterval(pollTimer);
      }
    }
  }

  // Debounce: job-site DOMs mutate constantly; one check per second is plenty.
  function queueCheck() {
    if (checkQueued) return;
    checkQueued = true;
    setTimeout(check, 1000);
  }

  const observer = new MutationObserver(queueCheck);
  observer.observe(document.documentElement, { childList: true, subtree: true });

  // Safety net for changes MutationObserver misses (e.g. URL-only updates).
  const pollTimer = setInterval(queueCheck, 2500);

  queueCheck();
})();
