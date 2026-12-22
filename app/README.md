# JobDibs

Finds jobs that match you soon after they are posted, on company career pages and Welcome to the Jungle, and ranks them by fit and freshness. It runs on your own computer.

**Start:** open `Start JobDibs` and leave its window open. The page is http://localhost:4317. Or open the folder in Claude and say "let's start today".

**Start with Windows:** run `app/autostart.ps1` once in PowerShell. JobDibs then starts without a window each time you sign in. `app/autostart.ps1 -Off` undoes it.

## How it works
1. At your check times (or as soon as it's next open) it searches Welcome to the Jungle for your roles in your countries, and reads each watched company's careers page.
2. Simple rules drop senior roles, internships and places you didn't ask for. Jobs that demand a language you don't speak, too many years, pay under your floor, or refuse to sponsor a visa you need go to "Filtered out" with the reason.
3. Each job gets a score for how well you and it fit: a first guess from comparing words with your CV, then Claude's reading of the posting, in chat or on its own after `claude auth login`. It marks the work you've done, the requirements you meet, your level, and how well the job matches what you want next. Visas and places never count.
4. When a job links to the employer's own careers page, that page is watched from then on.

## Folders
- `app`: the product. `npm test` runs the checks.
- `me`: yours, next to `app` and never inside it. Settings, CV, applications and the job list. Change what it looks for on the Settings page.

`vendor/career-ops` holds MIT-licensed connectors from career-ops.
