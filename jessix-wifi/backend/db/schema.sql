-- ============================================================
-- Jessix WiFi - billing tables
-- Runs after radius_schema.sql. Safe to run more than once.
-- All money is stored in whole Uganda Shillings (UGX, no decimals).
-- ============================================================

-- Vendors: resellers / hotspot site owners who earn commission.
CREATE TABLE IF NOT EXISTS vendors (
    id              serial PRIMARY KEY,
    name            text NOT NULL,
    business_name   text,
    phone           text,
    email           text,
    -- Percentage of each sale the vendor keeps (0 - 100).
    commission_rate numeric(5,2) NOT NULL DEFAULT 10 CHECK (commission_rate >= 0 AND commission_rate <= 100),
    status          text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    created_at      timestamptz NOT NULL DEFAULT now()
);

-- Staff who log into the React dashboards.
CREATE TABLE IF NOT EXISTS staff_users (
    id             serial PRIMARY KEY,
    name           text NOT NULL,
    email          text NOT NULL UNIQUE,
    phone          text,
    password_hash  text NOT NULL,
    role           text NOT NULL CHECK (role IN ('admin', 'vendor')),
    vendor_id      integer REFERENCES vendors(id) ON DELETE CASCADE,
    active         boolean NOT NULL DEFAULT true,
    last_login_at  timestamptz,
    created_at     timestamptz NOT NULL DEFAULT now(),
    CHECK (role = 'admin' OR vendor_id IS NOT NULL)
);

-- Hotspot sites. Each site is one MikroTik router, registered as a RADIUS client in "nas".
CREATE TABLE IF NOT EXISTS sites (
    id          serial PRIMARY KEY,
    code        text NOT NULL UNIQUE,              -- short code used in the portal URL, e.g. "mubs-main"
    name        text NOT NULL,
    location    text,
    vendor_id   integer REFERENCES vendors(id) ON DELETE SET NULL,  -- NULL = owned by Jessix itself
    nas_id      integer REFERENCES nas(id) ON DELETE SET NULL,
    router_ip   text NOT NULL,                     -- IP the router uses to talk to FreeRADIUS
    status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
    created_at  timestamptz NOT NULL DEFAULT now()
);

-- Time-based internet packages.
CREATE TABLE IF NOT EXISTS packages (
    id               serial PRIMARY KEY,
    name             text NOT NULL,
    description      text,
    duration_minutes integer NOT NULL CHECK (duration_minutes > 0),
    price            integer NOT NULL CHECK (price >= 0),
    devices          integer NOT NULL DEFAULT 1 CHECK (devices > 0),   -- Simultaneous-Use
    rate_limit       text,                                             -- optional MikroTik rate limit, e.g. "2M/2M"
    active           boolean NOT NULL DEFAULT true,
    sort_order       integer NOT NULL DEFAULT 0,
    created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customers (
    id          serial PRIMARY KEY,
    phone       text NOT NULL UNIQUE,
    name        text,
    created_at  timestamptz NOT NULL DEFAULT now()
);

-- An access account: one purchased package = one access code that logs in through FreeRADIUS.
CREATE TABLE IF NOT EXISTS subscriptions (
    id            serial PRIMARY KEY,
    customer_id   integer REFERENCES customers(id) ON DELETE SET NULL,
    package_id    integer NOT NULL REFERENCES packages(id),
    site_id       integer REFERENCES sites(id) ON DELETE SET NULL,
    vendor_id     integer REFERENCES vendors(id) ON DELETE SET NULL,
    username      text NOT NULL UNIQUE,
    password      text NOT NULL,
    source        text NOT NULL CHECK (source IN ('mobile_money', 'voucher', 'cash', 'admin')),
    status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'disabled')),
    mac_address   text,
    activated_at  timestamptz NOT NULL DEFAULT now(),
    expires_at    timestamptz NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS subscriptions_status_expires_idx ON subscriptions (status, expires_at);
CREATE INDEX IF NOT EXISTS subscriptions_customer_idx ON subscriptions (customer_id);

CREATE TABLE IF NOT EXISTS voucher_batches (
    id          serial PRIMARY KEY,
    vendor_id   integer REFERENCES vendors(id) ON DELETE CASCADE,
    package_id  integer NOT NULL REFERENCES packages(id),
    quantity    integer NOT NULL,
    note        text,
    created_by  integer REFERENCES staff_users(id) ON DELETE SET NULL,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vouchers (
    id               serial PRIMARY KEY,
    code             text NOT NULL UNIQUE,
    batch_id         integer REFERENCES voucher_batches(id) ON DELETE CASCADE,
    package_id       integer NOT NULL REFERENCES packages(id),
    vendor_id        integer REFERENCES vendors(id) ON DELETE CASCADE,
    price            integer NOT NULL,                 -- price at the time it was printed
    status           text NOT NULL DEFAULT 'unused' CHECK (status IN ('unused', 'used', 'void')),
    subscription_id  integer REFERENCES subscriptions(id) ON DELETE SET NULL,
    used_at          timestamptz,
    created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS vouchers_vendor_status_idx ON vouchers (vendor_id, status);

-- Every sale, whatever the payment method.
CREATE TABLE IF NOT EXISTS transactions (
    id                 serial PRIMARY KEY,
    reference          text NOT NULL UNIQUE,
    method             text NOT NULL CHECK (method IN ('mobile_money', 'voucher', 'cash')),
    status             text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed')),
    amount             integer NOT NULL CHECK (amount >= 0),
    vendor_commission  integer NOT NULL DEFAULT 0,
    customer_id        integer REFERENCES customers(id) ON DELETE SET NULL,
    phone              text,
    network            text,                         -- MTN / AIRTEL for mobile money
    package_id         integer NOT NULL REFERENCES packages(id),
    site_id            integer REFERENCES sites(id) ON DELETE SET NULL,
    vendor_id          integer REFERENCES vendors(id) ON DELETE SET NULL,
    subscription_id    integer REFERENCES subscriptions(id) ON DELETE SET NULL,
    voucher_id         integer REFERENCES vouchers(id) ON DELETE SET NULL,
    provider           text,                         -- simulator / flutterwave
    provider_ref       text,
    mac_address        text,
    failure_reason     text,
    recorded_by        integer REFERENCES staff_users(id) ON DELETE SET NULL,
    created_at         timestamptz NOT NULL DEFAULT now(),
    completed_at       timestamptz
);
CREATE INDEX IF NOT EXISTS transactions_created_idx ON transactions (created_at);
CREATE INDEX IF NOT EXISTS transactions_vendor_idx ON transactions (vendor_id, status);

-- Money moving between Jessix and a vendor.
--   payout     : Jessix paid the vendor (their commission on mobile money sales)
--   remittance : the vendor handed Jessix its share of cash / voucher sales
CREATE TABLE IF NOT EXISTS settlements (
    id           serial PRIMARY KEY,
    vendor_id    integer NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
    type         text NOT NULL CHECK (type IN ('payout', 'remittance')),
    amount       integer NOT NULL CHECK (amount > 0),
    note         text,
    recorded_by  integer REFERENCES staff_users(id) ON DELETE SET NULL,
    created_at   timestamptz NOT NULL DEFAULT now()
);

