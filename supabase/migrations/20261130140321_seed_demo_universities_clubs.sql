-- Sample catalog data requested for the test platform, based on lib/universities.ts.
-- No existing university, club, administrator or event is overwritten.
begin;
insert into public.universities(id,slug,short_name,name_tr,name_en,city,desc_tr,desc_en,accent_color,is_active)
select md5('unibadge:demo-university:'||source.slug)::uuid,source.*,true
from (values
  ('comu','ÇOMÜ','Çanakkale Onsekiz Mart Üniversitesi','Çanakkale Onsekiz Mart University','Çanakkale','Web3, mühendislik ve öğrenci kulüpleriyle aktif kampüs ekosistemi.','Active campus ecosystem with Web3, engineering, and student clubs.','from-purple-600 to-indigo-600'),
  ('agu','AGÜ','Abdullah Gül Üniversitesi','Abdullah Gül University','Kayseri','Araştırma odaklı, küresel vizyonlu yeni nesil devlet üniversitesi.','Research-oriented, globally minded next-generation public university.','from-rose-600 to-red-600'),
  ('itu','İTÜ','İstanbul Teknik Üniversitesi','Istanbul Technical University','İstanbul','250 yılı aşkın mühendislik geleneği ve güçlü teknoloji kulüpleri.','Over 250 years of engineering heritage and strong tech clubs.','from-blue-600 to-cyan-600'),
  ('odtu','ODTÜ','Orta Doğu Teknik Üniversitesi','Middle East Technical University','Ankara','Bilim, teknoloji ve özgür kampüs kültürüyle öncü araştırma üniversitesi.','Pioneering research university known for science, tech, and campus culture.','from-red-600 to-orange-600')
) as source(slug,short_name,name_tr,name_en,city,desc_tr,desc_en,accent_color)
on conflict(slug) do nothing;

insert into public.clubs(id,name,university_id,name_tr,name_en,desc_tr,desc_en,is_active)
select case when source.club_slug='muhendishane' then '5d324a43-c758-43d2-b598-ba5fcdc1b51d'::uuid
  else md5('unibadge:demo-club:'||source.university_slug||':'||source.club_slug)::uuid end,
  source.name_tr,u.id,source.name_tr,source.name_en,source.desc_tr,source.desc_en,true
from (values
  ('comu','muhendishane','Mühendishane Kulübü','Muhendishane Club','Örnek kulüp kaydı — Mühendislik, teknoloji zirveleri ve uygulamalı atölyeler.','Sample club entry — Engineering, tech summits, and hands-on workshops.'),
  ('comu','yazilim','Yazılım Geliştirme Kulübü','Software Development Club','Örnek kulüp kaydı — Web3, mobil uygulama ve açık kaynak projeleri.','Sample club entry — Web3, mobile apps, and open-source projects.'),
  ('comu','siber','Siber Güvenlik Kulübü','Cyber Security Club','Örnek kulüp kaydı — CTF yarışmaları, ağ güvenliği ve etik hacker eğitimleri.','Sample club entry — CTF competitions, network security, and ethical hacking.'),
  ('agu','agu-tech','AGÜ Teknoloji & Girişimcilik Kulübü','AGU Tech & Entrepreneurship Club','Örnek kulüp kaydı — Startup buluşmaları, hackathonlar ve inovasyon kampları.','Sample club entry — Startup meetups, hackathons, and innovation camps.'),
  ('agu','agu-ieee','IEEE AGÜ Öğrenci Kulübü','IEEE AGU Student Club','Örnek kulüp kaydı — Elektrik, elektronik ve bilgisayar bilimleri etkinlikleri.','Sample club entry — Electrical, electronics, and computer science events.'),
  ('itu','itu-blockchain','İTÜ Blockchain Kulübü','ITU Blockchain Club','Örnek kulüp kaydı — Türkiye''nin ilk ve en büyük üniversite blokzincir kulübü.','Sample club entry — Turkey''s first and largest university blockchain club.'),
  ('itu','itu-acm','İTÜ ACM Öğrenci Kulübü','ITU ACM Student Club','Örnek kulüp kaydı — Algoritma yarışmaları, yapay zeka ve yazılım seminerleri.','Sample club entry — Algorithm contests, AI, and software seminars.'),
  ('odtu','odtu-cclub','ODTÜ Bilgisayar Kulübü (CCLUB)','METU Computer Club (CCLUB)','Örnek kulüp kaydı — Geleneksel programlama yarışmaları ve teknik eğitimler.','Sample club entry — Traditional programming contests and technical workshops.'),
  ('odtu','odtu-blockchain','ODTÜ Blockchain Kulübü','METU Blockchain Club','Örnek kulüp kaydı — Merkeziyetsiz sistemler, akıllı sözleşmeler ve Web3 araştırmaları.','Sample club entry — Decentralized systems, smart contracts, and Web3 research.')
) as source(university_slug,club_slug,name_tr,name_en,desc_tr,desc_en)
join public.universities u on u.slug=source.university_slug
where not exists(select 1 from public.clubs c where c.university_id=u.id and (c.name=source.name_tr or c.name_tr=source.name_tr))
on conflict(id) do nothing;
commit;
