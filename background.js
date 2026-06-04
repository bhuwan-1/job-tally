// ============================================================================
// JobTally — background service worker
// ============================================================================
// Receives APPLICATION_SUBMITTED events from content scripts, dedupes them,
// persists to chrome.storage.local and keeps the toolbar badge showing this
// week's tally.
// ============================================================================

const STORAGE_KEY = 'applications';

const INK = '#1c2b21';
const CREAM = '#f4eee0';

// ---------------------------------------------------------------------------

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'APPLICATION_SUBMITTED') {
    saveApplication(msg.payload).then(sendResponse);
    return true; // keep the channel open for the async response
  }
  if (msg?.type === 'REFRESH_BADGE') {
    refreshBadge().then(() => sendResponse({ ok: true }));
    return true;
  }
});

chrome.runtime.onInstalled.addListener(refreshBadge);
chrome.runtime.onStartup.addListener(refreshBadge);

// ---------------------------------------------------------------------------

/**
 * Two applications are "the same job" if they share a canonical URL or the
 * same site+company+title. Revisiting a confirmation page or re-opening an
 * applied job must not bump the tally.
 */
function dedupeKeys(app) {
  const keys = [];
  if (app.url) keys.push(`url:${canonicalUrl(app.url)}`);
  keys.push(
    `job:${app.site}|${(app.company || '').toLowerCase().trim()}|${(app.jobTitle || '')
      .toLowerCase()
      .trim()}`
  );
  return keys;
}

/** Strip query/hash noise (tracking params etc.) so URLs compare stably. */
function canonicalUrl(raw) {
  try {
    const u = new URL(raw);
    return `${u.hostname.replace(/^www\./, '')}${u.pathname}`.replace(/\/+$/, '');
  } catch {
    return raw;
  }
}

async function saveApplication(payload) {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  const apps = data[STORAGE_KEY] || [];

  const incoming = dedupeKeys(payload);
  const existing = new Set(apps.flatMap(dedupeKeys));
  if (incoming.some((k) => existing.has(k))) {
    return { saved: false, duplicate: true };
  }

  apps.push({
    id: crypto.randomUUID(),
    jobTitle: payload.jobTitle,
    company: payload.company,
    site: payload.site,
    url: payload.url || null,
    timestamp: payload.timestamp || Date.now(),
    source: payload.source || 'auto',
  });

  await chrome.storage.local.set({ [STORAGE_KEY]: apps });
  await refreshBadge(apps);
  return { saved: true };
}

// ------------------------------------------------------------------- badge

function startOfWeek(now = new Date()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
  return d.getTime();
}

async function refreshBadge(appsMaybe) {
  const apps =
    appsMaybe || (await chrome.storage.local.get(STORAGE_KEY))[STORAGE_KEY] || [];
  const week = startOfWeek();
  const count = apps.filter((a) => a.timestamp >= week).length;

  await chrome.action.setBadgeBackgroundColor({ color: INK });
  if (chrome.action.setBadgeTextColor) {
    await chrome.action.setBadgeTextColor({ color: CREAM });
  }
  await chrome.action.setBadgeText({ text: count > 0 ? String(count) : '' });
}
