export function normalizeIndianMobile(value) {
  if (!value) return undefined;

  let number = String(value).replace(/\D/g, "");

  if (number.length === 10) number = `91${number}`;
  if (number.startsWith("0") && number.length === 11) number = `91${number.slice(1)}`;

  return number || undefined;
}

export function mobileLookupVariants(value) {
  const normalized = normalizeIndianMobile(value);
  if (!normalized) return [];

  const variants = new Set([normalized]);
  if (normalized.startsWith("91") && normalized.length === 12) {
    variants.add(normalized.slice(2));
    variants.add(`+${normalized}`);
  }

  return [...variants];
}
