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

If you re-record the fixture, the fixture tests' expected numbers move with your real data; update them deliberately.

## Going live

The workflow only renders on the `redesign` branch while it is being developed. When merging to `main`, change both places in `.github/workflows/render.yml`:

- `push.branches: [redesign]` → `[main]`
- `if: github.ref_name == 'redesign'` → `'main'`

The 6-hourly schedule only runs from the default branch, so it starts once the workflow is on `main`.

## Credits

See `NOTICE.md` for the MIT-licensed projects whose logic is ported, and the font licenses in `fonts/`.
