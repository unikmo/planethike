# PH-V01 handoff
Classification: SPECIALIST. Execution mode: sequential-pass, not separate agents.
- Engineering: repository inspection, isolated form/API/migration, navigation and build checks.
- Content: volunteer copy and privacy notice draft; legal basis requires owner/controller review.
- Design: reuse existing LegalPage and CityLead form styles; browser visual verification pending.
- Security/QA: public database access revoked; server-only key, allowlisted fields, no analytics or marketing in form; tests added. Objections: inactive Supabase, no live database or retention verification, honeypot alone not robust rate limiting, analytics withdrawal needs browser/cookie verification. Release blocked pending these checks. No production changes.
