# വേരും തണലും (family tree)

The site title is "വേരും തണലും" (Roots and Shade).

Shared, password-protected family tree site. Node.js + Express + PostgreSQL. Static frontend in `public/`.

## Run
1. Node 18+ and a PostgreSQL database (Neon free tier works).
2. `npm install`
3. Environment variables: `DATABASE_URL`, `FAMILY_PASSWORD`, `ADMIN_PASSWORD`, `SESSION_SECRET`.
   Optional: `DB_PASSWORD` (overrides the password in `DATABASE_URL`), `DB_SSL=off` for a local database, `PORT`.
4. `node server.js`

## Deploy (Render)
Web service, build `npm install`, start `node server.js`, set the variables above. Auto-deploys on push to `main`. Free instances sleep: keep a 5-minute uptime ping on the site URL so reminder jobs keep running.

## Structure
- `server.js`: login (name + shared password), key/value API for family data, backup, daily snapshots, security headers.
- `smart.js`: members index, contacts (private flag), reminders, functions, invitations, notifications, audit log, 15-minute scheduler, web push.
- `public/app.js`: original app (tree, members, album, stories, timeline, events). `public/boot.js` syncs it with the server. `public/smart.js` adds dashboard, reminders, functions, alerts, global search, family line, celebration. CSS: `style.css`, `animations.css`, `smart.css`, `motion.css`, `theme.css`.

## Roles
- family: view, add, edit. The server rejects any save that removes entries.
- admin: everything, including delete, backups, passwords, login log, audit log.

## Data safety
Family data is stored as JSON blobs merged by id. A safety copy (`kv_preupgrade`) was taken before the smart tables were added. Daily snapshots keep 14 days. Admin "Backup" downloads everything including the smart tables.

## Known limits
- Album and story privacy cannot be per person with a shared login. Contact details can (private flag, enforced on the server).
- WhatsApp and Facebook messages are never sent automatically; invitations open a ready WhatsApp message.
- Browser push needs a normal browser, not the Android app wrapper.
- Firebase sync (optional, in Settings) was not tested.
