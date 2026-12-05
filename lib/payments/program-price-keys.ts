// The original academy quotes use the unversioned Stripe lookup key.
export const ORIGINAL_ACADEMY_PRICE = 50;

export function stripeProgramId(product: string): string {
  return "kti_" + product.replaceAll("-", "_");
}

export function programPriceLookupKey(product: string, amount: number): string {
  const base = stripeProgramId(product) + "_usd";
  return product.startsWith("academy-") && amount !== ORIGINAL_ACADEMY_PRICE ? base + "_" + amount : base;
}
