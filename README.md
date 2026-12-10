# Kids-B Academy — GitHub Pages demo
Upload index.html and cloud-config.js to the repository root. Enable Pages from Settings > Pages > Deploy from a branch > main / root. This is a public-code demonstration, not a production system. Use fictional records only. Default local demo login: admin / KidsB2026.

The real pupil register is supplied separately. Never upload it, browser backups, or credentials to GitHub. The private JSON import is under Pupils and is for authorised local testing only. Existing browser data is not automatically transferred between origins.

Teacher import: Staff > Bulk Excel onboarding. Use Full Name, Contact, Class columns; one row per teacher, contact formatted as text. Staff records do not automatically create login accounts. Admin creates local accounts in Settings.

## Cloud integration plan (not implemented)
Supabase recommended: relational Postgres tables for pupils, enrolments, staff, assignments, terms, fees, feeding, attendance, grades, audit logs; Supabase Auth and RLS. Use authenticated user IDs, administrator-managed roles, class-specific policies, private photo storage, transaction-safe promotion and payment writes. Replace local password handling and local database writes before using real records. Configure only public URL and publishable key in cloud-config.js; never put service-role keys in GitHub. The config is a reserved hook, not a working connector. Do not enable cloud status until authenticated reads/writes and sync are verified.
