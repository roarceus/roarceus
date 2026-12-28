# Profile cluster: setup and maintenance

`README.md` is generated. Edit `profile.config.yaml` for content and `README.template.md` for layout. The GitHub Action re-renders every 6 hours and commits `assets/` and `README.md` when they change.

## Token

The generator reads the GitHub GraphQL API with a classic personal access token.

1. GitHub → Settings → Developer settings → Personal access tokens → **Tokens (classic)** → Generate new token (classic).
2. Scopes:
   - `read:user`: required.
   - `repo`: only if private contributions should count and `restrictedContributionsCount` comes back 0 while "Private contributions" is on in your contribution settings.
   - `read:org`: optional. Lets `organizations` include private org memberships (affects the Organizations trophy).
3. Add it to this repo: Settings → Secrets and variables → Actions → New repository secret, named `GH_PROFILE_TOKEN`.
4. For local runs, put it in `.env.local` (gitignored, never commit it):

   ```
   GH_PROFILE_TOKEN=ghp_...
   ```

The built-in `GITHUB_TOKEN` cannot see private contributions, so it isn't used for fetching. When the token expires, the Action fails without committing; generate a new one and update the secret.

## Commands (PowerShell or any shell)

| Command | What it does |
|---|---|
| `npm ci` | Install dependencies (Node 22+). |
| `npm run generate` | Fetch live data, write `assets/*.svg` and `README.md`. Needs the token. |
| `npm run record` | Same, and save the raw API responses to `fixtures/github.json`. |
| `npm run preview` | Render from the fixture with no network into `preview/` (open `preview/README.md` in a Markdown preview to see the stacked slices). |
| `npm test` | Unit and fixture tests. |
| `npm run prep-images` | Downscale `images/` sources into `images/optimized/` (keeps the cluster slices under 2 MB together). |

**Views ("requests served").** The README loads komarev's invisible counter pixel, which counts each profile view. Each render reads the total and draws it in the ingress panel, so the number there is at most an hour old. Reading never adds a view. If komarev is down, the run keeps the last count. `npm run preview` shows the count from the committed `README.md`.

If you re-record the fixture, the fixture tests' expected numbers move with your real data; update them deliberately.

## When it runs

The workflow renders on `main` only: every 6 hours at :07 on a schedule (00:07, 06:07, 12:07 and 18:07 UTC, off the busy top of the hour; GitHub may still start it a few minutes late), by hand from the Actions tab ("Run workflow"), and on pushes to `main` that change the config, template, scripts, images or the workflow itself. Runs on any other branch are skipped, so they never commit there.

To try changes on a branch first, run `npm run preview` (no token, no network) or `npm run generate` locally, and look at `README.md` on the branch after pushing.

## Credits

See `NOTICE.md` for the MIT-licensed projects whose logic is ported, and the font licenses in `fonts/`.
