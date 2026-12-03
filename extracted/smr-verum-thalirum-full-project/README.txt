Our Family Tree - full project (server + website)

Needs Node 18+ and a PostgreSQL database.
  npm install
  Set environment variables:
    DATABASE_URL     postgres connection string
    FAMILY_PASSWORD  shared family password
    ADMIN_PASSWORD   admin password
    SESSION_SECRET   long random text
  node server.js    (opens on PORT, default 3000)

Website files are in public/. Backend is server.js + smart.js.
No passwords or database data are included in this zip.
Live site data is separate: download it from the site with the admin "Backup" button.
