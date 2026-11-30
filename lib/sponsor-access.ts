export function canManageSponsorship(
  profile: { role?: string | null; wallet_address: string } | null,
  connectedWallet: string | null,
): boolean {
  return Boolean(connectedWallet && profile?.wallet_address === connectedWallet && profile.role === "sponsor");
}
