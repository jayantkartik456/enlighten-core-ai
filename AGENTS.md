<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep school overview content in `school.$id.index.tsx` and render `Outlet` from `school.$id.tsx` so nested subject pages mount correctly.
- Validate custom subject names against trimmed, case-insensitive names within the grade; database uniqueness is the final concurrency guard.
- Only map chapter PDFs to exact verified textbook titles, never to a school chapter's ordinal number; school-authored curricula may differ from textbook order.
- Resolve classroom invite codes through a narrow authenticated lookup function while keeping classroom reads owner/member-scoped, so joining works without exposing all classrooms.
- Keep course-redo RPC calls and the curiosity fact selector in small library modules so their scope and no-repeat behavior can be tested independently.
