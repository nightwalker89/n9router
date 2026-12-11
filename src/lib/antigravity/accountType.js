export const ANTIGRAVITY_ACCOUNT_TYPES = ["Free", "Plus", "Pro", "Ultra"];

export const ANTIGRAVITY_ACCOUNT_TYPE_OPTIONS = ANTIGRAVITY_ACCOUNT_TYPES.map((value) => ({
  value,
  label: value,
}));

export function normalizeAntigravityAccountType(input) {
  if (input == null) return null;

  const value = String(input).trim();
  if (!value) return null;

  const normalized = value.toLowerCase();

  if (normalized.includes("ultra")) return "Ultra";
  if (normalized.includes("pro")) return "Pro";
  if (normalized.includes("plus")) return "Plus";
  if (normalized.includes("free")) return "Free";

  return null;
}

export function inferAntigravityAccountType(source) {
  if (!source) return null;

  if (typeof source === "string") {
    return normalizeAntigravityAccountType(source);
  }

  const paidTier = source.subscriptionInfo?.paidTier ?? source.paidTier;
  const currentTier = source.subscriptionInfo?.currentTier ?? source.currentTier;

  // Google can return a free base tier alongside a paid subscription.
  // Tier IDs also distinguish plans whose display name is just "Antigravity".
  const candidates = [
    source.accountType,
    paidTier?.id,
    paidTier?.name,
    currentTier?.id,
    source.plan,
    source.subscriptionTier,
    source.subscription_tier,
    currentTier?.name,
    source.quota?.subscription_tier,
  ];

  for (const candidate of candidates) {
    const normalized = normalizeAntigravityAccountType(candidate);
    if (normalized) return normalized;
  }

  return null;
}
