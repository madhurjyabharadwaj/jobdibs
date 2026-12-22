// Companies that run their own careers site instead of a shared system. Each reader takes the countries you search in.
// Not here: Microsoft, Revolut and Uber, whose sites refuse automated visits.
import { countryName } from './places.mjs';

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

// Amazon only filters by three-letter country codes.
const ISO3 = Object.fromEntries('AE:ARE AT:AUT AU:AUS BE:BEL BG:BGR BR:BRA CA:CAN CH:CHE CN:CHN CY:CYP CZ:CZE DE:DEU DK:DNK EE:EST EG:EGY ES:ESP FI:FIN FR:FRA GB:GBR GR:GRC HR:HRV HU:HUN IE:IRL IL:ISR IN:IND IT:ITA JO:JOR JP:JPN KR:KOR LT:LTU LU:LUX LV:LVA MA:MAR MT:MLT MX:MEX NL:NLD NO:NOR NZ:NZL PL:POL PT:PRT QA:QAT RO:ROU SA:SAU SE:SWE SG:SGP SI:SVN SK:SVK TR:TUR US:USA ZA:ZAF'
  .split(' ').map((pair) => pair.split(':')).map(([two, three]) => [countryName(two), three]));

/** One Amazon search result, in the shape every reader returns. */
export const amazonJob = (j) => ({
  title: j.title, url: `https://www.amazon.jobs${j.job_path}`,
  locations: (j.locations ?? []).map((l) => JSON.parse(l)).map((l) => [l.normalizedCityName || l.city, l.normalizedCountryName].filter(Boolean).join(', ')),
  postedAt: Date.parse(`${j.posted_date} UTC`) || null,
  description: [j.description, j.basic_qualifications, j.preferred_qualifications].filter(Boolean).join('\n'),
});

const amazon = {
  fetch: async ({ countries }) => {
    const all = [];
    for (const country of countries) {
      if (!ISO3[country]) { all.truncated = true; continue; }
      for (let page = 0, seen = 0; page < MAX_PAGES; page++) {
        const res = await fetch(`https://www.amazon.jobs/en/search.json?${new URLSearchParams({ 'normalized_country_code[]': ISO3[country], result_limit: 100, offset: page * 100, sort: 'recent' })}`, { signal: AbortSignal.timeout(20000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const { jobs, hits } = await res.json();
        if (!Array.isArray(jobs)) throw new Error('unexpected reply; the site may have changed');
        all.push(...jobs.map(amazonJob)); seen += jobs.length;
        if (!jobs.length || seen >= hits) break;
        if (page === MAX_PAGES - 1) all.truncated = true;
      }
    }
    return all;
  },
};

/** The jobs on Bending Spoons' careers page, which holds them all in one data block. It gives no posting dates. */
export function bendingSpoonsJobs(html) {
  const block = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
  const list = block && JSON.parse(block[1]).props?.pageProps?.list;
  if (!Array.isArray(list)) throw new Error('unexpected reply; the site may have changed');
  return list.filter((j) => j.status === 'active' && !j.isEvent).map((j) => ({
    title: j.jobTitle, url: `${ownSiteUrl['bending spoons']}positions/${j.id}`,
    locations: [...(j.officeLocations ?? []).map((o) => o.title), ...(j.additionalRemoteWorkCountries ?? []).map((c) => c.name)],
    postedAt: null,
    description: [j.highLevelDescription, ...(j.responsibilities ?? []), ...(j.requirements ?? []).map((r) => `${r.title}. ${r.description}`)].filter(Boolean).join('\n'),
  }));
}

const bendingSpoons = {
  fetch: async () => {
    const res = await fetch(ownSiteUrl['bending spoons'], { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return bendingSpoonsJobs(await res.text());
  },
};

export const ownSites = { google, amazon, 'bending spoons': bendingSpoons };
export const ownSiteUrl = {
  google: 'https://www.google.com/about/careers/applications/jobs/results/',
  amazon: 'https://www.amazon.jobs/en/',
  'bending spoons': 'https://opportunities.bendingspoons.com/',
};
