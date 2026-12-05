# Sol Shalom Trading — website

Marketing and catalog site for Sol Shalom Trading, an office furniture supplier (since 2014).

- React 18, React Router, Tailwind CSS
- Business details (phone, email, socials): `src/company.js`
- Products, gallery and category photos are edited at `/admin` (guide: `ADMIN.md`) and stored in Supabase.
  `src/products.js` and `src/data.js` hold the bundled backup copy and the rest of the site copy.
- Backend: `supabase/` (schema in `supabase/migrations`). Local secrets: `.env.supabase.local` (not committed).
- Weekly backup (`.github/workflows/supabase-backup.yml`) saves the catalog and uploaded photos to the `backups` branch.
- One-time import of the bundled catalog: `node --env-file=.env.supabase.local scripts/seed-supabase.mjs`
- Build plan: `PLAN.md`

```
npm install
npm start
```
