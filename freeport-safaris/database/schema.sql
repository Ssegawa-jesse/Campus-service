-- Freeport Safaris East African Ltd - PostgreSQL / Supabase schema
-- Run once in the Supabase SQL editor (or psql) before starting the server with DATABASE_URL set.
-- The server seeds tours, sample blog posts and the two admin accounts on first start.

create extension if not exists pgcrypto;

create table if not exists tours (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  country text not null,
  destination text not null,
  category text not null,
  duration_days integer not null check (duration_days > 0),
  price_usd numeric(10,2) not null default 0,
  summary text not null,
  description text default '',
  highlights jsonb not null default '[]',
  itinerary jsonb not null default '[]',
  includes jsonb not null default '[]',
  excludes jsonb not null default '[]',
  cover_image text,
  gallery jsonb not null default '[]',
  featured boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  category text not null default 'Safari Diaries',
  excerpt text,
  content text not null,
  cover_image text,
  images jsonb not null default '[]',
  author text,
  published boolean not null default true,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists posts_published_idx on posts (published, published_at desc);

create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  name text not null,
  email text not null,
  body text not null,
  status text not null default 'pending' check (status in ('pending', 'approved')),
  created_at timestamptz not null default now()
);
create index if not exists comments_post_idx on comments (post_id, status);

create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  country text,
  rating integer not null check (rating between 1 and 5),
  title text,
  body text not null,
  tour_id uuid references tours(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'approved')),
  created_at timestamptz not null default now()
);

create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null,
  full_name text not null,
  email text not null,
  phone text not null,
  tour_id uuid references tours(id) on delete set null,
  tour_title text not null,
  travel_date date not null,
  adults integer not null default 1,
  children integer not null default 0,
  special_requests text,
  status text not null default 'Pending' check (status in ('Pending', 'Confirmed', 'Cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists bookings_status_idx on bookings (status, created_at desc);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  subject text,
  type text not null default 'general' check (type in ('general', 'custom_trip', 'assistant')),
  body text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists admins (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  name text not null,
  role text,
  password_hash text not null,
  created_at timestamptz not null default now()
);

-- The server connects with the database owner role, so Row Level Security is not required for it.
-- Enable RLS without policies so the public Supabase anon key cannot read these tables directly.
alter table tours enable row level security;
alter table posts enable row level security;
alter table comments enable row level security;
alter table reviews enable row level security;
alter table bookings enable row level security;
alter table messages enable row level security;
alter table admins enable row level security;
