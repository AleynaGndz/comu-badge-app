export interface UniversityClub {
  id: string;
  nameTr: string;
  nameEn: string;
  descTr: string;
  descEn: string;
  memberCount?: number;
}

export interface UniversityItem {
  id: string;
  shortName: string;
  nameTr: string;
  nameEn: string;
  city: string;
  descTr: string;
  descEn: string;
  accentColor: string;
  clubs: UniversityClub[];
}

export const UNIVERSITIES_DATA: UniversityItem[] = [
  {
    id: "comu",
    shortName: "ÇOMÜ",
    nameTr: "Çanakkale Onsekiz Mart Üniversitesi",
    nameEn: "Çanakkale Onsekiz Mart University",
    city: "Çanakkale",
    descTr: "Web3, mühendislik ve öğrenci kulüpleriyle aktif kampüs ekosistemi.",
    descEn: "Active campus ecosystem with Web3, engineering, and student clubs.",
    accentColor: "from-purple-600 to-indigo-600",
    clubs: [
      {
        id: "muhendishane",
        nameTr: "Mühendishane Kulübü",
        nameEn: "Muhendishane Club",
        descTr: "Mühendislik, teknoloji zirveleri ve uygulamalı atölyeler.",
        descEn: "Engineering, tech summits, and hands-on workshops.",
      },
      {
        id: "yazilim",
        nameTr: "Yazılım Geliştirme Kulübü",
        nameEn: "Software Development Club",
        descTr: "Web3, mobil uygulama ve açık kaynak projeleri.",
        descEn: "Web3, mobile apps, and open-source projects.",
      },
      {
        id: "siber",
        nameTr: "Siber Güvenlik Kulübü",
        nameEn: "Cyber Security Club",
        descTr: "CTF yarışmaları, ağ güvenliği ve etik hacker eğitimleri.",
        descEn: "CTF competitions, network security, and ethical hacking.",
      },
    ],
  },
  {
    id: "agu",
    shortName: "AGÜ",
    nameTr: "Abdullah Gül Üniversitesi",
    nameEn: "Abdullah Gül University",
    city: "Kayseri",
    descTr: "Araştırma odaklı, küresel vizyonlu yeni nesil devlet üniversitesi.",
    descEn: "Research-oriented, globally minded next-generation public university.",
    accentColor: "from-rose-600 to-red-600",
    clubs: [
      {
        id: "agu-tech",
        nameTr: "AGÜ Teknoloji & Girişimcilik Kulübü",
        nameEn: "AGU Tech & Entrepreneurship Club",
        descTr: "Startup buluşmaları, hackathonlar ve inovasyon kampları.",
        descEn: "Startup meetups, hackathons, and innovation camps.",
      },
      {
        id: "agu-ieee",
        nameTr: "IEEE AGÜ Öğrenci Kulübü",
        nameEn: "IEEE AGU Student Club",
        descTr: "Elektrik, elektronik ve bilgisayar bilimleri etkinlikleri.",
        descEn: "Electrical, electronics, and computer science events.",
      },
    ],
  },
  {
    id: "itu",
    shortName: "İTÜ",
    nameTr: "İstanbul Teknik Üniversitesi",
    nameEn: "Istanbul Technical University",
    city: "İstanbul",
    descTr: "250 yılı aşkın mühendislik geleneği ve güçlü teknoloji kulüpleri.",
    descEn: "Over 250 years of engineering heritage and strong tech clubs.",
    accentColor: "from-blue-600 to-cyan-600",
    clubs: [
      {
        id: "itu-blockchain",
        nameTr: "İTÜ Blockchain Kulübü",
        nameEn: "ITU Blockchain Club",
        descTr: "Türkiye'nin ilk ve en büyük üniversite blokzincir kulübü.",
        descEn: "Turkey's first and largest university blockchain club.",
      },
      {
        id: "itu-acm",
        nameTr: "İTÜ ACM Öğrenci Kulübü",
        nameEn: "ITU ACM Student Club",
        descTr: "Algoritma yarışmaları, yapay zeka ve yazılım seminerleri.",
        descEn: "Algorithm contests, AI, and software seminars.",
      },
    ],
  },
  {
    id: "odtu",
    shortName: "ODTÜ",
    nameTr: "Orta Doğu Teknik Üniversitesi",
    nameEn: "Middle East Technical University",
    city: "Ankara",
    descTr: "Bilim, teknoloji ve özgür kampüs kültürüyle öncü araştırma üniversitesi.",
    descEn: "Pioneering research university known for science, tech, and campus culture.",
    accentColor: "from-red-600 to-orange-600",
    clubs: [
      {
        id: "odtu-cclub",
        nameTr: "ODTÜ Bilgisayar Kulübü (CCLUB)",
        nameEn: "METU Computer Club (CCLUB)",
        descTr: "Geleneksel programlama yarışmaları ve teknik eğitimler.",
        descEn: "Traditional programming contests and technical workshops.",
      },
      {
        id: "odtu-blockchain",
        nameTr: "ODTÜ Blockchain Kulübü",
        nameEn: "METU Blockchain Club",
        descTr: "Merkeziyetsiz sistemler, akıllı sözleşmeler ve Web3 araştırmaları.",
        descEn: "Decentralized systems, smart contracts, and Web3 research.",
      },
    ],
  },
];