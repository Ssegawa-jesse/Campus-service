# Jessix WiFi: hotspot billing system

Jessix WiFi sells time-based internet access on MikroTik hotspots. Customers pay with **MTN / Airtel Mobile Money**, a **printed voucher** or **cash** at a vendor. Every sale becomes an **access code** that logs in through **FreeRADIUS**, which also tracks sessions and enforces the time limit.

| Technology | Used for | Folder |
|---|---|---|
| HTML, CSS, JavaScript | Customer portal (hotspot login page) | `portal/` |
| React (Vite) | Administrator and vendor dashboards | `dashboard/` |
| Node.js + Express.js | REST API, payments, billing logic | `backend/` |
| PostgreSQL | Customers, packages, transactions, and the FreeRADIUS tables | `backend/db/` |
| FreeRADIUS 3 | Login (authentication) and session tracking (accounting) | `freeradius/` |

---

## 1. How it works

```
 Customer phone ──WiFi──► MikroTik hotspot ──RADIUS (1812/1813)──► FreeRADIUS
        │                       │ redirects to portal                   │ reads/writes
        ▼                       ▼                                       ▼
 Portal (HTML/JS) ──HTTPS──► Node.js/Express API ──────────────► PostgreSQL
                                 ▲          ▲
             React dashboards ───┘          └── Mobile Money (Flutterwave) webhook
```

1. A customer joins the WiFi. MikroTik shows `login.html`, which opens the **Jessix portal** with the site code and the router's login address.
2. The customer either:
   - **buys a package** with Mobile Money: they get a USSD prompt, enter their PIN, and the portal waits for confirmation, or
   - **enters a voucher** code bought from a vendor, or
   - **enters an access code** they already have.
3. The API creates a **subscription**: an 8-character access code written to FreeRADIUS' `radcheck` table, with
   - `Cleartext-Password` (the code itself),
   - `Expiration` (purchase time plus the package duration),
   - `Simultaneous-Use` (number of devices).
4. The portal logs the customer in on the router automatically. FreeRADIUS accepts the code and sends `Session-Timeout`, so MikroTik disconnects them when their time runs out. The router reports sessions to `radacct`, which appear as **Online now** in the dashboards.
5. The customer also gets the code by SMS, so they can reconnect until it expires.

### Vendors and money
Vendors are both **resellers** and **hotspot owners**. Each has a commission rate, for example 15%.

| Sale | Who receives the money | Effect on vendor balance |
|---|---|---|
| Mobile Money at a vendor's site | Jessix | Jessix owes the vendor their commission |
| Voucher made by the vendor | Vendor (sold for cash) | Vendor owes Jessix the price minus commission |
| Cash sale by the vendor | Vendor | Vendor owes Jessix the price minus commission |

Admins record **payouts** (Jessix paid the vendor) and **remittances** (the vendor paid Jessix) under *Settlements*. Each vendor sees their own position under *My earnings*.

### What each dashboard can do
**Administrator:** overview and revenue chart, transactions (filter and export to CSV), cash sale, access codes (disable, give free access), vouchers (generate, print, cancel), online sessions (disconnect), customers, vendors (create, suspend, commission), settlements, sites and routers (including a MikroTik setup script), packages, admin users.

**Vendor:** overview with their balance, cash sale, vouchers (generate and print), sales, access codes, online sessions at their sites, their sites, and earnings.

---

## 2. Run it on your computer (development)

You need **Node.js 18+** and **PostgreSQL 14+**. FreeRADIUS only runs on Linux. On Windows, use **WSL (Ubuntu)** or Docker for it (section 4). You can build and test everything except router logins without FreeRADIUS.

### 2.1 Database
```bash
psql -U postgres -c "CREATE USER jessix WITH PASSWORD 'jessix';"
psql -U postgres -c "CREATE DATABASE jessix OWNER jessix;"
psql -U postgres -c "CREATE DATABASE jessix_test OWNER jessix;"
```

### 2.2 Backend API
```bash
cd backend
npm install
cp .env.example .env          # on Windows: copy .env.example .env
npm run setup                 # creates all tables, the first admin and 5 starter packages
node scripts/seed.js --demo   # optional: demo vendor + demo site
npm run dev                   # http://localhost:4000
```

### 2.3 Dashboard
```bash
cd dashboard
npm install
npm run dev                   # http://localhost:5173/dashboard/
```
Log in with `admin@jessix.local` / `ChangeMe123!` (from `.env`), and change the password right away. With `--demo` there is also a vendor login: `vendor@jessix.local` / `Vendor123!`.

To serve everything from the API on one port, run `npm run build` in `dashboard/`. The API then serves it at `http://localhost:4000/dashboard/`.

### 2.4 Customer portal
Open `http://localhost:4000/portal/?site=demo`. In **simulator** mode (the default) a payment is approved after 5 seconds and no money moves. Numbers ending in `000` are declined, so you can test failures.

### 2.5 Tests
```bash
cd backend
npm test        # 15 end-to-end API tests against the jessix_test database
```

---

## 3. Production install (Ubuntu 22.04 / 24.04 server)

These are the steps the project was tested with.

```bash
# 1. Packages
sudo apt update
sudo apt install -y postgresql freeradius freeradius-postgresql freeradius-utils nginx
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs

# 2. Database (use a strong password)
sudo -u postgres psql -c "CREATE USER jessix WITH PASSWORD 'STRONG_DB_PASSWORD';"
sudo -u postgres psql -c "CREATE DATABASE jessix OWNER jessix;"

# 3. Application
sudo mkdir -p /opt && cd /opt && sudo git clone <your repository> jessix && cd jessix/jessix-wifi
cd backend && npm ci --omit=dev && cp .env.example .env
nano .env        # set DATABASE_URL, JWT_SECRET, ADMIN_*, PUBLIC_URL, NODE_ENV=production
npm run setup
cd ../dashboard && npm ci && npm run build

# 4. FreeRADIUS (uses the same database)
cd ../freeradius && sudo ./install.sh
sudo nano /etc/default/freeradius   # set JESSIX_DB_PASS to STRONG_DB_PASSWORD
sudo freeradius -XC                 # must end with "Configuration appears to be OK"
sudo systemctl restart freeradius
```

Run the API as a service in `/etc/systemd/system/jessix.service`:
```ini
[Unit]
Description=Jessix WiFi API
After=network.target postgresql.service

[Service]
WorkingDirectory=/opt/jessix/jessix-wifi/backend
ExecStart=/usr/bin/node src/server.js
Restart=always
User=www-data
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```
```bash
sudo systemctl enable --now jessix
```
Put nginx in front with HTTPS (for example with Certbot), proxying `https://portal.yourdomain.com` to `http://127.0.0.1:4000`.

**Firewall:** open TCP 443 to the internet, and UDP 1812/1813 **only from your routers' IPs**.

**After adding or changing a site**, run `sudo systemctl restart freeradius`. FreeRADIUS reads the router list (`nas` table) only at start-up.

---

## 4. Docker (alternative)

```bash
docker compose up -d --build
```
This starts PostgreSQL, the API (with portal and dashboard) on port 4000, and FreeRADIUS on UDP 1812/1813. Edit the passwords and `JWT_SECRET` in `docker-compose.yml` first.

> Note: the Docker files were written to match the tested Ubuntu setup but have not been run yet. If something fails, use section 3.

---

## 5. Connect a MikroTik hotspot

1. On the router, create a hotspot if there isn't one: `/ip hotspot setup`.
2. In the admin dashboard, go to **Sites & routers → Add site**:
   - **Site code:** for example `mubs-main`.
   - **Router IP:** the address FreeRADIUS sees the router's requests come from.
   - **RADIUS secret:** use *Generate*.
   - **Owner:** a vendor, or Jessix.
3. Restart FreeRADIUS.
4. Click **Router setup** next to the site and paste the script into the MikroTik terminal (replace `<FREERADIUS_SERVER_IP>`). It
   - points the hotspot at FreeRADIUS,
   - turns on accounting (5-minute updates),
   - turns on disconnect requests (port 3799),
   - adds the portal to the walled garden.
5. Edit `portal/mikrotik/login.html`: set `PORTAL_URL` and `SITE_CODE`. Upload it and `alogin.html` to the router's `hotspot` folder (Files).
6. Test it: connect a phone, buy the cheapest package, and check that it appears under **Online now**.

You can also test from the server without a router:
```bash
radtest <ACCESS_CODE> <ACCESS_CODE> 127.0.0.1 0 testing123
```

---

## 6. Go live with real Mobile Money (Flutterwave)

1. Create a Flutterwave business account. Complete KYC for Uganda (UGX Mobile Money).
2. In the Flutterwave dashboard:
   - **Settings → API keys:** copy the **secret key**.
   - **Settings → Webhooks:**
     - URL: `https://portal.yourdomain.com/api/payments/flutterwave/webhook`
     - Secret hash: a random string of your choice.
3. In `backend/.env`:
   ```
   PAYMENT_PROVIDER=flutterwave
   FLW_SECRET_KEY=FLWSECK-...
   FLW_WEBHOOK_HASH=<the secret hash you chose>
   ```
4. Restart the API and add `*.flutterwave.com` to the MikroTik walled garden.

Every payment is confirmed with Flutterwave's API, using the webhook and polling as backup, before access is given. A payment that is never confirmed is marked failed after 30 minutes. Admins can press **Check again** on a pending transaction.

**SMS:** set `SMS_PROVIDER=africastalking` with `AT_USERNAME`, `AT_API_KEY` and, optionally, `AT_SENDER_ID` to text customers their access code. Otherwise the message is only written to the server log.

---

## 7. API summary

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/change-password` |
| Portal (public) | `GET /api/portal/packages?site=`, `POST /api/portal/pay`, `GET /api/portal/pay/:reference`, `POST /api/portal/voucher`, `POST /api/portal/check` |
| Payments | `POST /api/payments/flutterwave/webhook` |
| Admin | `/api/admin/stats`, `vendors`, `users`, `sites`, `packages`, `customers`, `transactions`, `sales/cash`, `subscriptions`, `vouchers`, `voucher-batches`, `sessions`, `settlements` |
| Vendor | `/api/vendor/stats`, `profile`, `sites`, `packages`, `sales/cash`, `transactions`, `subscriptions`, `vouchers`, `voucher-batches`, `sessions`, `account` |

Admin and vendor routes need `Authorization: Bearer <token>` from login. Vendor routes only ever return that vendor's own data.

## 8. Project layout
```
jessix-wifi/
├── backend/            Express API
│   ├── db/             radius_schema.sql (official FreeRADIUS tables) + schema.sql (billing tables)
│   ├── scripts/        migrate.js, seed.js
│   ├── src/
│   │   ├── routes/     auth, portal, payments, admin, vendor
│   │   ├── services/   billing, radius, reports, sms, payments/(simulator, flutterwave)
│   │   └── middleware/ auth (JWT + roles), validation, errors
│   └── tests/          end-to-end API tests
├── dashboard/          React admin + vendor dashboards
├── portal/             customer portal + mikrotik/login.html, alogin.html
├── freeradius/         sql module, virtual server, install.sh
├── Dockerfile, docker-compose.yml
└── README.md
```

## 9. Security checklist before launch
- Change `ADMIN_PASSWORD` after the first login, and set a long random `JWT_SECRET`.
- Use a strong PostgreSQL password, and don't expose port 5432 to the internet.
- Serve the portal and dashboard over HTTPS.
- Allow RADIUS ports only from your routers, and give every site its own RADIUS secret.
- Back up the database daily, for example with `pg_dump jessix > jessix-$(date +%F).sql`.
