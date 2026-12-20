# Database

Supabase project `liver-events` (ref `pdbobzloldsqfrtrvxxl`, eu-central-1). The schema was applied as
the migration `initial_schema`; it is the source of truth and can be read from the Supabase dashboard.

Tables: `profiles`, `events`, `event_members`, `tasks`, `budget_items`, `vendors`, `timeline_items`, `leads`.

Access (row-level security on every table):

| Who | Can |
| --- | --- |
| Producer (`profiles.role = 'producer'`) | Everything |
| Member of an event (`event_members`) | Read that event and its tasks, budget, vendors, timeline |
| Signed in, no role (`guest`) | Read their own profile only |
| Not signed in | Insert a lead with status `חדש`. Read nothing |

A trigger on `auth.users` creates the profile: the first account becomes `producer`, all later ones `guest`.
