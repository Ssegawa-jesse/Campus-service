# Putting Freeport Safaris online with Vercel

Vercel runs the website, and **Supabase** (free) stores the data and photos. Vercel can't keep files,
so a site on Vercel without Supabase loses bookings and uploads.

You need: the code on GitHub, a free Supabase account and a free Vercel account.

---

## Part A: Supabase (database + photo storage)

1. Go to https://supabase.com, click **Start your project** and sign in with GitHub.
2. Click **New project**.
   - **Name:** `freeport-safaris`
   - **Database password:** click **Generate a password** and **save it somewhere safe**. You need it in step 5.
   - **Region:** choose the one closest to Uganda that is offered (for example Frankfurt or London).
   - Click **Create new project** and wait about two minutes.
3. **Create the tables:** in the left menu open **SQL Editor**, then **New query**. Open the file
   `database/schema.sql` from this project in Notepad, copy everything, paste it into the editor and click **Run**.
   It should say "Success. No rows returned".
4. **Create the photo bucket:** open **Storage**, then **New bucket**.
   - **Name:** `freeport-media`
   - Switch **Public bucket** **on**.
   - Click **Create**.
5. **Copy the database address:** click **Connect** at the top of the page. Under **Transaction pooler**
   copy the **URI**. It looks like:
   `postgresql://postgres.abcdxyz:[YOUR-PASSWORD]@aws-0-eu-central-1.pooler.supabase.com:6543/postgres`
   Replace `[YOUR-PASSWORD]` (including the brackets) with the password from step 2. This is your **DATABASE_URL**.
6. **Copy the keys:** open **Project Settings**, then **API** (or **API Keys**).
   - **Project URL**, e.g. `https://abcdxyz.supabase.co`: this is your **SUPABASE_URL**.
   - The **service_role** key (click Reveal): this is your **SUPABASE_SERVICE_ROLE_KEY**.
     Keep it secret. It only ever goes into Vercel, never into the website pages or GitHub.

## Part B: Vercel

1. Make sure the latest code is on GitHub (see "Updating the website" below).
2. Go to https://vercel.com and **Sign up** with **Continue with GitHub**.
3. Click **Add New...**, then **Project**. Find your repository (e.g. `FreePortSafaris`) and click **Import**.
4. On the settings screen:
   - **Framework Preset:** Other. The `vercel.json` file in the project sets everything else.
   - **Root Directory:** leave it as it is if `package.json` is at the top of your repository.
5. Open **Environment Variables** and add each of these (Name, then Value, then **Add**):

   | Name | Value |
   |---|---|
   | `JWT_SECRET` | A long random text. Make one with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
   | `ADMIN_PASSWORD` | The dashboard password for both admins (at least 10 characters) |
   | `ADMIN_EMAILS` | `brianlezen@gmail.com,ssegawajesse@gmail.com` |
   | `DATABASE_URL` | From Part A step 5 |
   | `SUPABASE_URL` | From Part A step 6 |
   | `SUPABASE_SERVICE_ROLE_KEY` | From Part A step 6 |
   | `SUPABASE_BUCKET` | `freeport-media` |
   | `ANTHROPIC_API_KEY` | Optional: makes Freeport AI fully smart |

6. Click **Deploy** and wait one to two minutes. You'll get an address like `https://freeport-safaris.vercel.app`.

## Part C: After the first deploy

1. Open `https://YOUR-ADDRESS.vercel.app`. The tours, blog posts, photos and video appear automatically.
2. Log in at `https://YOUR-ADDRESS.vercel.app/admin/login` with `brianlezen@gmail.com` or
   `ssegawajesse@gmail.com` and the `ADMIN_PASSWORD` you set in Vercel.
3. Open **Email settings** and enter the Gmail address and App Password again: the online site has its
   own database. Press **Save**, then **Send test email**.
4. Fill in **Website images & text** (payment details etc.) again for the same reason.

Bookings, messages and photos from your computer don't move to the online site. It starts fresh with
the built-in tours and content.

## Updating the website

Every time you send changes to GitHub, Vercel publishes them automatically within a minute or two:

```bash
git add .
git commit -m "Describe the change"
git push
```

## Your own domain (e.g. freeportsafaris.com)

1. In Vercel open your project, then **Settings**, then **Domains**, then **Add**, and type your domain.
2. Vercel shows one or two DNS records. Add them where you bought the domain.
3. In **Settings > Environment Variables** add `SITE_URL` = `https://freeportsafaris.com`, then redeploy
   (**Deployments**, the three dots next to the latest one, then **Redeploy**). This makes the links in emails use your domain.

## If something goes wrong

| Problem | Fix |
|---|---|
| Page says "The website could not start: ... DATABASE_URL" | `DATABASE_URL` is missing or wrong in Vercel. Add it, then redeploy. |
| "password authentication failed" in Vercel logs | The password in `DATABASE_URL` is wrong. Reset it in Supabase (Project Settings > Database) and update Vercel. |
| "relation \"tours\" does not exist" | The tables were not created. Do Part A step 3 again. |
| Photo upload says it needs Supabase Storage | Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in Vercel, then redeploy. |
| Video upload fails | Check the `freeport-media` bucket exists and is **Public**. |
| Can't log in | Check `ADMIN_PASSWORD` in Vercel. It only applies when the admin accounts are first created. To change it later use **My profile > Change password** in the dashboard. |

To see error details: Vercel > your project > **Logs**.
