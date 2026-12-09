-- Könyvespolc - Supabase PostgreSQL séma (FTS + Trigram keresés + RLS)
-- Másold be és futtasd le a Supabase Dashboard -> SQL Editor menüpontban.

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  isbn text,
  title text not null,
  subtitle text,
  authors text[] not null default '{}',
  publisher text,
  published_year integer,
  page_count integer,
  language text not null default 'hu',
  cover_url text,
  shelf_location text,
  read_status text not null default 'unread'
    check (read_status in ('unread', 'reading', 'read', 'wishlist')),
  rating smallint check (rating is null or (rating >= 1 and rating <= 5)),
  tags text[] not null default '{}',
  notes text,
  lent_to text,
  lent_at date,
  copies integer not null default 1 check (copies >= 1),
  search_vector tsvector,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Automatikus updated_at és teljes szöveges kereső vektor (magyar ékezetbarát 'simple' szótárral)
create or replace function public.books_before_write()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  new.search_vector :=
    setweight(to_tsvector('simple', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(array_to_string(new.authors, ' '), '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(new.isbn, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(new.subtitle, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(new.shelf_location, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(array_to_string(new.tags, ' '), '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(new.publisher, '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(new.lent_to, '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(new.notes, '')), 'D');
  return new;
end;
$$;

drop trigger if exists trg_books_before_write on public.books;
create trigger trg_books_before_write
  before insert or update on public.books
  for each row
  execute function public.books_before_write();

-- Indexek a gyors lekérdezéshez és duplikátum-ellenőrzéshez
create index if not exists idx_books_created_by on public.books (created_by);
create index if not exists idx_books_isbn on public.books (isbn) where isbn is not null;
create index if not exists idx_books_search_vector on public.books using gin (search_vector);
create index if not exists idx_books_title_trgm on public.books using gin (title gin_trgm_ops);
create index if not exists idx_books_shelf on public.books (shelf_location) where shelf_location is not null;
create index if not exists idx_books_lent on public.books (lent_to) where lent_to is not null;
create index if not exists idx_books_updated_at on public.books (updated_at desc);

-- Row Level Security: minden bejelentkezett fiók szigorúan csak a saját könyveit látja és szerkeszti
alter table public.books enable row level security;

drop policy if exists "Authenticated users can read books" on public.books;
create policy "Authenticated users can read books"
  on public.books for select
  to authenticated
  using (auth.uid() = created_by);

drop policy if exists "Authenticated users can insert books" on public.books;
create policy "Authenticated users can insert books"
  on public.books for insert
  to authenticated
  with check (auth.uid() = created_by);

drop policy if exists "Authenticated users can update books" on public.books;
create policy "Authenticated users can update books"
  on public.books for update
  to authenticated
  using (auth.uid() = created_by)
  with check (auth.uid() = created_by);

drop policy if exists "Authenticated users can delete books" on public.books;
create policy "Authenticated users can delete books"
  on public.books for delete
  to authenticated
  using (auth.uid() = created_by);
