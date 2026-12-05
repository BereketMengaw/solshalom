-- Sol Shalom admin backend: products, gallery, homepage category tiles, photo bucket.
-- Visitors can read; only users listed in public.admins can change anything.

create table public.admins (
	user_id uuid primary key references auth.users (id) on delete cascade,
	created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
	select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create policy "admins see the admin list" on public.admins
	for select to authenticated using (public.is_admin());

-- Products
create table public.products (
	id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	code text not null,
	name text not null,
	category text not null,
	summary text not null default '',
	features text[] not null default '{}',
	specs jsonb not null default '[]',      -- [["Size", "120 × 60 cm"], ...]
	images text[] not null default '{}',    -- "/products/x-1.jpg" (bundled) or a storage path "products/<id>/<file>.jpg"
	published boolean not null default true,
	sort_order integer not null default 0,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
alter table public.products enable row level security;

create policy "anyone reads published products" on public.products
	for select using (published or public.is_admin());
create policy "admins insert products" on public.products
	for insert to authenticated with check (public.is_admin());
create policy "admins update products" on public.products
	for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins delete products" on public.products
	for delete to authenticated using (public.is_admin());

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
	new.updated_at = now();
	return new;
end;
$$;
create trigger products_touch before update on public.products
	for each row execute function public.touch_updated_at();

-- "Inside Sol Shalom" gallery
create table public.gallery_images (
	id uuid primary key default gen_random_uuid(),
	src text not null,
	alt text not null default '',
	sort_order integer not null default 0,
	created_at timestamptz not null default now()
);
alter table public.gallery_images enable row level security;

create policy "anyone reads gallery" on public.gallery_images for select using (true);
create policy "admins insert gallery" on public.gallery_images
	for insert to authenticated with check (public.is_admin());
create policy "admins update gallery" on public.gallery_images
	for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins delete gallery" on public.gallery_images
	for delete to authenticated using (public.is_admin());

-- Homepage "Shop by category" tile images
create table public.category_covers (
	category_id text primary key,
	image text not null,
	updated_at timestamptz not null default now()
);
alter table public.category_covers enable row level security;

create policy "anyone reads covers" on public.category_covers for select using (true);
create policy "admins insert covers" on public.category_covers
	for insert to authenticated with check (public.is_admin());
create policy "admins update covers" on public.category_covers
	for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins delete covers" on public.category_covers
	for delete to authenticated using (public.is_admin());

-- Photo bucket: public to view, admins only to upload or delete. 5 MB cap per file.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "admins upload photos" on storage.objects
	for insert to authenticated with check (bucket_id = 'photos' and public.is_admin());
create policy "admins update photos" on storage.objects
	for update to authenticated using (bucket_id = 'photos' and public.is_admin());
create policy "admins delete photos" on storage.objects
	for delete to authenticated using (bucket_id = 'photos' and public.is_admin());
