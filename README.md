# xyzapk v3 - no user sign in

Visitors do not sign in and there is no Publish page on the website.

- Owner only: adds APKs through the Supabase dashboard.
- Visitors: search, see uploaded apps, download APK, install/update through Android Package Installer.
- Visitors: open an app, request an update, paste a reference link, and submit it to the owner.
- Update requests are private. Only the owner sees them in Supabase Table Editor > update_requests.
- My Library and update notifications stay on each visitor device.

## Run in VS Code

```bash
npm install
npm run dev
```

## Supabase setup

1. Create a Supabase project named xyzapk.
2. Open SQL Editor, paste `supabase/schema.sql`, and run it.
3. No Authentication user is needed for xyzapk visitors or owner publishing.
4. Copy the Project URL and publishable/anon key from project API settings.
5. Create `.env.local` beside `package.json`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

6. Restart `npm run dev`.

Never put the service role key or database password in the website or GitHub.

## Owner: add an APK

Only you do this, inside your Supabase account:

1. Storage > apks > Upload file. Upload the APK.
2. Open the uploaded APK file and copy its public URL.
3. Optional: Storage > app-icons > Upload file. Upload the icon and copy its public URL.
4. Table Editor > apps > Insert row.
5. Fill name, developer, category, tagline, about, size_mb, downloads_label, icon_url, download_url, version, version_code, whats_new, premium.
6. For features, enter a list like ["Fast sync","Offline mode"].
7. Save. The app appears on xyzapk for everyone.

For an update, upload the new APK, edit the same apps row, replace download_url, raise version and version_code, and write whats_new. People who downloaded the older version through xyzapk see an update notice in My Library and the bell.

The new APK must keep the same package name and signing key, with a higher versionCode inside the APK, for Package Installer to update the old app.

## Owner: read update requests

Supabase > Table Editor > update_requests. New requests have status `new`. Open reference_link, read message, then change status to `seen` or `done`.

## GitHub and Vercel

Rename gitignore.txt to .gitignore first.

```bash
git init
git add .
git status
git commit -m "Launch xyzapk"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/xyzapk.git
git push -u origin main
```

Import the repo in Vercel, choose Vite, add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY as Environment Variables, then deploy.

Netlify alternative: build command `npm run build`, publish directory `dist`, same environment variables.
