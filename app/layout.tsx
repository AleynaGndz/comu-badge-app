import type { Metadata } from "next";
import { Inter } from "next/font/google";
import WalletContextProvider from "./WalletContextProvider";
import { AppSettingsProvider } from "../context/AppSettingsContext";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "UniBadge — Kampüs Rozet & Ödül Platformu",
  description: "Solana cNFT Tabanlı Üniversite Etkinlik Katılım ve Sponsorluk Platformu",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className="dark">
      <body className={inter.className}>
        <AppSettingsProvider>
          <WalletContextProvider>{children}</WalletContextProvider>
        </AppSettingsProvider>
      </body>
    </html>
  );
}