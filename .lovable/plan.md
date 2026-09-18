# Complete the broken learning flows

## Build
- Fix the dashboard crash at its real nullable-data/query source, with a clear loading screen and specific fetch failure details.
- Make daily challenges reflect completed lessons, quizzes, notes, study time, flashcards, homework, and mind maps; make mystery-box eligibility and claims refresh reliably.
- Add school Subjects and E-books access, using official NCERT/CBSE links and honest unavailable states for boards without an official unified textbook source.
- Make custom subjects persist, reject duplicate names inline, update counts immediately, and open a real subject page.
- Finish custom-course soft delete, restore, permanent deletion, and account settings persistence while preserving ownership isolation.

## Data and safety
- Keep all user-owned records protected by database access policies.
- Store only verified chapter lists. Remove generated generic chapter titles and do not fabricate unsupported ICSE/other-board content.
- Use authenticated server actions for sensitive rewards and permanent deletion.

## Verification
- Exercise Dashboard, School Curriculum, Subject, E-books, Rewards, Courses, and Settings in the signed-in preview.
- Check desktop and mobile rendering, network failures, and browser console errors.
