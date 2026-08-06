# Goal Mode Starter

Use this after starting a fresh Codex session at the repository root:

```text
/goal

Use $family-feud-iterate and $playwright-interactive.

Continue developing this game until every P0 and P1 acceptance criterion in PLAN.md
passes twice from a clean state.

For each iteration:

- choose the highest-priority failing or incomplete criterion
- reproduce it before editing
- implement the smallest complete vertical slice
- run the required build and automated checks
- exercise the host and board together in a real browser
- inspect screenshots at all applicable viewports
- review console/page errors, clipping, scrolling, synchronization, focus, and timing
- save verification evidence and update `.logs/latest.md`
- fix failures and continue while safe progress remains

Do not stop after compilation or the first plausible-looking render. Before declaring
completion, run `npm run verify` twice and record an evidence run with screenshots,
trace data, and an uninterrupted complete-game video.

Do not modify unrelated files, discard existing user work, publish, deploy, commit, push,
or use third-party logos, exact show sets, or copyrighted theme music.
```
