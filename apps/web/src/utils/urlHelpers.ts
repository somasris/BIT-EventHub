/**
 * Validates that an external URL uses an explicit http:// or https:// scheme
 * so untrusted or unsaved inputs (e.g. javascript:, data:) cannot become XSS links.
 */
export function toSafeExternalHref(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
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
