# Full-Game Playthrough Verification and UX Review

Date: 2026-08-06  
Method: synchronized Playwright host/board run in one browser context  
Host viewport: 1440×900  
Board viewport: 1920×1080

## Result

The complete three-round game passed. The Anderson Family defeated the Bennett Family 486–77.
Host and board remained synchronized, the board recovered after a mid-game refresh, the first
valid buzzer stayed locked, multiplied scoring was correct, the terminal winner state was clear,
and no unexpected console or page errors were collected.

This was a visual recording and interaction audit, not an audio-quality review. The host video is
captured from a 1440×900 page inside Playwright's shared 1920×1080 video canvas, so the unused
gray area in that recording is recorder padding rather than application overflow.

## Game Played

| Round | Flow | Result |
| --- | --- | --- |
| 1, ×1 | Anderson buzzed first, a later Bennett buzz was ignored, Anderson chose Play, Refrigerator and Stove were revealed, then three strikes | Bennett completed the steal and received 77 points |
| 2, ×2 | Bennett buzzed first and passed; Anderson revealed Dog and Cat, then took three strikes | Bennett missed the steal; Anderson received 93 × 2 = 186 points |
| Recovery | The board was refreshed between rounds | Connection and both scores restored without host intervention |
| 3, ×3 | Anderson buzzed, chose Play, and revealed all four answers | Anderson received 100 × 3 = 300 points and won 486–77 |

## Evidence

All evidence is under:

`.artifacts/playwright/evidence/review-playthrough-records-73650-ound-family-game-for-review-chromium-evidence/`

- `host-complete-game.webm` — 64.320 seconds, 6,274,908 bytes
- `board-complete-game.webm` — 62.440 seconds, 5,628,982 bytes
- `trace.zip` — Playwright trace with screenshots, snapshots, and interaction history
- setup, three-strike, hidden-question, steal, fully-scored Round 3, and winner screenshots
- 20/40/60/80-percent video sample frames used to verify both recordings are playable

## What Worked Well

- The board's deep-blue, gold, red, and team-color presentation is coherent and projector-friendly.
- Revealed answers, points, three-strike state, steal banner, round multiplier, total scores, and
  winner card all have strong hierarchy at 1080p.
- Steal resolution is explicit on the host, with distinct successful-steal and missed-steal paths.
- Play/pass, round scoring, and game-over state synchronized correctly.
- Late buzzer input did not overwrite the original winner.
- Board refresh recovery was automatic and preserved the current scores.
- Disabled controls prevented extra strikes and invalid phase actions.
- No board scrolling or required-region clipping was detected at any asserted milestone.

## Findings and Recommended Improvements

### P1 — Add round-level undo or correction for high-impact host actions

Reveal, Strike, successful steal, and missed steal are immediate, high-consequence actions. Score
override can repair a number, but it cannot restore the previous round phase, hide an accidentally
revealed answer, remove a mistaken strike, or undo an incorrectly resolved steal after the game
advances.

Recommendation: retain the last action for 5–10 seconds and expose `Undo`, or add a compact round
history with reversible reveal/strike/steal/award entries. At minimum, confirm round-ending steal
and award actions.

### P1 — Make the face-off winner explicit on the board

The host clearly says who won, but the board initially communicates the winner mainly through a
small siren icon beside the team score. At projector distance this is easy to miss and it does not
match the clarity of the later Play/Pass banner.

Recommendation: show a short, prominent `Anderson Family wins the face-off!` banner, then
transition it into the Play/Pass decision card.

### P1 — Keep the question-visibility control's accessible name stable

The switch renames itself between `Question Visible` and `Question Hidden`. Its checked state
already conveys on/off semantics, so changing the control name makes it harder to relocate with
assistive technology or consistent automation.

Recommendation: use the stable name `Show question on board`; communicate `Visible`/`Hidden` as
adjacent status text. Also make the first-round and later-round staging behavior consistent, or
surface that Start Face-off will automatically show the question.

### P1 — Reduce host scrolling during time-sensitive phases

The host console is information-rich, but decisive controls are spread vertically. During a
face-off or steal, the operator may need to move between phase status, strikes, score resolution,
board visibility, and answer controls. The video shows meaningful scrolling and partially visible
cards during these transitions.

Recommendation: provide a sticky phase-action bar containing the one or two valid next actions,
the current team, round total, strikes, and an Undo action. Leave administrative score overrides
and soundboard controls in secondary areas.

### P2 — Give every answer reveal a unique accessible/action label

Every answer button is named only `Reveal`. A host uses the adjacent answer text visually, but
screen readers, voice control, and automation receive a changing collection of identical names.
After one reveal, the remaining button indexes also shift, increasing the chance of selecting the
wrong answer if a workflow relies on position.

Recommendation: label each action `Reveal Refrigerator — 45 points`, and optionally add number-key
shortcuts that correspond to the board slots.

### P2 — Serialize or queue rapid answer-reveal animations

The host can trigger the next reveal while a previous flip is still moving. During the fast Round
3 sweep, the round total reached 100 while a captured in-transition frame temporarily showed the
numbered faces instead of the answer text. The settled state was correct, but overlapping motion
can look like an answer disappeared.

Recommendation: briefly disable other reveal actions until the current flip settles, or queue
subsequent reveals and play them sequentially. Update the round total at the same perceptual moment
that the answer becomes readable.

### P2 — Improve idle and between-round board staging

The connected setup screen and between-round `Waiting for question…` state leave most of the board
empty. The state is functional but visually quiet compared with the strong active-game treatment.

Recommendation: show an intentional ready slate with both families, `Round 2 — Double Points`,
current score, and `Next question coming up`, using restrained animation and the existing visual
system.

### P3 — Make the host game-over recovery path more obvious

The winner message is correct, but the visible host surface emphasizes disabled round controls.
An operator finishing a live event would benefit from an obvious next step.

Recommendation: show a prominent `New Game` action with a confirmation explaining what resets and
what remains (team names, buzzer keys, imported questions, and queue).

## Error Modes Exercised

- Later buzzer press after a winner: safely ignored.
- Three strikes: capped and transitioned into explicit steal resolution.
- Board refresh between rounds: recovered connection and scores.
- Invalid phase actions: remained disabled.
- Unexpected console/page errors: none.
- Board overflow and scrolling: none at 1920×1080 during checked states.

Not exercised in this playthrough: closing the host during a round, duplicate buzzer-key setup,
malformed question import, manual score override, 4K rendering, 1280×720 host rendering, or audio
quality. Those cases remain covered by the existing automated suite where applicable.
