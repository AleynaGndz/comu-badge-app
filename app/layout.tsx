import type { Metadata } from "next";
import { Inter } from "next/font/google";
import WalletContextProvider from "./WalletContextProvider";
import { AppSettingsProvider } from "../context/AppSettingsContext";
import { AuthProvider } from "../context/AuthContext";
import { ToastProvider } from "../context/ToastContext";
import Navbar from "../components/Navbar";
import MobileBottomNav from "../components/MobileBottomNav";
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
          <ToastProvider>
            <WalletContextProvider>
              <AuthProvider>
                <Navbar />
                <div className="pb-20 md:pb-0">{children}</div>
                <MobileBottomNav />
              </AuthProvider>
            </WalletContextProvider>
          </ToastProvider>
        </AppSettingsProvider>
      </body>
    </html>
  );
}