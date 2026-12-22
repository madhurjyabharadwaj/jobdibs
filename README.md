# JobDibs

**See new jobs first, ranked by how well they fit you. Then get a ready application pack.**

**Website:** https://madhurjyabharadwaj.github.io/jobdibs/

Job alerts send you every posting with the right title, often days late. JobDibs checks job sites and company careers pages twice a day, reads each new posting against your CV and what you want next, and puts the jobs that fit you best at the top, freshest first. When one looks right, Claude prepares your application. You read it, fix what you want, and press Submit yourself.

It runs on your own computer, for any role and any place you choose.

---

## Contents
- [What it does](#what-it-does)
- [What it will never do](#what-it-will-never-do)
- [What you need](#what-you-need)
- [Install, step by step](#install-step-by-step)
- [Your first day](#your-first-day)
- [Every day after that](#every-day-after-that)
- [Paste any job link](#paste-any-job-link)
- [The page, tab by tab](#the-page-tab-by-tab)
- [How the score works](#how-the-score-works)
- [What's in an application pack](#whats-in-an-application-pack)
- [Your data](#your-data)
- [Questions](#questions)
- [Folders](#folders)

---

## What it does

| | |
|---|---|
| **Finds new jobs early** | Checks twice a day (07:00 and 19:00 by default) and shows how long ago each job was posted. |
| **Looks in more places** | Welcome to the Jungle in the countries you pick, plus company careers pages on Ashby, Greenhouse, Lever, Workable, SmartRecruiters, Teamtailor, Recruitee, Personio and Workday, plus Google, Amazon and Bending Spoons. Add any company yourself. |
| **Learns new companies** | When a job links to the employer's own careers page, that page is watched from then on. |
| **Scores the fit** | Each job is read against your CV (the work you've done, the requirements you meet, your level) and against what you want next. Needing a visa never lowers a score. |
| **Sets the impossible aside** | Jobs that need a visa sponsor they refuse, a language you don't speak, far more years than you have, or pay under your floor go to *Filtered out*, each with its reason. |
| **Prepares the application** | A one-page CV in your own Word design, answers to every form question, a cover letter when asked, and people worth writing to. |
| **Takes any link** | Paste a job you found anywhere and it checks whether it's still open, scores it, and prepares it if you want. |

## What it will never do
- **Apply or send anything for you.** You press Submit and send every message.
- **Invent anything about you.** Every claim in a CV or letter comes from your own CVs. What only you can answer (salary, work permit) is marked for you.
- **Get around sign-ins or bot checks.** If a page can't be read, it asks you to paste the text.
- **Read LinkedIn for you.** You can still paste a LinkedIn job link, or its text.

---

## What you need

| | Why | Cost |
|---|---|---|
| A computer | JobDibs runs on it. Built and tested on **Windows 10 or 11**. Mac and Linux should work from the command line but are untested. | |
| [Node.js](https://nodejs.org) 22 or newer | Runs the job checks and the page | Free |
| [Git](https://git-scm.com/downloads) | Downloads JobDibs and its updates | Free |
| [Claude Code](https://code.claude.com/docs/en/setup) | Scores jobs and writes your applications | Needs a paid Claude plan (Pro or higher). The free plan doesn't include Claude Code |
| Your recent CVs | What every score and application is based on | |
| Your CV as a Word file | The design your tailored CVs keep | |

---

## Install, step by step

The commands below are for **Windows PowerShell** (press Start, type *PowerShell*, open it). After each install, close PowerShell and open a new one so it sees the new program.

**1. Install Node.js.** Download the LTS version from [nodejs.org](https://nodejs.org) and run the installer with its default options. Check it worked:
```powershell
node --version
```
You should see `v22` or higher.

**2. Install Git.** Download it from [git-scm.com](https://git-scm.com/downloads/win) and run the installer with its default options. Check:
```powershell
git --version
```

**3. Install Claude Code.**
```powershell
irm https://claude.ai/install.ps1 | iex
```
Open a new PowerShell and check with `claude --version`. On Mac or Linux, and for other ways to install, see the [official setup page](https://code.claude.com/docs/en/setup).

**4. Download JobDibs.** This makes a `jobdibs` folder inside the folder you're in (usually your user folder):
```powershell
git clone https://github.com/madhurjyabharadwaj/jobdibs.git
cd jobdibs
```

**5. Start Claude inside the JobDibs folder.**
```powershell
claude
```
The first time, it asks you to sign in to your Claude account.

---

## Your first day

In Claude, type:

> let's start today

Because nothing is set up yet, Claude interviews you first. Every answer changes what you see, so it takes about ten minutes.

**Round 1: what to look for**

| It asks | What it changes |
|---|---|
| The roles you want (any title, like *UX Designer* or *Data Engineer*), and close titles you might miss | Which jobs are found |
| Your level: junior, mid-level, senior, lead | Titles at other levels are left out |
| Contracts: permanent, fixed-term, internship, apprenticeship, freelance | Other contracts are left out |
| Only if you chose internships: the roles you'd take one in, and whether end-of-studies and 6-month ones come first | Which internships are found, and their order |
| Places (*Berlin*, *Lisbon, Portugal*, *Netherlands*) and on-site, hybrid or remote | Where it looks, and which ways of working are kept |
| Where you can work without a visa | Never the score. Jobs elsewhere are filtered out only if the posting refuses to sponsor a visa |
| The languages you work in | Jobs that demand another language are filtered out |
| Your years of experience, and how many were full-time | Your level in the score, and jobs asking for far more are filtered out |
| Your currency, lowest pay and target pay | Lower pay is filtered out; pay under your target moves down |
| Industries and companies to avoid | Those jobs are filtered out |
| Companies you'd love to work for | Their jobs move up, and their careers pages are watched |
| When to check for jobs | The twice-daily check |
| Anything that changes your chances (a career change, a gap) | What the score takes into account |

Then it asks for your recent CVs (drag the files into the chat) and merges them into one file it scores against, `me/cv.md`, asking you about anything vague or missing. That file is never sent to anyone. Give it your CV as a Word file too, so tailored CVs keep your design.

Your answers go into a `me` folder next to `app`. Then JobDibs runs its first check, scores the jobs and shows you the best ones.

**Round 2: so applications sound like you.** After your first jobs, and before your first application pack, Claude offers a second round: what you want next (it counts in the score), what to lead with, links to include, facts forms ask for (notice period, right to work), your tone, past applications you liked, where you've already applied, and whether to write to people at the company.

Change any answer later on the page's **Settings** tab, or tell Claude: *"let's update my setup"*.

## Every day after that

**Open the page.** Double-click `Start JobDibs` in the folder and leave its window open. The page is **http://localhost:4317**. Or have it start on its own, with no window, each time you sign in to Windows:
```powershell
powershell -ExecutionPolicy Bypass -File app\autostart.ps1
```
Run the same with `-Off` at the end to undo it. Bookmark the page; it checks for jobs at your times whenever your computer is on.

**Talk to Claude** in the JobDibs folder (`claude`) when you want to act on something:

| Say | What happens |
|---|---|
| `let's start today` | Checks for new jobs, scores them and shows you the best |
| `prepare the second one`, or move a job to **To prepare** on the page | Writes the full application pack |
| `is this a good fit? <link>` | Reads a job from anywhere and scores it |
| `make a pack for <link>` | The same, then writes the pack |
| `I applied to the Spotify one` | Marks it applied, so it leaves your list |
| `also look in Amsterdam`, `add UX Researcher`, `stop showing data analyst roles` | Changes what it looks for, then checks again |

**Have new jobs scored in the background.** When the page checks on its own, it asks Claude to score up to 40 new jobs using your Claude sign-in. If the page says scoring failed because of the sign-in, run `claude`, type `/login`, and sign in again.

**Update JobDibs** from the folder:
```powershell
git pull
```
Your `me` folder is never touched by updates.

---

## Paste any job link

Found a job on LinkedIn, in a newsletter or from a friend? Paste the link into Claude, in the JobDibs folder:

> is this worth applying to? https://…

Claude opens the posting and tells you:
- **whether it's still open**, and when it was posted, if the page says
- **whether you applied to that company before**
- **your score**, what speaks for you and against you, and anything that rules it out
- then, if you want, **the full application pack**

The job joins your list even if it's outside your usual roles or places, so you can follow it on the page. If the page needs a sign-in, Claude asks you to paste the job text instead.

---

## The page, tab by tab

| Tab | What's there |
|---|---|
| **Open** | New matches, best fit first. Fresh ones are marked *New*. Each has *Prepare application* and *Skip*. |
| **To prepare** | Jobs you picked. Claude makes a pack for each one, then you mark it *I applied*. |
| **Applied** | Your applications, newest first. |
| **Skipped** | Jobs you passed on. *Move back* undoes it. |
| **Filtered out** | Jobs set aside with the reason (visa, language, years, pay, way of working, things you avoid). *Prepare anyway* if you disagree. |
| **Companies** | The careers pages being watched. Add any company, and tick *Dream company* to lift its jobs. |
| **Settings** | Your round 1 answers: roles, level, contracts, places, way of working, visa, languages, things to avoid, experience, pay and check times. |

## How the score works

The score, from 1 to 5, is how well you and the job fit: your experience against the posting, and the job against where you want to go.

1. **A first guess** as soon as a job is found, by comparing the posting's skills with your CV.
2. **Claude's reading**, with four marks out of 5:
   - **Work:** have you done this kind of work?
   - **Requirements:** do you meet what they ask for?
   - **Level:** is the seniority right for your years?
   - **Direction:** does the job take you towards what you want next? Until you've said what that is, your list of roles is used.

   The first three make up three quarters of the score, and direction the last quarter. A weak mark for requirements or level holds the whole score down.
3. **Then the order:** fresher jobs and your dream companies move up.

Needing a visa never changes a score, and neither does where the job is.

## What's in an application pack

Each pack goes in its own folder, `me/applications/<date>-<company>-<role>/`:
- **A one-page CV**, a copy of your Word file with the content tuned to the job. Claude checks it really fits on one page.
- **`pack.md`** with:
  - every question in the application form and an answer ready to paste; anything only you can answer is marked **NEEDS YOU**
  - a cover letter, only if the form asks for one
  - **people to write to** (for the best jobs): the recruiter, the hiring manager or a teammate, each with a LinkedIn note under 300 characters, a short email, and an order to send them in

Work emails need a people database connected to Claude, such as Apollo. Without one, you still get the names and messages. JobDibs never looks up personal emails or phone numbers.

---

## Your data

Everything about you lives in the `me` folder: your settings, CVs, job list and applications. It stays on your computer, and the `.gitignore` file keeps it out of git, so it can't be uploaded by mistake.

What does leave your computer:
- **Requests to job sites and careers pages**, to read postings, like a browser would.
- **Your CV and job postings to Claude**, when it scores jobs and writes packs, under your own Claude account.

## Questions

**Is it free?** JobDibs is. Claude Code needs a paid Claude plan. A people database for work emails is optional.

**Can I use it outside France?** Yes. Pick any cities or countries. Welcome to the Jungle has the most jobs in France and nearby countries; elsewhere, add the companies you like under **Companies**, or paste links.

**Why didn't a job show up?** It may be older than 30 days, outside your roles or places, under *Filtered out*, or on a site JobDibs doesn't read. Paste its link and it joins the list.

**The page doesn't open.** JobDibs only runs while it's started. Double-click `Start JobDibs`, or set it to start with Windows (above).

**Does it work on Mac or Linux?** It should, but it's untested there. Run `node app/server.mjs --open` from the folder instead of `Start JobDibs`. Starting with the computer is Windows-only for now.

## Folders
```
jobdibs/
├── Start JobDibs.cmd   double-click to open the page
├── app/                the product (run `npm test` inside it to check it)
├── docs/               the website
└── me/                 your own data: made on your computer, never uploaded
```

## Licence
MIT, see [LICENSE](LICENSE). Made by [Madhurjya Bharadwaj](https://github.com/madhurjyabharadwaj).
