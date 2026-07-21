# Database Safety Constraints

- Any operation that deletes, bulk-updates, or bulk-inserts rows in the employees table must follow a strict two-step process, never combined in the same turn:
  - Step 1 — Dry run only. Show the full diff of what would change (old value → new value per field for updates, name + matricule for deletions, full row for insertions). Do not execute anything. Wait for explicit confirmation.
  - Step 2 — Execute only after receiving explicit confirmation (e.g. "confirmed", "go ahead"). Never report a completed change in the same message as first proposing it.
- If a requested database change might be destructive and there's any doubt, treat it as destructive and ask first.
- Never delete backup files, temporary scripts, or dumps created during a database operation without asking first — leave them in the workspace until told to clean up.
