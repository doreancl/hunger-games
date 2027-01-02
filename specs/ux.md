# UX

## Visual Rule

`Nueva`, `Historial`, and runtime use the same `Eng Runbook` language: dark background, large title type scale, mono metadata, compact tables, soft borders, and minimal shadows.

Runtime surfaces should read like a compact operations runbook: event type is a small mono badge, event category is communicated through restrained color, and participant state is shown in dependency-list rows with name left and status/health right.

## Aha Moments UI

- New match: lives at `/`; `/new` redirects to `/` and is not an accessible screen.
- New match (tablet and desktop): after the title, show an onboarding box with visible steps; yellow when setup cannot start (too many tributes), green when ready.
- New match: visible CTA is `Iniciar`; other actions do not compete.
- Setup: `Franquicia y catalogo` and `Roster generado` live in 2 columns from tablet width up.
- Header: one line at every width, aligned with the page content. The current section has an underline; on phones Help is an icon. New texts follow the page language.
- Setup on phones: a dock fixed to the bottom, above the keyboard, holds the name field (accepts a pasted list) and `Iniciar`. There is no minimum: with 0 or 1 names the dock says how many random tributes will join. Over the maximum the button says how many to remove.
- Setup on phones: choosing a saga adds all its movies, already checked, and keeps the names the person typed.
- History: compact table (on phones, one block per match with its actions visible) with filters and `Reanudar`/`Resumen`, `Duplicar`, and `Eliminar` actions.
- Runtime: feed first, icon-first controls, tension and state without taking more space than the narrative.
- Final: winner, key moments, and elimination order.
- Final: remove playback controls and make the terminal state explicit. The player should understand the match is over and only persistence/navigation actions remain.

## Non-Negotiables

- Tailwind in components; no CSS modules for new screens.
- Presentational components contain no business logic.
- Theme selector lives in the footer.
- Do not show live-only sections before starting.
- Visible text stays brief; if an explanation does not help action, remove it.
- Phase state uses compact runbook-style badges.
- Internal lifecycle names are not UI copy. User-facing phase labels must describe the state or action in plain product language.
