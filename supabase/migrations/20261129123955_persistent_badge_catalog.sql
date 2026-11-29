-- Custom wallet sessions are authorized by the API; no direct Data API writes.
create table public.badge_catalog (
  badge_key text primary key check (length(badge_key) between 1 and 150 and btrim(badge_key) = badge_key),
  image_url text,
  metadata_uri text not null check (octet_length(metadata_uri) between 1 and 200),
  tr_title text check (length(tr_title) <= 150),
  en_title text check (length(en_title) <= 150),
  tr_desc text check (length(tr_desc) <= 2000),
  en_desc text check (length(en_desc) <= 2000),
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.badge_catalog enable row level security;
revoke all on public.badge_catalog from public, anon, authenticated;
grant select, insert on public.badge_catalog to service_role;

-- Reserve legacy keys in the same unique index without changing their metadata.
insert into public.badge_catalog (badge_key, metadata_uri) values
  ('dev3pack', 'https://sapphire-known-weasel-75.mypinata.cloud/ipfs/bafkreic54aau2emcpagapn2klojbrxglkkbstmgvejpl2zjv7kimukt5mi'),
  ('movie_night', 'https://sapphire-known-weasel-75.mypinata.cloud/ipfs/bafkreibnvt2ixxhqpmhbnsa5o2sclpf2iqampbty7kya25y23eqfntg3xi'),
  ('android', 'https://sapphire-known-weasel-75.mypinata.cloud/ipfs/bafkreieowczyvvk462gzbsbuwo6dpqes53lvtbjcj64sqvlprexl2ozxuy'),
  ('muhendislergunu', 'https://sapphire-known-weasel-75.mypinata.cloud/ipfs/bafkreibysaw74ksgljfzgx5obtbislnmwq7r7gywtkklwj7ko3yhuvbyei'),
  ('Tıpta Dijitalleşme', 'https://sapphire-known-weasel-75.mypinata.cloud/ipfs/bafkreidmkygolfwm3rfk3kcsqvpgxxrdq22npof26w5kqqrgolgyheew2q'),
  ('CoffeeTalk', 'https://sapphire-known-weasel-75.mypinata.cloud/ipfs/bafkreibos5bzp2c266cxrnsfjzyo4qudewmfibtjnpwsanhv5ok247xpaa');

-- Public reads are needed by NFT wallets. Uploads remain service-role-only.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('badge-assets', 'badge-assets', true, 2097152,
  array['image/png','image/jpeg','image/webp','image/gif','application/json']);
