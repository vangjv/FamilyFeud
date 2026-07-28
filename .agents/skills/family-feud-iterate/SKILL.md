---
name: family-feud-iterate
description: Iteratively develop and verify the Family Feud Angular game with synchronized host and board play-testing, automated gameplay assertions, screenshots, video, traces, and visual critique. Use when implementing, polishing, debugging, evaluating, or driving the game toward the completion criteria in PLAN.md.
---

# Iterate on the Game

Read `AGENTS.md`, `PLAN.md`, and the relevant existing specification before acting.

## Execute One Iteration

1. Inspect the working tree without discarding user changes.
2. Select the highest-priority unchecked P0 or P1 criterion.
3. Reproduce the relevant behavior and capture baseline evidence when visual.
4. Implement the smallest complete vertical slice.
5. Run the smallest relevant checks, then the required gates from `AGENTS.md`.
6. Open `/host` and `/board` in the same Playwright browser context.
7. Exercise the changed behavior through visible controls.
8. Inspect screenshots instead of inferring rendered quality from code or DOM state.
9. Check page errors, console errors, clipping, scrolling, synchronization, focus,
   disabled states, timing, and keyboard behavior.
10. Diagnose and repeat if any required check fails.

## Preserve Verification Integrity

- Use assertions for pass/fail decisions.
- Use screenshots for visual critique.
- Use video for timing and audit evidence.
- Use traces to diagnose failed interactions.
- Do not update screenshot baselines merely to make a failure disappear.
- Do not mark `PLAN.md` criteria complete without evidence.
- Run completion gates twice from fresh browser state before declaring completion.

## Record the Result

Update `.logs/latest.md` with:

- criterion attempted
- files changed
- commands and exact outcomes
- screenshot, video, and trace paths
- failures or visual defects found
- next highest-priority action

Check a criterion in `PLAN.md` only after all applicable requirements pass. Continue with
the next criterion while safe progress remains. Stop only at the completion condition or
a concrete blocker that requires user input or new authority.
