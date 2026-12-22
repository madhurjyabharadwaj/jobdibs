// The list as you see it: stored jobs plus your decisions and Claude's scores.
import { load } from './store.mjs';
import { rank, scoreOf } from './score.mjs';
import { isInternship } from './roles.mjs';

export function jobsView(cfg, now = Date.now()) {
  const decisions = load('decisions', {}), scores = load('scores', {});
  return Object.values(load('jobs', {})).flatMap((job) => {
    const j = { ...job, ai: scores[job.id] ?? job.ai };
    const status = decisions[j.id]?.status ?? j.status;
    const tab = status !== 'open' ? status : j.hidden ? 'hidden' : 'open';
    const stale = j.closed || (!j.pasted && (j.off || (j.postedAt && now - j.postedAt > cfg.maxAgeDays * 86400e3)));
    if (stale && (tab === 'open' || tab === 'hidden')) return [];
    return [{
      id: j.id, tab, title: j.title, company: j.company, location: j.location, place: j.place, role: j.role,
      contract: j.contract, internship: isInternship(j), remote: j.remote, salary: j.salary, postedAt: j.postedAt, firstSeen: j.firstSeen, closed: !!j.closed,
      url: j.links['Career page'] ?? j.links.Employer ?? j.links['Welcome to the Jungle'] ?? j.links['Pasted link'],
      score: scoreOf(j, cfg), reason: j.rule.reason, ai: j.ai ?? null, byAi: !!j.ai, hidden: j.hidden,
      dream: !!j.dream, note: j.note, rank: rank(j, cfg, now), decidedAt: decisions[j.id]?.at ?? j.appliedAt ?? null,
    }];
  }).sort((a, b) => b.rank - a.rank);
}
