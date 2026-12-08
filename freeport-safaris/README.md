# Freeport Safaris East African Ltd — Website

Tours, online bookings, a daily blog with photos, client comments and reviews, automatic emails, and **Freeport AI**, the website's travel assistant.

- **CEO:** Gebukoba Brian · brianlezen@gmail.com · +256 784 857562 (calls & WhatsApp)
- **Manager:** Ssegawa Jesse · ssegawajesse@gmail.com · +256 741 141433 (calls & WhatsApp)

Built with HTML5, CSS3, Bootstrap 5 and plain JavaScript (Fetch API) on the front end, and Node.js + Express on the server. It can use Supabase/PostgreSQL, Supabase Storage, Resend or Gmail, and the Claude API.

## What's included

| Visitors | Admin dashboard (`/admin`) |
|---|---|
| Home page with a full-screen hero, a tour search bar, featured tours, a photo gallery with lightbox, reviews and team | Secure login (JWT) for both admin accounts |
| Tours page with filters, plus a detail view with itinerary, includes and gallery tabs | Bookings table with **Pending / Confirm / Cancel** buttons, search and CSV export |
| Booking form (pop-up) with a live price estimate | Create, edit and delete tours, with photo upload |
| Daily blog (magazine layout) with comments on each post | Write daily blog posts and upload many photos from a computer or phone |
| Star-rated reviews, held as *Pending* until approved | Comments & reviews moderation: **Approve & Publish** or **Delete** |
| Contact page: general enquiry or custom trip request | Messages inbox with email and WhatsApp reply buttons |
| Floating WhatsApp button for both numbers | **Website images & text**: change the home page banner photos, headline, page banners and logo |
| **Send us a message** button on every page | **Messages**: reply to clients by email straight from the dashboard |
| **Freeport AI** chat on every page, with "Email this chat to our team" | **Operators & staff**: approve, reject or suspend partner operators; add accounts |
| **Become a partner operator** page (`/operators.html`) | **Email settings**: connect Gmail, then press *Send test email* |
| Team and partner operators shown with their photos | **My profile**: everyone can change their own photo, details and password |

### Pages
Home · About Us · Safari Vehicles · Gallery · Wishlist · Visa Application Guide · East African Travel Facts · Privacy Policy · Tours (filter by country, safari type, experience, length, price and deals) · Tour details (key facts, day-by-day stays and meals, photos, reviews, related tours) · Compare Trips · Destinations (Uganda, Rwanda, Kenya, Tanzania, Zanzibar, Burundi) · Travel Guide (visas, health, insurance, money, climate, packing list, trekking tips, travel facts) · FAQs · Payment Methods · Booking Conditions · Request a Quote · Blog · Contact · Become a Partner Operator.

Under **Website images & text** in the dashboard you can also change the destination pictures, the about and vehicle photos, the "Deal of the day" note, **payment details** (deposit %, bank, mobile money, card link), the **FAQs** and the **booking conditions**. Payment details start empty, so fill them in before going live. Please also check the booking conditions text against your own policies.

To put a tour on the home page under "Deal of the day", edit it and choose the **Deal of the day** label. The other labels are Best seller, Best value and Editor choice.

### Tour pages (like the big safari sites)
Each tour has tabs for **Description**, **Additional information**, **Photos**, **Reviews**, **More offers**, **Booking policies** and **Inquiries**.
- The Description tab shows the pick-up details, then one card per day (photo, main destination, what happens, the day's activities, accommodation and meals), then the drop-off details.
- Reviews show the average stars and how many people gave each star rating.
- In the Inquiries tab, visitors ask a public question about the trip. Answer it in **Comments & reviews → Tour questions**: the asker is emailed, and you choose whether the answer is shown on the tour.
- A booking bar stays at the bottom of the screen while visitors scroll.
- In the dashboard, the tour form has a **day-by-day editor**: add a photo, main destination, description and activities for every day.

### Home page video and photos
The home page plays a silent background video. Change it, or switch it off, in **Website images & text → Home page video**. When the video is off, or a visitor's phone is saving data, the home page photos slide instead. The company photos are in `public/img/photos/`.

### Blog posts with photos inside the story
In the blog editor, put the cursor where you want a photo and press **Insert photo here**. The photo appears at that spot in the story, between paragraphs. **Heading** and **B** add headings and bold text.

### Partner operators
1. A tour company applies at `/operators.html`. Both admins get an email.
2. An admin opens **Operators & staff** and presses **Approve** (or Reject). The operator is emailed.
3. The operator logs in at `/admin/login`. They see only **My tours**, bookings on their tours, and **My profile**.
4. Each new tour, and every change an operator makes, stays hidden until an admin presses **Publish** in **Tour packages**.
5. When someone books an operator's tour, the operator is emailed too. Only admins can confirm or cancel bookings.

### Automatic emails
| When | Client receives | Admins receive (both emails) |
|---|---|---|
| A tour is booked | Booking summary + reference | New-booking alert with client details |
| Admin clicks **Confirm** | Official trip confirmation | — |
| Admin clicks **Cancel** | Cancellation notice | — |
| Comment, review, contact message or AI chat | "Thank you, we received your…" | The full message. Press **Reply** in your email app to answer the client directly |

## Folder structure
```
freeport-safaris/
├── public/                 # Website (HTML pages at the root for clean URLs)
│   ├── index.html  tours.html  blog.html  post.html  contact.html  operators.html  about.html  vehicles.html
│   │   gallery.html  destinations.html  travel-guide.html  faq.html  payments.html  terms.html  quote.html
│   │   compare.html  admin-login.html  404.html
│   ├── admin/index.html    # Admin dashboard
│   ├── css/                # style.css, admin.css
│   ├── js/                 # site.js (shared + Freeport AI), page scripts, admin.js
│   ├── img/                # logo.webp, scenes/*.svg (illustrations used until real photos are uploaded)
│   └── uploads/            # Uploaded photos when Supabase Storage is not set up
├── server/
│   ├── index.js  app.js  config.js  validate.js
│   ├── routes/             # public.js (site API), admin.js (protected API)
│   ├── services/           # mailer.js, emails.js, settings.js, storage.js, assistant.js (Freeport AI)
│   ├── db/                 # jsonStore.js (no setup), pgStore.js (Supabase/PostgreSQL), seed.js
│   └── middleware/auth.js
├── database/schema.sql     # PostgreSQL / Supabase tables
├── tests/api.test.js
└── .env.example
```

## Run it on your computer
1. Install [Node.js 18 or newer](https://nodejs.org) and [VS Code](https://code.visualstudio.com).
2. Open a terminal in the `freeport-safaris` folder:
   ```bash
   npm install
   ```
   ```bash
   cp .env.example .env
   ```
   On Windows (Command Prompt) use `copy .env.example .env` instead.
3. Open `.env` and set at least `JWT_SECRET` and `ADMIN_PASSWORD`.
4. Start the site:
   ```bash
   npm start
   ```
5. Open http://localhost:3000. The admin dashboard is at http://localhost:3000/admin. Log in with `brianlezen@gmail.com` or `ssegawajesse@gmail.com` and the `ADMIN_PASSWORD` you chose.

With nothing else configured, data is saved to `server/data/db.json`, photos go to `public/uploads/`, emails are printed in the terminal, and Freeport AI gives simple built-in answers. The site already has 8 tours and 3 blog posts to start from. Edit or delete them in the dashboard.

### Forgot the admin password?
`ADMIN_PASSWORD` in `.env` is only used the first time the accounts are created. To reset the password later without losing any data, put the new password in `.env` and run this (on Windows PowerShell use `npm.cmd`):
```bash
npm run reset-password
```
To reset only one account to a password you choose: `npm run reset-password -- ssegawajesse@gmail.com NewPassword123`.

## Turn on the real services
### 1. Emails (needed so clients receive booking confirmations)
Until this is done, emails are only printed in the terminal window and nobody receives them.

1. Log in to the dashboard and open **Email settings**.
2. Choose **Gmail**, type the Gmail address, and paste a **Gmail App Password**. Get one at https://myaccount.google.com/apppasswords. 2-Step Verification must be on, and your normal Gmail password will not work.
3. Press **Save**, then **Send test email**.

If a test or booking email fails, the dashboard shows the reason in red. You can also use another provider (SMTP) or Resend from the same page, or put the values in `.env` instead (`SMTP_*` or `RESEND_API_KEY`). `ADMIN_EMAILS` controls who receives alerts. It defaults to both brianlezen@gmail.com and ssegawajesse@gmail.com.

### 2. Database and photos: Supabase (recommended for the live site)
1. Create a free project at supabase.com.
2. Open **SQL Editor**, paste the contents of `database/schema.sql`, and run it. It is safe to run again after updates; it adds any new columns.
3. **Project Settings → Database → Connection string (URI)** → put it in `DATABASE_URL`.
4. **Storage → New bucket** named `freeport-media`, set to **Public**.
5. **Project Settings → API** → copy the Project URL into `SUPABASE_URL` and the `service_role` key into `SUPABASE_SERVICE_ROLE_KEY`. Keep this key secret. It only goes in the server's `.env`.

On first start the server adds the sample tours, sample posts and both admin accounts.

### 3. Freeport AI (Claude)
Create an API key at https://platform.claude.com and set `ANTHROPIC_API_KEY`. Freeport AI then answers any travel question using your live tour list, prices and contacts. If a visitor wants a person, they press **Email this chat to our team** and the chat arrives at both admin emails. Without a key, Freeport AI still answers common questions (prices, booking, contacts).

## Put it online
**Vercel:** follow the step-by-step guide in [`VERCEL.md`](VERCEL.md). The site needs Supabase there for the database and photos.

**Render or another Node.js host:**
Any Node.js host works. **Render.com** is an easy option:
1. Push this folder to GitHub.
2. On Render: **New → Web Service** → pick the repo. Set **Root directory** to `freeport-safaris`, **Build command** to `npm install`, and **Start command** to `npm start`.
3. Add the variables from your `.env` under **Environment**. Also set `NODE_ENV=production` and `SITE_URL=https://your-domain`.
4. Use Supabase for the database and photos (step 2 above), because free hosting disks are wiped on every redeploy.

Railway, Fly.io or a VPS (with `pm2`) work the same way.

## Tests
```bash
npm test
```
The tests cover tours, bookings, admin login, booking status changes, comment and review moderation, spam protection, the contact inbox, tour and post editing, partner operator approval and permissions, website image and text settings, email settings, the Freeport AI fallback, and page routing.

## Security notes
- Admin API routes require a signed login token. Logins and public forms are rate-limited.
- Comments and reviews are never shown until approved. Visitor emails are never exposed publicly.
- A hidden "honeypot" field quietly drops spam bots.
- All user text is escaped before display. Uploads accept images only, 10 MB each.
