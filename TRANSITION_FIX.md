# Local candidate: smooth task transitions

Candidate release: `241e65e8c95a31e1`.
Build: `preview-smooth/`. Preview: http://127.0.0.1:8766/
Restart preview if needed:
`python3 -m http.server 8766 --bind 127.0.0.1 --directory preview-smooth`.
No commit, push or publication has been performed.

## Exact cause

Compared source at `281276d` and published `b665f9d` (`eecf7906e301f6e2`).
The reliability change added `lock(true)` and whole-shell `resources.displayed()` to every
CHECK-IN, SECURITY and gate `loadQuestion()`. `guard()` immediately appended the full-screen
white recovery panel on every invocation, before any resource error or delay. Thus a warm,
successful task transition necessarily activated the overlay. It was not evidence of an outage.

`displayed()` created a new WeakSet on each invocation, forgetting earlier validations and
re-decoding unchanged HUD/traveler images. Dynamic baggage nodes were recreated each round.
The baseline had preloaded first-scene assets and background-loaded later baggage; the
published correction removed both the unrelated HOME preloads and useful active-game warming.
Consequently later rounds fetched new baggage while the overlay blocked the whole game.
The per-round path also affected SECURITY (negative questions) and gate tasks. Scene navigation
and boarding-pass completion used the same immediate-panel guard, so could flash it too.

## Targeted correction

- Retain per-element decoding promises across validations, keyed by resolved source URL.
  A changed source, failed image or failed decode is revalidated; concurrent validations share
  the same promise. Successful load events cannot start duplicate decode calls.
- Canonicalize cache keys so relative and absolute references share one queue entry.
- Background-load the selected mini-game's remaining artwork after two paint opportunities.
  HOME still does not download unrelated mini-games. Queue concurrency and deadlines remain.
- CHECK-IN/SECURITY take the actual decoded preload image when available and reuse detached
  baggage image nodes on later rotations. New button containers preserve existing animation
  state/reset behavior. Simultaneously displayed copies never share one DOM node.
- Only show the blocking panel after 750 ms of unresolved work, or immediately after the two
  attempts actually fail. Tasks remain locked until their displayed images validate. Manual
  Retry retains current questions, lives and earned results. This is not a CSS-only concealment.

Educational data, correct positions, lives/restarts, audio, CSS/layout, animation durations,
startup shell, update/reload protection and immutable builder are unchanged. Only resources.js,
three game resource hooks and focused verification helpers changed.

## Verification

Browser host was unavailable; it was attempted once, without reconnection. No rendered
smoothness, real artwork visibility or actual Genially pass is claimed.

`node scripts/test-transitions.cjs` compares real source for all three versions using the same
fake DOM, virtual clock, 100 ms uncached image response and 8 ms per decode, ordinary URL cache,
and original gameplay timers. Six consecutive transitions are exercised in each mini-game;
gate coverage includes task modes, zone transitions and final boarding. The model omits CSS
rendering/arrival frames, browser decoding behavior, bandwidth competition and mobile input.
Times below mean DOM unlocked plus image load readiness, not verified visible artwork.

| Model result | Original baseline | Published regression | Candidate |
| --- | --- | --- | --- |
| CHECK-IN answer → next ready task | 2650 ms ×6 | 2758 ms ×3, 2658 ms ×3 | 2658 ms ×6 |
| SECURITY answer → next ready task | 3050 ms ×6 | 3158 ms ×2, 3058 ms ×4 | 3058 ms ×6 |
| Blocking overlays per six transitions, each mode | 0 | 6 | 0 |
| CHECK-IN new image requests during six transitions | 0 | 6 | 0 |
| SECURITY new image requests during six transitions | 0 | 5 | 0 |
| CHECK-IN decode calls, initial task + six transitions + warming | 16 | 84 | 54 |
| SECURITY decode calls, same scope | 14 | 63 | 32 |

New heart/label nodes still receive actual element validation; cached successful elements
skip repeated decode calls. No network download reduction is claimed solely from fewer decode
calls. The original source includes more preloaded backgrounds, so totals differ across versions.

The same model reports initial CHECK-IN/SECURITY scene readiness at 325 / 108 / 108 ms for
baseline / published / candidate; this is not full HOME startup or a real performance result.
All three gate-mode models complete boarding; candidate has zero overlays across its six
normal gate transitions. Additional tests pass canonical URL deduplication, decoded baggage
node reuse, changed-source validation, delayed feedback, failed-image Retry and result retention.
The existing reliability helper also passed deadlines, slot release, progression, completion,
actual previous-loader simulation and active-game update protection.

Three-run loopback HTTP HOME request-graph comparison (same six-worker client):

| Version | Requests | Transferred bytes | Elapsed samples, ms |
| --- | ---: | ---: | --- |
| Baseline | 19 | 3,540,787 | 48.8 / 8.2 / 7.5 |
| Published | 20 | 1,849,526 | 8.8 / 5.9 / 6.5 |
| Candidate | 20 | 1,852,211 | 18.3 / 9.6 / 9.5 |

The candidate adds 2,685 bytes and no startup request; warming starts inside the selected
mini-game. These are HTTP graph observations only, not startup-to-usable or visual timings.
No performance improvement is inferred from noisy loopback elapsed samples.

Generated object hashes and all retained/current CSS resource paths pass. Source data,
artwork/audio, CSS/timings, update protection and builder match published HEAD. Retained
baseline and published namespaces remain present. The previously reported legacy asset-map
serialization issue remains: retained published data.js may differ only in JSON key order;
all 49 mappings and every other byte are equal. No unrelated builder change was made.

## Owner verification before approval

In the new preview, check multiple consecutive correct answers in all three games, especially
CHECK-IN, and confirm artwork appears smoothly without fading the whole game. Also check a
slow/failed image and Retry, collected boarding pass, scene transitions, final boarding,
audio and actual Genially iframe sizing/input. True visible-artwork transition and startup
performance require these browser checks. A local HTTP server may need a secure tunnel or
approved hosting preview to be embedded in HTTPS Genially; none was configured or published.

Rollback references: published `b665f9d` / `eecf7906e301f6e2`; original `281276d` /
`ad6d6edd2934fcf8`. Publication remains subject to explicit owner approval.
