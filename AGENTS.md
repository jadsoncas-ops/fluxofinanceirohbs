# Architecture rules

- Prefix all HBS-owned database objects with `hbs_` to avoid collisions in a shared database.
- Use plain UUIDs for `created_by` on new business tables, not foreign keys to managed authentication tables, to respect the platform schema boundary.
- Apply additive compatibility migrations rather than rerunning the destructive initial schema or editing migration history, to preserve deployed data.
- Keep CRM people/participants additive to existing client links, so financial and commercial ownership stays unchanged.