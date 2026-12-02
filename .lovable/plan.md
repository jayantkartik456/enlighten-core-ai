# Stage 2: Course revision, settings, and curiosity facts

## User-facing changes
- Add a confirmed course redo action that clears lesson completion for the signed-in learner while keeping quiz history and earned XP.
- Expand Settings to save profile name, age, grade, preferred language, and equipped owned avatars.
- Broaden dashboard curiosity facts beyond NASA and avoid showing the same fact twice in a row.
- Leave live classroom features for a later stage.

## Implementation
- Reuse existing course progress, profile preference, shop ownership, and loadout records; avoid schema changes unless inspection finds a required field missing.
- Use authenticated, owner-scoped updates and the existing design-system controls.
- Add focused tests for the course reset rule and non-repeating fact selection where the existing test setup permits.

## Verification
- Run relevant tests and check the preview build.
- Verify signed-in course redo preserves quiz/XP data and Settings reflects saved profile and avatar choices.
- Verify the curiosity control rotates through a diverse sourced collection without immediate repeats.