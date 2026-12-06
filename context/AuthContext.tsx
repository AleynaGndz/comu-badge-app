"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useAppSettings } from "./AppSettingsContext";

export interface UserProfile {
  id: string;
  wallet_address: string;
  name?: string | null;
  role?: string | null;
}

interface AuthContextType {
  userProfile: UserProfile | null;
  setUserProfile: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  authChecked: boolean;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signIn: () => Promise<UserProfile | null>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { publicKey, signMessage } = useWallet();
  const { lang } = useAppSettings();
  const walletAddress = publicKey?.toBase58() ?? null;
  const checkKey = walletAddress ?? "__disconnected__";

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [checkedKey, setCheckedKey] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const prevWalletRef = useRef<string | null>(null);
  const [previousWallet, setPreviousWallet] = useState<string | null>(walletAddress);

  if (previousWallet !== walletAddress) {
    setPreviousWallet(walletAddress);
    if (previousWallet !== null) {
      setUserProfile(null);
    }
    setAuthError(null);
  }

  const authChecked = checkedKey === checkKey;

  useEffect(() => {
    let active = true;
    const prev = prevWalletRef.current;
    prevWalletRef.current = walletAddress;

    const clearServerSession = async () => {
      try {
        await fetch("/api/auth/logout", { method: "POST" });
      } catch {
        // Ignore network errors while clearing session
      }
      if (!active) return;
      setUserProfile(null);
      setCheckedKey(checkKey);
    };

    // User disconnected or switched to a different wallet
    if (prev && prev !== walletAddress) {
      void clearServerSession();
      return () => {
        active = false;
      };
    }

    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.success && data.user) {
          if (!walletAddress || data.user.wallet_address === walletAddress) {
            setUserProfile(data.user);
            setCheckedKey(checkKey);
          } else {
            void clearServerSession();
          }
        } else {
          setUserProfile(null);
          setCheckedKey(checkKey);
        }
      })
      .catch(() => {
        if (!active) return;
        setUserProfile(null);
        setCheckedKey(checkKey);
      });

    return () => {
      active = false;
    };
  }, [walletAddress, checkKey]);

  const signIn = useCallback(async (): Promise<UserProfile | null> => {
    if (!publicKey || !signMessage) {
      setAuthError(
        lang === "tr"
          ? "Cüzdan mesaj imzalamayı desteklemiyor."
          : "Wallet does not support message signing."
      );
      return null;
    }

    setAuthLoading(true);
    setAuthError(null);

    try {
      const address = publicKey.toBase58();
      const nonceRes = await fetch("/api/auth/nonce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wallet_address: address }),
      });
      const nonceData = await nonceRes.json().catch(() => ({}));
      if (!nonceRes.ok || !nonceData.success) {
        throw new Error(
          nonceData.message ||
            (lang === "tr" ? "Oturum doğrulama kodu alınamadı." : "Failed to obtain login nonce.")
        );
      }

      const encodedMessage = new TextEncoder().encode(nonceData.message);
      const signatureBytes = await signMessage(encodedMessage);

      const loginRes = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet_address: address,
          nonce: nonceData.nonce,
          signature: Array.from(signatureBytes),
        }),
      });
      const loginData = await loginRes.json().catch(() => ({}));
      if (!loginRes.ok || !loginData.success || !loginData.user) {
        throw new Error(
          loginData.message || (lang === "tr" ? "Giriş doğrulanamadı." : "Login verification failed.")
        );
      }

      setUserProfile(loginData.user);
      setCheckedKey(address);
      return loginData.user as UserProfile;
    } catch (err: unknown) {
      const rawMsg = err instanceof Error ? err.message : "";
      setAuthError(
        rawMsg.toLowerCase().includes("rejected")
          ? lang === "tr"
            ? "İmza isteği iptal edildi."
            : "Signature request rejected."
          : rawMsg || (lang === "tr" ? "Oturum açılamadı." : "Could not sign in.")
      );
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, [publicKey, signMessage, lang]);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore logout network error
    }
    setUserProfile(null);
    setAuthError(null);
  }, []);

  const refreshSession = useCallback(async (): Promise<UserProfile | null> => {
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json().catch(() => ({}));
      if (
        data.success &&
        data.user &&
        (!walletAddress || data.user.wallet_address === walletAddress)
      ) {
        setUserProfile(data.user);
        setCheckedKey(checkKey);
        return data.user as UserProfile;
      }
      setUserProfile(null);
      setCheckedKey(checkKey);
      return null;
    } catch {
      return null;
    }
  }, [walletAddress, checkKey]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        userProfile,
        setUserProfile,
        authChecked,
        authLoading,
        authError,
        clearAuthError,
        signIn,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
