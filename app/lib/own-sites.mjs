// Companies that run their own careers site instead of a shared system. Each reader takes the countries you search in.
// Not here: Microsoft and Revolut, whose sites refuse automated visits.
const MAX_PAGES = 15;

/** The jobs on one Google results page. They sit in a data block inside the page. */
export function googleJobs(html) {
  const block = html.match(/AF_initDataCallback\(\{key: 'ds:1'.*?data:(.*?), sideChannel/s);
  if (!block) throw new Error('unexpected reply; the site may have changed');
  const [jobs, , total] = JSON.parse(block[1]);
  return {
    total: total ?? 0,
    jobs: (jobs ?? []).map((j) => ({
      title: j[1], url: `https://www.google.com/about/careers/applications/jobs/results/${j[0]}`,
      locations: (j[9] ?? []).map((l) => l[0]), postedAt: j[12]?.[0] ? j[12][0] * 1000 : null,
      description: [j[10], j[3], j[4]].map((part) => part?.[1]).filter(Boolean).join('\n'),
    })),
  };
}

const google = {
  fetch: async ({ countries }) => {
    const all = [];
    for (const country of countries) {
      for (let page = 1, seen = 0; page <= MAX_PAGES; page++) {
        const res = await fetch(`${ownSiteUrl.google}?${new URLSearchParams({ location: country, page })}`, { signal: AbortSignal.timeout(20000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const r = googleJobs(await res.text());
        all.push(...r.jobs); seen += r.jobs.length;
        if (!r.jobs.length || seen >= r.total) break;
        if (page === MAX_PAGES) all.truncated = true;
      }
    }
    return all;
  },
};

export const ownSites = { google };
export const ownSiteUrl = { google: 'https://www.google.com/about/careers/applications/jobs/results/' };
