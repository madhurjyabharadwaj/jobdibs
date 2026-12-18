# JobDibs

See new jobs in France first, ranked by your chance of an interview.

**Website:** https://madhurjyabharadwaj.github.io/jobdibs/

JobDibs checks Welcome to the Jungle and company careers pages twice a day, and shows the freshest jobs first. Each job is scored on your CV: the work you've done, the requirements you meet and your level. The job title never counts. Jobs you can't get (a visa they won't sponsor, a language you don't speak, pay under your floor) are set aside with the reason.

When you pick a job, Claude prepares the application pack: a one-page CV from your own Word template, answers to every form question, a cover letter if asked, and people to contact. **You apply and press Submit yourself.**

It runs on your own computer. Your CV, settings and job list stay in the `me` folder, which is never uploaded.

## What you need
- Windows (it's built and tested there)
- [Node.js](https://nodejs.org) 22 or newer
- [Claude Code](https://claude.com/claude-code), which needs a paid Claude plan
- Your recent CVs

## Start
1. `git clone https://github.com/madhurjyabharadwaj/jobdibs`
2. Open the folder in Claude Code and say "let's start today". The first time, it asks which jobs you want and builds your CV file.
3. After that, open `Start JobDibs`, or run `app/autostart.ps1` once so it starts with Windows. The page is http://localhost:4317.

More detail is in [app/README.md](app/README.md).

## Folders
- `app`: the product
- `docs`: the website
- `me`: your own data, created on your computer and left out of git

## Credits
Made by [Madhurjya Bharadwaj](https://github.com/madhurjyabharadwaj). Inspired by [career-ops](https://github.com/career-ops-hq/career-ops), whose job-site connectors are included under their MIT licence (`app/vendor/career-ops`).

MIT licence, see [LICENSE](LICENSE).
