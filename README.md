# 🎓 UniBadge — Campus Badges & Sponsor Rewards

**A multi-university Web3 campus engagement platform built on Solana that turns university event attendance into verifiable Compressed NFT (cNFT) badges and local sponsor rewards, powered by Metaplex Bubblegum.**

*Built for the Dev3pack Global Hackathon – Çanakkale Build Station (YGK & Comuchain).*

---

## 🚀 Integration & Platform Status

All core frontend, Web3 wallet, and backend API integrations are live and tested on **Solana Devnet**:
* **Wallet Auth & Session Integrity:** Phantom wallet signature login (`POST /api/auth/nonce`, `POST /api/users`), HTTP-only JWT cookies, and automatic session cleanup on disconnect/account switch.
* **Event & Live QR Attendance:** Dynamic event creation, catalog badge assignment, live QR generation (`/api/events/qr`), and in-browser QR scanning with HTTP `202` polling until on-chain `200` confirmation (`/api/claim`).
* **Stake-to-Attend Custody Flow:** Confirmed `0.5 SOL` Devnet deposit preparation/submission (`/api/rsvp`, `/api/rsvp/confirm`), automatic QR check-in refunds, and admin-triggered equal no-show pool distribution (`/api/events/distribute`).
* **Sponsor Rewards & One-Time Coupons:** Live sponsor campaign management (`/api/rewards`), badge-gated eligibility checks (`/api/rewards/eligibility`), and single-use student coupon generation & redemption (`/api/coupons`, `/api/coupons/redeem`).
* **Multi-Campus & Bilingual UI:** Full Turkish (`TR`) and English (`EN`) localization, Dark/Light theme switching, mobile-responsive drawer navigation, and dedicated pages for Universities, Clubs, Sponsors, Badges, Events, and User Profiles.

---

## 🎯 The Problem

University student clubs still rely on manual, fragmented, and easily forged processes to track event attendance and issue certificates. Meanwhile, local sponsors (cafes, businesses) supporting campus events lack a transparent way to verify whether their perks and discounts actually reach participating students.

## 💡 The Solution

**UniBadge** transforms campus event participation into on-chain, verifiable **Compressed NFT (cNFT)** badges in seconds:
1. **Event & Badge Management (`/admin`, `/admin/badges`):** Club administrators create events, assign or define custom cNFT badge designs, generate live attendance QR codes, and manage attendance deposit distributions.
2. **Instant Badge Claiming (`/claim`, `/events/[id]`):** Students inspect event countdowns, commit attendance deposits if required, scan the venue QR code, and mint their cNFT badge directly to their Phantom wallet.
3. **Sponsor Perks & Verification (`/sponsors`, `/sponsor`, `/scan`):** Students unlock campus discounts based on their verified earned badge balance and generate single-use coupon codes redeemed by local businesses.

---

## ⚡ Key Technical Highlights

* **Ultra-Low-Cost cNFT Minting:** Powered by **Metaplex Bubblegum V2, Umi, and Merkle Trees** on Solana Devnet, enabling scalable badge distribution to thousands of students at minimal cost.
* **Cryptographic Security:** Uses **TweetNaCl** (Ed25519 signature verification), **bs58**, and **JOSE (JWT)** for secure wallet authentication and session integrity.
* **End-to-End QR Experience:** Dynamic QR generation (`qrcode.react`) paired with a built-in browser QR scanner (`html5-qrcode`) on `/claim` and `/scan`—no external scanner app required.
* **Decentralized Metadata:** Badge artwork and JSON metadata are hosted on **IPFS via Pinata** and mapped via Supabase catalog & `badges.json`.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & UI** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons |
| **Blockchain & cNFT** | Solana (Devnet), `@solana/web3.js`, Metaplex Bubblegum (`mpl-bubblegum`), Metaplex Umi |
| **Wallet & Auth** | Solana Wallet Adapter (Phantom), `tweetnacl`, `bs58`, `jose` (JWT) |
| **Database & API** | Supabase (`@supabase/supabase-js`), Next.js Route Handlers |
| **QR & Storage** | `qrcode.react`, `html5-qrcode`, Pinata (IPFS) |

---

## 📂 Project Structure

```text
unibadge/
├── app/
│   ├── admin/                  # Event management, live QR, deposit reconciliation & badge catalog
│   ├── api/                    # Next.js Route Handlers (auth, badges, claim, clubs, coupons, events, rewards, rsvp)
│   ├── badges/                 # Collectible & earned cNFT badge catalog
│   ├── claim/                  # QR-triggered attendance, 0.5 SOL deposit & cNFT minting flow
│   ├── clubs/                  # Campus student clubs directory & club detail pages
│   ├── events/[id]/            # Event details, live countdown timer & reward badge preview
│   ├── profile/                # Student Web3 wallet summary, earned badges, coupons & academic info
│   ├── scan/                   # In-browser QR scanner and verification page
│   ├── sponsor/                # Sponsor dashboard for creating campaigns & redeeming student coupons
│   ├── sponsors/               # Public campus sponsors & active reward campaigns showcase
│   ├── universities/           # Participating universities & campus club directories
│   ├── WalletContextProvider.tsx
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx                # Main dashboard, wallet session, collection, rewards & event feed
├── components/
│   └── Navbar.tsx              # Responsive desktop/mobile navigation, TR/EN switcher & theme toggle
├── context/
│   └── AppSettingsContext.tsx  # Global language, theme, and campus filter state
├── hooks/
│   ├── useClubSocial.ts        # Club follow & profile preference hooks
│   └── useUniversities.ts      # Live university & club directory hook
├── lib/                        # Solana minting, custody deposits, Supabase & auth helpers
├── public/                     # Static visual assets
└── badges.json                 # Pinata (IPFS) badge metadata mapping