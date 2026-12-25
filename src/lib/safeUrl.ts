/**
 * Validates that a URL uses http: or https: before binding it to href/src.
 */
export function getSafeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function formatPrice(price: string, currency: string): string {
  const numeric = Number(String(price).replace(/\s+/g, '').replace(',', '.'));
  const normalizedCurrency = (currency || 'RUB').toUpperCase();
  const formattedNumber = Number.isFinite(numeric)
    ? new Intl.NumberFormat('ru-RU').format(numeric)
    : price;

  if (normalizedCurrency === 'RUB') return `${formattedNumber} ₽`;
  if (normalizedCurrency === 'USD') return `$${formattedNumber}`;
  if (normalizedCurrency === 'EUR') return `€${formattedNumber}`;
  return `${formattedNumber} ${currency}`;
}
