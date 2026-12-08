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

## Architecture
- Agenda and budgets share one EntityPage at /agenda; join services by budget ID into one card, retaining unlinked legacy services and redirecting /orcamentos — avoids duplicate presentation without changing persisted relationships.
- Accepted budgets create their linked Agenda service immediately (payment no longer gates scheduling); payments always attach to the budget and its service — avoids re-entering trips.
- Budget payment controls derive acceptance eligibility and linked service status from shared status helpers and live service records — prevents archived budgets being reaccepted and cancelled trips being labelled scheduled.
- Driver synchronization runs one-way from service writes to linked budgets within the database transaction; reuse the assignment guard and status RPC to prevent inconsistent records and duplicate validation logic.
- Budget forms save unavailable-driver requests unassigned before calling the existing authorization RPC; failure leaves a recoverable unassigned budget, never an invalid assignment.
- Admin pages live under `src/routes/_authenticated/` and reuse `EntityPage` (config-driven CRUD) — keeps modules consistent.
- EntityPage supports an opt-in stacked layout for budgets, placing actions in the header and details below at full width — prevents payment summaries from competing with edit/delete controls without changing other modules.
- Every app table is scoped by `owner_id = auth.uid()` RLS; roles (admin/motorista/cliente) live in `public.user_roles` with `has_role()` — first signup becomes admin, later signups default to cliente. Role-specific access is not yet enforced in pages.
