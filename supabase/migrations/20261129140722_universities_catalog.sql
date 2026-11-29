begin;
create table public.universities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z][a-z0-9-]{0,63}$'),
  short_name text not null check (length(btrim(short_name)) between 1 and 40),
  name_tr text not null check (length(btrim(name_tr)) between 1 and 200),
  name_en text not null check (length(btrim(name_en)) between 1 and 200),
  city text not null check (length(btrim(city)) between 1 and 100),
  desc_tr text not null default '' check (length(desc_tr) <= 2000),
  desc_en text not null default '' check (length(desc_en) <= 2000),
  accent_color text check (length(accent_color) <= 120),
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.universities enable row level security;
revoke all on public.universities from public, anon, authenticated;
grant select on public.universities to service_role;

alter table public.clubs
  add column university_id uuid references public.universities(id) on delete restrict,
  add column name_tr text check (length(name_tr) <= 200),
  add column name_en text check (length(name_en) <= 200),
  add column desc_tr text not null default '' check (length(desc_tr) <= 2000),
  add column desc_en text not null default '' check (length(desc_en) <= 2000),
  add column is_active boolean not null default true;
create index clubs_university_id_idx on public.clubs(university_id);

insert into public.universities(slug,short_name,name_tr,name_en,city,desc_tr,desc_en,accent_color,is_active)
values ('comu','ÇOMÜ','Çanakkale Onsekiz Mart Üniversitesi','Çanakkale Onsekiz Mart University','Çanakkale',
  'Web3, mühendislik ve öğrenci kulüpleriyle aktif kampüs ekosistemi.',
  'Active campus ecosystem with Web3, engineering, and student clubs.',
  'from-purple-600 to-indigo-600',true);
-- Match the verified existing club only; do not assign unrelated clubs by name.
update public.clubs set university_id=(select id from public.universities where slug='comu'),
  name_tr=name, name_en='Muhendishane Club'
where id='5d324a43-c758-43d2-b598-ba5fcdc1b51d' and name='Mühendishane' and university_id is null;
commit;
