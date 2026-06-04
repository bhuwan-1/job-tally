// ============================================================================
// JobTally popup — renders the ledger from chrome.storage.local
// ============================================================================

const STORAGE_KEY = 'applications';

const SITES = {
  linkedin:  { label: 'LinkedIn',  color: 'var(--linkedin)' },
  seek:      { label: 'Seek',      color: 'var(--seek)' },
  indeed:    { label: 'Indeed',    color: 'var(--indeed)' },
  glassdoor: { label: 'Glassdoor', color: 'var(--glassdoor)' },
  other:     { label: 'Other',     color: 'var(--other)' },
};

const MAX_TALLY_MARKS = 30; // beyond this, show "+N" instead of more ink

const $ = (id) => document.getElementById(id);

// --------------------------------------------------------------------- data

async function loadApps() {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  return (data[STORAGE_KEY] || []).sort((a, b) => b.timestamp - a.timestamp);
}

async function saveApps(apps) {
  await chrome.storage.local.set({ [STORAGE_KEY]: apps });
  chrome.runtime.sendMessage({ type: 'REFRESH_BADGE' }).catch(() => {});
}

function startOfWeek() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
  return d.getTime();
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function relativeTime(ts) {
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

// ------------------------------------------------------------------- render

function render(apps) {
  const week = apps.filter((a) => a.timestamp >= startOfWeek()).length;
  const today = apps.filter((a) => a.timestamp >= startOfToday()).length;

  $('total').textContent = apps.length;
  $('week-count').textContent = week;
  $('today-count').textContent = today;

  renderTallies(week);
  renderSites(apps);
  renderEntries(apps);
}

/** Hand-drawn tally marks for this week's count, in groups of five. */
function renderTallies(count) {
  const root = $('tallies');
  root.replaceChildren();

  const shown = Math.min(count, MAX_TALLY_MARKS);
  for (let g = 0; g < shown; g += 5) {
    const group = document.createElement('span');
    group.className = 'tally-group';
    const inGroup = Math.min(5, shown - g);
    for (let i = 0; i < Math.min(inGroup, 4); i++) {
      const mark = document.createElement('span');
      mark.className = 'tally-mark';
      mark.style.animationDelay = `${(g + i) * 40}ms`;
      group.appendChild(mark);
    }
    if (inGroup === 5) {
      const strike = document.createElement('span');
      strike.className = 'tally-strike';
      strike.style.animationDelay = `${(g + 4) * 40}ms`;
      group.appendChild(strike);
    }
    root.appendChild(group);
  }
  if (count > MAX_TALLY_MARKS) {
    const more = document.createElement('span');
    more.className = 'tally-overflow';
    more.textContent = `+${count - MAX_TALLY_MARKS}`;
    root.appendChild(more);
  }
  if (count === 0) {
    const none = document.createElement('span');
    none.className = 'tally-overflow';
    none.textContent = 'no marks yet this week';
    root.appendChild(none);
  }
}

function renderSites(apps) {
  const root = $('sites');
  root.replaceChildren();

  const counts = {};
  for (const a of apps) counts[a.site] = (counts[a.site] || 0) + 1;

  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const max = entries[0]?.[1] || 1;

  for (const [siteId, count] of entries) {
    const meta = SITES[siteId] || SITES.other;
    const row = document.createElement('div');
    row.className = 'site-row';
    row.style.setProperty('--site-color', meta.color);

    const name = document.createElement('span');
    name.className = 'site-name';
    name.textContent = meta.label;

    const track = document.createElement('div');
    track.className = 'site-bar-track';
    const bar = document.createElement('div');
    bar.className = 'site-bar';
    bar.style.width = `${(count / max) * 100}%`;
    track.appendChild(bar);

    const num = document.createElement('span');
    num.className = 'site-count';
    num.textContent = count;

    row.append(name, track, num);
    root.appendChild(row);
  }

  if (!entries.length) {
    const none = document.createElement('span');
    none.className = 'entry-meta';
    none.textContent = '—';
    root.appendChild(none);
  }
}

function renderEntries(apps) {
  const root = $('entries');
  root.replaceChildren();
  $('empty').hidden = apps.length > 0;

  for (const app of apps.slice(0, 50)) {
    const meta = SITES[app.site] || SITES.other;
    const li = document.createElement('li');
    li.className = 'entry';
    li.style.setProperty('--site-color', meta.color);

    const dot = document.createElement('span');
    dot.className = 'entry-dot';

    const main = document.createElement('div');
    main.className = 'entry-main';

    const title = document.createElement(app.url ? 'a' : 'div');
    title.className = 'entry-title';
    title.textContent = `${app.jobTitle} — ${app.company}`;
    if (app.url) {
      title.href = app.url;
      title.target = '_blank';
      title.rel = 'noreferrer';
      title.title = 'Open job posting';
    }

    const sub = document.createElement('div');
    sub.className = 'entry-meta';
    sub.textContent = `${meta.label.toLowerCase()} · ${relativeTime(app.timestamp)}${
      app.source === 'manual' ? ' · by hand' : ''
    }`;

    main.append(title, sub);

    const del = document.createElement('button');
    del.className = 'entry-delete';
    del.textContent = '✕';
    del.title = 'Remove entry';
    del.addEventListener('click', () => removeEntry(app.id));

    li.append(dot, main, del);
    root.appendChild(li);
  }
}

// ------------------------------------------------------------------ actions

async function removeEntry(id) {
  const apps = await loadApps();
  await saveApps(apps.filter((a) => a.id !== id));
  render(await loadApps());
}

async function addManual(e) {
  e.preventDefault();
  const apps = await loadApps();
  apps.push({
    id: crypto.randomUUID(),
    jobTitle: $('add-title').value.trim(),
    company: $('add-company').value.trim(),
    site: $('add-site').value,
    url: null,
    timestamp: Date.now(),
    source: 'manual',
  });
  await saveApps(apps);
  $('add-form').reset();
  toggleForm(false);
  render(await loadApps());
}

function exportCsv(apps) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [
    ['date', 'job_title', 'company', 'site', 'url', 'source'],
    ...apps.map((a) => [
      new Date(a.timestamp).toISOString(),
      a.jobTitle,
      a.company,
      (SITES[a.site] || SITES.other).label,
      a.url || '',
      a.source,
    ]),
  ];
  const csv = rows.map((r) => r.map(esc).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `jobtally-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function toggleForm(show) {
  $('add-form').hidden = !show;
  document.querySelector('.footer').hidden = show;
  if (show) $('add-title').focus();
}

// -------------------------------------------------------------------- wire

$('add-toggle').addEventListener('click', () => toggleForm(true));
$('add-cancel').addEventListener('click', () => toggleForm(false));
$('add-form').addEventListener('submit', addManual);
$('export').addEventListener('click', async () => exportCsv(await loadApps()));

// live-update if an application lands while the popup is open
chrome.storage.onChanged.addListener(async (changes) => {
  if (changes[STORAGE_KEY]) render(await loadApps());
});

loadApps().then(render);
