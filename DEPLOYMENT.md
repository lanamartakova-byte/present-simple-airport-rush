# Airport Rush candidate and publication

Repository: `lanamartakova-byte/present-simple-airport-rush`, branch `main`, remote `origin`.
Permanent URL: https://svetlish.ru/present-simple-airport-rush/
Keep the existing custom domain and Pages integration. No GitVerse or authentication changes.

## Local owner preview

Candidate: `eecf7906e301f6e2`, directory `preview-final/`.
Preview: http://127.0.0.1:8765/ (loopback only; server must remain running).
To restart: `python3 -m http.server 8765 --bind 127.0.0.1 --directory preview-final`.
The build and previews are ignored by Git. They are not publication repositories.

Run the focused dependency-free simulations with `node scripts/test-reliability.cjs`.
These test logic, not browser rendering, audio or device input.

## Build and compatibility architecture

`python3 scripts/prepare_pages.py` builds `_site` for the existing GitHub Actions workflow.
For another local candidate use `--output preview-NAME`. Output must be a fresh subdirectory;
the script refuses to erase an existing directory.

The stable shell fetches `release.json` and the selected entry, each with a 12-second deadline
covering response-body reading, up to three attempts, and manual Retry. The entry validates
the release marker. An independent ES5 watchdog provides feedback if critical game scripts
or styles fail. Successful startup has no artificial waiting period.

Current runtime HTML/CSS/JS live under `releases/RELEASE/`; assets are SHA-256-addressed
under `objects/`. A generated map covers dynamic baggage and traveler URLs. CSS artwork
selectors are rewritten to match the actual image URLs. Runtime URLs are independent of
customer query strings. The public iframe URL does not change.

The root `game.html` is a current-entry alias for actual pre-migration cached shells, which
ignore the manifest's new `entry` field. Root `js/`, `css/`, and `assets/` preserve the exact
published baseline dependencies from Git commit `281276da8323963ee365dc32f78bbe80416c5bcf`.
Its original game HTML is archived as `legacy-game-ad6d6edd2934fcf8.html`; an isolated release
entry is also provided. A cached baseline game document can continue using its old root files.

The builder requires full Git history (`fetch-depth: 0`). It preserves the baseline and all
subsequent committed releases plus the working candidate, deduplicating asset content.
This deliberately retains longer than 30 days rather than guessing retirement dates.
`retained-releases.json` records the release/source mapping. The entire output, including
current/shared data, is conservatively checked against 200 MiB. A conflict fails the build;
no supported dependency is silently pruned. Preserve this transformation when maintaining
the builder: changing how an existing release is generated would violate immutable paths.

Legacy limitation: older pre-migration releases share mutable root paths and query strings.
Those paths cannot represent several historical contents simultaneously. The actually
published baseline is recovered exactly; pre-baseline releases, retired over 30 days ago,
are not supported. Old cached code retains its historical behavior until it returns through
the loader. No cache-clearing requirement or service worker is introduced.

Displayed critical image elements are decoded with deadlines; CSS backgrounds are checked
against their resolved URLs. Queue slots settle even after stalled requests or decodes.
Two attempts precede manual Retry, which keeps scene variables, answers, lives and rewards.
Only the chosen scene loads; HOME no longer preloads the other games. Audio remains optional.
Background update checks have 8-second deadlines and two recovery attempts. Updates apply
only at visible HOME, with a session/URL marker preventing repeated reloads for one target.
The existing in-memory progress model is preserved; closing/reloading still ends that session.

## Browser and iframe support

Target current Chrome, Edge, Firefox and Safari. Essential stage/HUD aspect-ratio fallbacks
and scene attributes avoid a dependency on CSS `:has`. The shell no longer defaults to zero
scale. Runtime still needs modern JavaScript, Web Animations, CSS variables and native dialog;
older WebViews are not promised playable support. The independent loader/watchdog reports
startup failure. Cross-browser rendering and native dialog behavior still need owner checks.

Use the existing Genially iframe with a 16:9 area:

```html
<iframe src="https://svetlish.ru/present-simple-airport-rush/"
  width="100%" height="100%" style="border:0;width:100%;height:100%"
  allow="autoplay; fullscreen" allowfullscreen></iframe>
```

Allow scripts and same-origin content if sandboxed. Sound requires interaction inside the
iframe; keyboard focus must be inside it. The game never accesses the parent document.

## Verification and performance

Code simulations pass: failed/stalled/body-stalled startup, temporary failure recovery,
image queue slot release, displayed-instance decode, stalled decode, manual Retry, all
20+20+15 tasks, representative incorrect-answer lives, every gate task mode, both continuation
buttons and final boarding. Update simulations cover temporary/stalled manifest checks,
active-game protection, a single reload per target, and the actual previous published shell
loading the candidate through root game.html after a temporary manifest failure.

Question/answer data and source artwork/audio are unchanged. Baseline representative JS/CSS,
HOME and archived game HTML were compared byte-for-byte with the live site. All 150 generated
current/retained files returned HTTP 200 on the local server; immutable object hashes matched.
Generated gameplay scripts passed syntax checks. No live site was changed.

A three-run local HTTP request-graph comparison used the same six-worker client, cold logical
resource set, and baseline/candidate HOME dependencies. It is not a browser benchmark:

| HOME startup graph | Requests | Transferred bytes | Three elapsed samples |
| --- | ---: | ---: | --- |
| Published baseline | 19 | 3,540,787 | 11.3 / 7.6 / 7.5 ms |
| Candidate | 20 | 1,849,526 | 7.1 / 6.9 / 7.1 ms |

The candidate adds recovery scripts but avoids the old shell's separately addressed HOME
image. These numbers exclude browser rendering, connection caching, and baseline background
scene preloads. They demonstrate graph/transfer differences only; time until truly usable,
real network behavior and rendered performance could not be measured without browser access.

Browser access failed during the audit and was not retried. Actual image visibility, animation
reuse, mouse/keyboard/touch, drag interactions, audio, mobile keyboard, CSS fallback rendering,
complete real-browser play and the actual Genially embed require manual preview verification.
No universal browser compatibility or browser-test pass is claimed.

## Publication — only after explicit owner approval

1. Review the local preview and affected diff. Confirm all three games, audio, completion and
   the actual Genially integration. Do not publish until the owner explicitly approves.
2. In this existing repository, stage only `.gitignore`, `.github/workflows/pages.yml`,
   `DEPLOYMENT.md`, `index.html`, `css/styles.css`, `css/security.css`, `css/questions.css`,
   `js/app.js`, `js/audio.js`, `js/checkin.js`, `js/security.js`, `js/questions.js`,
   `js/deployment-refresh.js`, `js/resources.js`, `js/startup.js`,
   `scripts/pages-shell.html`, `scripts/prepare_pages.py`, and `scripts/test-reliability.cjs`.
   Do not stage preview directories or unrelated files.
3. After approval, commit those reviewed changes on `main`, then `git push origin main`.
   The existing workflow builds `_site`, uploads it and deploys Pages. No manual upload,
   remote/domain change, or new publication repository is needed. A commit containing these
   files produces the same current release ID: Git commit metadata is not part of its hash.
4. Check the successful Actions run, deployed SHA, live release ID, current/retained assets,
   cached-loader recovery, temporary manifest recovery and active-game protection. Check
   the actual Genially embed or obtain manual owner verification if inaccessible.

Rollback reference: baseline commit `281276da8323963ee365dc32f78bbe80416c5bcf`, release
`ad6d6edd2934fcf8`. For rollback, retain the new shell/recovery/build machinery and restore
approved baseline gameplay/assets in a new reviewed release, keeping immutable dependencies.
Do not force-push or blindly redeploy the old build script: it would discard retained files.
Any rollback commit/push/deployment also requires explicit owner approval.
