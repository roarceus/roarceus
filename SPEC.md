# github-cluster: animated profile README

Spec for rebuilding the GitHub profile README of **roarceus** as an animated "cluster map": nodes drawn as 3D server racks, live data flowing through cables, and stats panels that update themselves from the GitHub API.

The visual source of truth is `design/reference.html`. Open it in a browser. Match its colors, type, spacing, 3D faces and animation timing. Where this spec and the reference disagree on looks, the reference wins. Where they disagree on data or behavior, this spec wins.

## 1. Goal and constraints

- **Repo.** Everything lives in the existing profile repo `roarceus/roarceus`. Build on a branch named `redesign`. Do not touch `main` until the owner approves.
- **Images only.** GitHub READMEs render images, not HTML/CSS/JS. All custom visuals are SVG files committed to `assets/`, drawn by a TypeScript generator.
- **Automatic.** A scheduled GitHub Action runs the generator every hour (and on demand and on push to the config), then commits changed SVGs.
- **No server.** Do not use any external service at render time. The old self-hosted Vercel cards (trophy, readme-stats, streak, activity graph) are replaced.
- **Config-driven.** Nothing about the user is hard-coded in the generator. Username and every hand-written string come from `profile.config.yaml`. Another user could fork this and only edit the config.
- **Animation.** Only CSS animations and SMIL inside the SVG. No JavaScript (GitHub strips it). Every animation stops under `@media (prefers-reduced-motion: reduce)`, which leaves a complete still frame.
- **Fonts.** SVGs shown as README images cannot load web fonts. Subset Inter (400/600/700) and JetBrains Mono (400/700) to the glyphs actually used and embed them as base64 `@font-face` in each SVG. Both fonts are OFL, which allows embedding.
- **Theme.** The SVG paints its own dark background, so it looks identical in GitHub light and dark mode.
- **Accessibility.** Every `<img>` in the README gets real alt text describing the content, including the key numbers.

## 2. Repo layout

```
roarceus/roarceus
├── README.md                  # thin: the cluster slices + view counter, written by the generator from a template
├── profile.config.yaml        # everything hand-edited
├── assets/                    # generated SVGs (committed by the Action)
├── images/                    # existing: hand-wave.gif, programming.gif, askTrace-logo.png
├── design/reference.html      # design reference (this handoff)
├── scripts/
│   ├── generate.ts            # entry: fetch → compute → render → write
│   ├── github/                # GraphQL client + queries
│   ├── compute/               # stats, grade, streaks, languages, trophies
│   ├── render/                # one module per panel + shared frame, faces, wires, fonts
│   └── preview.ts             # renders all SVGs from fixtures, no network
├── fixtures/                  # recorded API responses for tests and preview
├── tests/                     # unit tests for every compute/ module
├── NOTICE.md                  # credits for ported MIT logic (section 9)
└── .github/workflows/render.yml
```

Use Node 22+ and TypeScript, with pnpm or npm (owner's choice). Keep runtime dependencies minimal: a YAML parser, a font subsetter, and nothing for SVG (template strings are fine). The owner develops on Windows with PowerShell, so scripts must run there too (no bash-only npm scripts).

## 3. Page structure

The README shows the cluster as one picture, followed by an invisible view counter. GitHub does not make links inside an image clickable, so the cluster is cut into horizontal slices, each its own SVG, stacked in the README. A slice can be wrapped in one link. There is no separate link row.

| Order | Slice | File | Link |
|---|---|---|---|
| 1 | Header | `assets/cluster-01-header.svg` | none |
| 2 | Control plane | `assets/cluster-02-control-plane.svg` | the first about row with a `url` (section 4): portfolio |
| 3 | Racks | `assets/cluster-03-racks.svg` | none |
| 4 | Featured | `assets/cluster-04-featured.svg` | `featured.url` |
| 5 | Metrics-server and hpa | `assets/cluster-05-metrics.svg` | none |
| 6 | Languages and node conditions | `assets/cluster-06-languages.svg` | none |
| 7 | Ingress title | `assets/cluster-07-ingress.svg` | none |
| 8… | One per entry in `links`, in config order: that route's row | `assets/cluster-NN-route-<route>.svg` | the link's `url` |
| last | Bottom of the ingress panel and the cluster | `assets/cluster-NN-footer.svg` | none |
| after | View counter: komarev's invisible `style=pixel` image, 1×1 and floated like the slices | external | none |

**Requests served.** The ingress panel shows the profile view count as "requests served: N" under the port LEDs, as in the reference. Komarev counts a view only for requests from GitHub's image proxy (user agent `github-camo`), so every profile view is counted as it happens by the pixel, and the generator reads the exact total (no `abbreviated`) without adding one. The panel's number is as fresh as the last render (an hour at most). If komarev can't be reached, the run uses the count the README was last rendered with (read back from the ingress slice's alt text) and goes on; on a first run with no earlier count the line is left out. The line sits level with the last route row, so it falls inside that row's slice and its link.

**How the slices are built.** Every slice is a viewBox crop of the same drawing. It contains the pieces that overlap its band, the full-height background (so the rounded corners land on the first and last slices only), and a font subset of only the glyphs it uses. Cuts fall in the gaps just above each panel's top face, and halfway between ingress rows. A layout check fails the run if the bands do not tile the full height with whole-pixel, gap-free cuts.

**Stacking on GitHub.** The images are written with no whitespace between them, each `width="100%" align="left"`. `align="left"` floats them: inline images would each sit in a line box at least one line-height tall, which opens gaps under the short route slices (large ones on phones). GitHub keeps the attribute and its README box clears floats. Known limit: when the cluster is scaled far down (phones), slice edges land between device pixels and faint hairlines can show at the cuts. GitHub strips CSS, so they cannot be overlapped away.

**Size budget.** Keep all slices together under about 2 MB. The coding GIF is embedded as base64, once, in the control-plane slice only (the heartbeat glow around the control plane is a separate piece, so neighbouring slices get the glow without the GIF). If it pushes past the budget, downscale it, re-encode it, or replace it with a still frame, and report which. Note that animated GIFs inside SVG animate in Chromium and Firefox but may be still in some browsers.

**Width.** The viewBox is 846 px wide, which matches GitHub's README column on desktop. The README uses `width="100%"` so it scales down on mobile.

## 4. profile.config.yaml

Hand-written content. The generator reads it, validates it (fail with a clear message on missing keys), and never writes it.

```yaml
username: roarceus
context: sohan-patil                 # shown in "kubectl config current-context <context>"
timezone: America/Los_Angeles        # IANA zone; decides which calendar date is "today" (section 6.2)
greeting: "Hi, I’m Sohan"
tagline: "DevOps & cloud engineer · full-stack developer · CKA certified"

images:
  wave: images/hand-wave.gif
  coding: images/programming.gif

about:                               # control-plane › configmap/about
  headline: "I build cloud infra and the apps that run on it."
  status: "Ready · open to roles"    # optional; the part before the first " · " is drawn green, after a dot
  rows:                              # each row: label + text (optional url, note) or label + tags
    - { label: portfolio, text: sohanpatil.dev, url: "https://sohanpatil.dev", note: "runs as a cluster" }
    - { label: learning,  tags: [Go, Rust, Kubernetes, CKAD] }
    - { label: off-duty,  tags: ["Rubik’s", Legos, Balisongs] }

racks:                               # worker nodes, drawn in this order, 3 per row
  - { name: languages,    pods: [TypeScript, JavaScript, Python, Go] }
  - { name: cloud-devops, pods: [AWS, GCP, Docker, Kubernetes, Terraform, Jenkins, GitHub Actions, Bash, Linux] }
  - { name: backend,      pods: [Node.js, Express, FastAPI] }
  - { name: frontend,     pods: [React, HTML, CSS, Sass, Bootstrap] }
  - { name: databases,    pods: [PostgreSQL, MySQL, MongoDB, Redis] }
  - { name: tools,        pods: [Git, GitHub, Jest, Postman, Figma, Framer] }

featured:
  name: askTRACE Insight Platform
  deployment: asktrace               # shown as deployment.apps/<deployment>, replicas <deployment>-0..2
  url: https://github.com/trace-survey-analysis
  description: "AI-powered analysis of TRACE course surveys, helping students understand course feedback."
  logo: images/askTrace-logo.png

links:                               # ingress routes; each route row is its own clickable slice
  - { route: linkedin,  label: LinkedIn,  url: "https://www.linkedin.com/in/sohanpatil98" }
  - { route: email,     label: Email,     url: "mailto:sohan.patil98@gmail.com" }
  - { route: portfolio, label: Portfolio, url: "https://sohanpatil.dev" }
  - { route: resume,    label: Resume,    url: "https://drive.google.com/file/d/1g7NwabroI1MPd4lSPlHwTmbTPJipzKUD/view?usp=drive_link" }

stats:
  count_private: true                # include private contributions (needs the PAT, section 8)

languages:
  hide: [html, java, css, scss, php] # case-insensitive
  size_weight: 0.3
  count_weight: 0.7
  count: 8

trophies:
  show: earned                       # only earned trophies, in the order of section 6.5
```

The control plane's `configmap/about` shows a headline (Inter 21 px/600, wrapped), an optional status line (a green dot, then the part before the first " · " in green and the rest muted) and label rows. A row's label sits in a 96 px mono column; its value is either text (16 px; peach if the row has a `url`, followed by a muted " · note") or tags drawn like small pods, which wrap to another line if they run out of room. A row needs exactly one of `text` or `tags`, and only a text row may have `url` or `note`; anything else fails validation. The first row with a `url` becomes the control-plane slice's link; one slice carries one link, so a second `url` would be drawn peach but not clickable. The about content should not repeat the header's tagline. Nothing inside the cluster is underlined. The featured project name and the ingress route labels also keep the peach accent, without underlines.

The coding GIF sits in a 220×220 square slot showing the whole frame (`preserveAspectRatio="xMidYMid meet"`); `npm run prep-images` sizes it to fit.

Racks layout: racks are placed in config order, 3 per row, left to right, as in the reference. The owner controls placement by reordering `racks`. Pods sit two per row inside a rack. If a pod label is too long for its slot, shrink its font to a 9.5 px floor, then truncate with an ellipsis.

## 5. Data: GitHub GraphQL

Use `https://api.github.com/graphql` with the token from `GH_PROFILE_TOKEN`. Batch the queries, retry rate-limit errors with backoff, and fail the run (without committing) if any required field is missing. Never commit partial or zeroed numbers.

Fetch:

- **User:** `createdAt`, `followers.totalCount`, `organizations.totalCount`, `pullRequests.totalCount`, `openIssues: issues(states: OPEN).totalCount`, `closedIssues: issues(states: CLOSED).totalCount`, `repositoriesContributedTo(first: 1, contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY]).totalCount`.
- **Last-year contributions:** `contributionsCollection { totalCommitContributions restrictedContributionsCount totalPullRequestReviewContributions }`.
- **Owned repos:** `repositories(ownerAffiliations: OWNER, isFork: false, first: 100)`, paginated, each with `name stargazerCount createdAt languages(first: 10, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name color } } }`. Also fetch `repositories(ownerAffiliations: OWNER).totalCount` (forks included) for the Repositories trophy.
- **Contribution calendar, every year:** for each calendar year from the year of `createdAt` to now, `contributionsCollection(from:, to:) { contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } }`. Merge the days into one ordered map and drop future dates.

## 6. Compute

Put each of these in its own module under `scripts/compute/` with unit tests against fixtures.

### 6.1 Metrics panel

| Label | Value |
|---|---|
| contributions | sum of every year's `totalContributions`, formatted `2,052` |
| current streak | section 6.2, formatted `25d` |
| longest streak | section 6.2, formatted `131d` |
| commits (1y) | `totalCommitContributions` + (`restrictedContributionsCount` if `count_private`), shown as `1k` above 999 |
| pull requests | `pullRequests.totalCount` |
| issues | open + closed issues |
| stars | sum of `stargazerCount` over owned repos |
| external repos | `repositoriesContributedTo.totalCount`: other people's repos contributed to in the last year (GitHub excludes your own). The reference's label "contributed to" read as unfinished. |
| grade | section 6.3 |

### 6.2 Streaks (ported from github-readme-streak-stats)

Walk the merged daily map in date order. A day with `count > 0` extends the current streak (set its start on the first day). Update the longest streak whenever the current one exceeds it. A zero day resets the current streak, **except today**: if today has no contributions yet, the streak stays alive. Use the calendar dates exactly as the GitHub API returns them; do not re-bucket them into UTC or any other zone. "Today" (for the grace day, the hpa window and dropping future dates) is the current date in the config's `timezone`. The hpa caption reads "streak <start> to <end>, longest <start> to <end>" with lowercase month abbreviations.

### 6.3 Grade (ported from github-readme-stats `calculateRank`)

```
exponential_cdf(x) = 1 - 2^(-x)
log_normal_cdf(x)  = x / (1 + x)

rank = 1 - ( 2*exponential_cdf(commits/250)
           + 3*exponential_cdf(prs/50)
           + 1*exponential_cdf(issues/25)
           + 1*exponential_cdf(reviews/2)
           + 4*log_normal_cdf(stars/50)
           + 1*log_normal_cdf(followers/10) ) / 12

thresholds = [1, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100]
levels     = ["S", "A+", "A", "A-", "B+", "B", "B-", "C+", "C"]
grade      = levels[first index where rank*100 <= threshold]
```

Inputs: commits = commits (1y) as in section 6.1, prs = total PRs, issues = open + closed, reviews = `totalPullRequestReviewContributions`, stars = summed stars, followers = followers. The owner's current card shows **A-**; the fixture test should reproduce it.

### 6.4 Languages (ported from github-readme-stats top-langs)

Across owned non-fork repos, sum the bytes per language and count how many repos use it. Score each language as `size^size_weight * count^count_weight` (0.3 / 0.7 from the config). Drop the hidden languages, sort by score, and keep the top `count`. Bar widths and percentages are each language's score divided by the total of the kept scores. Show percentages to one decimal. Language names are lowercase in the panel.

### 6.5 Trophies (ported from ryo-ma/github-profile-trophy)

There are nine ranked trophies, each on an 8-step ladder. A trophy is earned at the highest rank whose threshold the score meets.

| Trophy | Score | C | B | A | AA | AAA | S | SS | SSS |
|---|---|---|---|---|---|---|---|---|---|
| Stars | summed stars | 1 | 10 | 30 | 50 | 100 | 200 | 700 | 2000 |
| Commits | commits (1y) incl. restricted | 1 | 10 | 100 | 200 | 500 | 1000 | 2000 | 4000 |
| Followers | followers | 1 | 10 | 20 | 50 | 100 | 200 | 400 | 1000 |
| Issues | open + closed | 1 | 10 | 20 | 50 | 100 | 200 | 500 | 1000 |
| PullRequest | total PRs | 1 | 10 | 20 | 50 | 100 | 200 | 500 | 1000 |
| Repositories | owned repos incl. forks | 1 | 10 | 20 | 30 | 35 | 40 | 45 | 50 |
| Reviews | review contributions (1y) | 1 | 3 | 8 | 20 | 30 | 45 | 57 | 70 |
| Experience | floor(days since earliest repo ÷ 100) | 2 | 6 | 11 | 18 | 28 | 40 | 55 | 70 |

Title per rank (C → SSS):

- **Stars:** First Star, Middle Star, You are a Star, High Star, Super Star, Stargazer, High Stargazer, Super Stargazer
- **Commits:** First Commit, Middle Committer, High Committer, Hyper Committer, Ultra Committer, Super Committer, Deep Committer, God Committer
- **Followers:** First Friend, Many Friends, Dynamic User, Active User, Famous User, Hyper Celebrity, Ultra Celebrity, Super Celebrity
- **Issues:** First Issue, Middle Issuer, High Issuer, Hyper Issuer, Ultra Issuer, Super Issuer, Deep Issuer, God Issuer
- **PullRequest:** First Pull, Middle Puller, High Puller, Hyper Puller, Ultra Puller, Super Puller, Deep Puller, God Puller
- **Repositories:** First Repository, Middle Repo Creator, High Repo Creator, Hyper Repo Creator, Ultra Repo Creator, Super Repo Creator, Deep Repo Creator, God Repo Creator
- **Reviews:** New Reviewer, Intermediate Reviewer, Active Reviewer, Hyper Reviewer, Ultra Reviewer, Super Reviewer, Deep Reviewer, God Reviewer
- **Experience:** Newbie, Junior Dev, Intermediate Dev, Experienced Dev, Expert Dev, Master Dev, Grandmaster, Seasoned Veteran

Secret trophies, each either earned (rank `SECRET`) or not:

| Trophy | Earned when | Title |
|---|---|---|
| MultiLanguage | 10+ distinct languages across the top 50 owned repos by stars (top 2 languages per repo) | Rainbow Lang User |
| LongTimeUser | 10+ whole years since the earliest repo | Village Elder |
| AllSuperRank | all of Stars, Commits, Followers, Issues, PullRequest, Repositories, Reviews are S, SS or SSS | S Rank Hacker |
| AncientUser | earliest repo created in or before 2010 | Ancient User |
| OGUser | earliest repo created in or before 2008 | OG User |
| Joined2020 | earliest repo created in 2020 | Everything started... |
| Organizations | 3+ organizations | Jack of all Trades |

"Earliest repo" means the earlier of the account's `createdAt` and the oldest owned repo's `createdAt`, as in the original.

**Display:** show only earned trophies, in this order: MultiLanguage, LongTimeUser, AllSuperRank, AncientUser, OGUser, Joined2020, Organizations, then Commits, PullRequest, Issues, Repositories, Experience, Reviews, Stars, Followers. Within the ranked ones, keep that fixed order (do not sort by rank), so the board doesn't reshuffle between runs.

Expected today (fixture test): MultiLanguage SECRET, LongTimeUser SECRET, Commits S, PullRequest S, Issues AAA, Repositories AAA, Experience AAA, Reviews A, Stars B, Followers C.

**LED colors:** SECRET is purple `#bbaeff` with a soft glow. S, SS and SSS are ember `#ff8a4c` with a pulsing glow. A, AA and AAA are green `#62d977`. B is amber `#f2c14b`. C is muted `#a9bfc6`. The rank label text uses the same color. The panel must grow in height when more trophies are earned; never clip it.

### 6.6 hpa chart

The last 30 days of the merged calendar, including today. Day 1 sits at the left edge and today at the right. The 30-day max has a floor of 1 so an empty month still draws.

Axes (the owner asked for a readable scale):
- **y:** contributions per day, labelled on the left at round steps (1, 2, 2.5 or 5 × 10^n, never below 1) so about four intervals cover the max; the chart is drawn to the top tick, so max 87 gives 0, 25, 50, 75, 100 and the 87 day reaches 87. A grid line per tick.
- **x:** a short tick per day. Day-of-month numbers only (no month names, so each number sits centred under its day) under the first and last day, with the ones between spread as evenly as the days allow at about one per 5 days (30 days: 19, 24, 29, 4, 8, 13, 18). Today's number is in the brighter text color. A grid line per labelled day.
- These replace the reference's "nov 19 · scaled with demand · today" caption row; the streak caption stays below.

## 7. Render

Build these from shared helpers: `frame()` (panel with the 3D top and side faces exactly as in the reference), `tab()`, `wire()` (vertical cable with flowing dashes and a packet), `hwire()`, `rack()`.

**Cable alignment:** every cable that crosses from one panel into the next must share one x coordinate on both sides. Compute positions from a single layout object instead of each panel's own width. The reference once had the control-plane drop and the racks' cable trunk 12 px apart, so add a check that every wire endpoint meets its neighbor.

**Palette:**

| Token | Value |
|---|---|
| page panel | `#07131b`, dot grid `#10262f` every 18 px |
| box face | `#0d1f28` |
| top face | `#1a3d4a` |
| side face | `#08161d` |
| border | `#2b4c59` |
| pod | `#13303c`, pod border `#2b4c59` |
| text | `#eef5f6` |
| muted | `#a9bfc6` |
| accent (ember) | `#ff8a4c` |
| link and chart line | `#ffb48f` |
| running green | `#62d977` |
| language bars | `#55d3a8` |
| cable | `#3d6372` |
| floor | `#10262f` |

**Type:**

- **Inter:** headings and prose.
- **JetBrains Mono:** labels, pods, tabs and all kubectl text.
- **Sizes:** greeting 48 px/700, tagline 17 px, panel text 15 px, mono labels 11–13 px, rack pod labels 10.5 px.

**Panels and motion:** match the reference for each. In this table, "once" means it runs on image load and "loop" means infinite.

| Panel | Motion |
|---|---|
| Header | once: command types (steps per character); greeting reveals with ember caret; tagline fades in |
| Control plane (ember border) | loop: border heartbeat glow 3.2 s; red "kube-scheduler: live" dot blinks |
| Racks | loop: packets travel the cables from control plane to each rack, back row via cables threaded between front racks; dashes flow on every cable; pod LEDs flicker on staggered offsets; scanner segment sweeps each rack's ember strip |
| Wires between panels | loop: dashes plus packets, labelled *rollout*, *metrics scrape*, *egress*; horizontal arrow metrics → hpa |
| Featured | once: three replicas flip from yellow `ContainerCreating` to green `Running` at 2.2 s, 3.1 s, 4.0 s, with instant swaps (no overlap) |
| metrics-server | loop: "scraping nodes every 1h" light blinks; faint scan line sweeps. Once: numbers flicker on in sequence. Note the reference says 30m; it must say the real Action interval. |
| hpa | once: line draws itself (`pathLength=1`), area fades in. Loop: sweep bar crosses; ping ring on today's point |
| Languages | once: bars grow from zero, staggered. Loop: tip heads blink |
| Node conditions | once: power-on test lights LEDs top to bottom. Loop: glows on SECRET and S-tier |
| Ingress | loop: packets flow along each route; port LEDs blink. "requests served: N" is static text (section 3) |

**Reduced motion:** a still frame where everything is in its final state. All replicas Running, chart fully drawn, bars full, every LED lit, no packets.

**Alt text, per slice:** generated from data, so the slices read in order give the whole cluster. For example, the metrics slice: "2,054 contributions, 25-day streak (longest 131), 1,049 commits in the last year, 231 pull requests, …, grade A-." Linked slices say where they go ("Opens portfolio."). The footer slice carries no content and is `aria-hidden`.

## 8. GitHub Action

`.github/workflows/render.yml`:

- **Triggers:** `schedule` (`7 * * * *`: hourly at :07; originally every 6 hours, then briefly :00. GitHub drops and delays many scheduled runs at :00, its busiest minute, so the run sits a few minutes after it for reliability. GitHub still treats schedules as best-effort), `workflow_dispatch`, and `push` to `profile.config.yaml`, `scripts/**` or `images/**`.
- **Small refreshes:** every font subset that draws any digit also includes all ten digits and `,` `.` `%`, so a changed number leaves the embedded fonts byte-identical and a refresh commit differs from the last only in the numbers' text.
- **Concurrency:** use a concurrency group and cancel in-progress runs.
- **Permissions:** `contents: write`.
- **Steps:** checkout → setup Node 22 → install → `generate` with `GH_PROFILE_TOKEN: ${{ secrets.GH_PROFILE_TOKEN }}` → commit `assets/` and `README.md` only if changed, as `github-actions[bot]`, message `chore(profile): refresh cluster [skip ci]`.
- **Branch:** while developing, the workflow ran on `redesign` only. From the merge on, it runs on `main` only (push trigger and job condition both).
- **Commits:** bot commits do not count toward the owner's contribution graph or streak.

**Token setup** (document this in the repo README for the owner): create a classic personal access token with the `read:user` scope and store it as the repo secret `GH_PROFILE_TOKEN`. If `restrictedContributionsCount` comes back 0 while private contributions are enabled, add the `repo` scope. Optionally add `read:org` so `organizations.totalCount` includes private org memberships (it affects the Organizations trophy). The built-in `GITHUB_TOKEN` cannot see private contributions.

## 9. Credits (NOTICE.md)

Logic is ported from these MIT-licensed projects. Keep their copyright lines:

- ryo-ma/github-profile-trophy: trophy rules and titles. Copyright (c) 2020 ryo-ma.
- anuraghazra/github-readme-stats: rank formula and language weighting.
- DenverCoder1/github-readme-streak-stats: streak rules.

## 10. Build order

1. **Scaffold.** Config loader and validation, GraphQL client, fixture recording (`--record` saves raw responses to `fixtures/`).
2. **Compute modules with tests.** The fixture tests must reproduce today's card values: grade A-, the trophy list in 6.5, and the streaks. Languages follow the formula in 6.4 with true per-language repo counts. The old card's order (TypeScript, Python, JavaScript, …) came from a shared-counter bug in github-readme-stats and is intentionally not reproduced; the owner approved this.
3. **Shared render helpers and the font subsetting pipeline.**
4. **Panels one at a time,** checking each against `design/reference.html` by rendering both side by side in a browser.
5. **README template and the cluster slices with their links** (section 3).
6. **The Action,** first on `redesign` with `workflow_dispatch`.
7. **Size, light mode and mobile check.** Open the branch README on github.com in light mode, in dark mode, and at phone width. Look for seams between slices. Report the total size of the slices.

## 11. Definition of done

- `npm run generate` (or pnpm) works locally on Windows with a token, and `npm run preview` works with no network.
- All compute tests pass, and the fixture values match the owner's current cards.
- The branch README on github.com matches the reference in light and dark mode, animations play, and reduced motion shows the still frame.
- The Action runs green on `redesign`, commits only when numbers change, and never commits on a failed fetch.
- `profile.config.yaml` is the only file the owner needs to edit to change content.
- Nothing is merged to `main` without the owner's go-ahead.
