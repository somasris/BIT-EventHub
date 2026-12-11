import dns from 'node:dns/promises';
import net from 'node:net';
import * as cheerio from 'cheerio';
import { env } from '../../config/env.js';
import { HttpError } from '../../middleware/errorHandler.js';

export type DnsLookupFn = (hostname: string) => Promise<Array<{ address: string; family: number }>>;

export interface UrlFetchDeps {
  dnsLookup?: DnsLookupFn;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  maxBytes?: number;
}

export interface FetchedWebpageContent {
  finalUrl: string;
  title: string | null;
  metaDescription: string | null;
  jsonLdEvents: unknown[];
  extractedText: string;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata',
]);

function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map(Number);
  return (
    (((parts[0] ?? 0) << 24) >>> 0) +
    ((parts[1] ?? 0) << 16) +
    ((parts[2] ?? 0) << 8) +
    (parts[3] ?? 0)
  );
}

function inCidr4(ipInt: number, baseIp: string, prefixLen: number): boolean {
  const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
  return (ipInt & mask) === (ipv4ToInt(baseIp) & mask);
}

export function isBlockedIpAddress(rawIp: string): boolean {
  const ip = rawIp.split('%')[0]?.trim().toLowerCase() ?? '';
  const version = net.isIP(ip);
  if (version === 0) return true;

  if (version === 4) {
    const n = ipv4ToInt(ip);
    return (
      inCidr4(n, '0.0.0.0', 8) || // "this" network
      inCidr4(n, '10.0.0.0', 8) || // RFC 1918
      inCidr4(n, '100.64.0.0', 10) || // CGNAT
      inCidr4(n, '127.0.0.0', 8) || // Loopback
      inCidr4(n, '169.254.0.0', 16) || // Link-local & cloud metadata
      inCidr4(n, '172.16.0.0', 12) || // RFC 1918
      inCidr4(n, '192.0.0.0', 24) || // IETF protocol assignments
      inCidr4(n, '192.0.2.0', 24) || // TEST-NET-1
      inCidr4(n, '192.168.0.0', 16) || // RFC 1918
      inCidr4(n, '198.18.0.0', 15) || // Benchmarking
      inCidr4(n, '224.0.0.0', 4) || // Multicast
      inCidr4(n, '240.0.0.0', 4) // Reserved / broadcast
    );
  }

  // IPv6 checks
  if (ip === '::' || ip === '::1') return true;
  if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // ULA fc00::/7
  if (
    ip.startsWith('fe8') ||
    ip.startsWith('fe9') ||
    ip.startsWith('fea') ||
    ip.startsWith('feb')
  ) {
    return true; // Link-local fe80::/10
  }
  if (ip.startsWith('ff')) return true; // Multicast

  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (ip.startsWith('::ffff:')) {
    const tail = ip.slice('::ffff:'.length);
    if (net.isIPv4(tail)) {
      return isBlockedIpAddress(tail);
    }
    const hexParts = tail.split(':');
    if (hexParts.length === 2) {
      const hi = parseInt(hexParts[0]!, 16);
      const lo = parseInt(hexParts[1]!, 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const mappedV4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isBlockedIpAddress(mappedV4);
      }
    }
    return true;
  }

  return false;
}

export async function validateSafeExternalUrl(
  rawUrl: string,
  dnsLookup: DnsLookupFn = (host) => dns.lookup(host, { all: true }),
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new HttpError(400, 'INVALID_URL', 'Please provide a valid URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new HttpError(
      400,
      'UNSUPPORTED_URL_PROTOCOL',
      'Only http:// and https:// URLs are allowed.',
    );
  }

  if (parsed.username || parsed.password) {
    throw new HttpError(400, 'UNSAFE_URL', 'URLs containing embedded credentials are not allowed.');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new HttpError(
      403,
      'SSRF_BLOCKED_DESTINATION',
      'Access to localhost or internal hostnames is blocked.',
    );
  }

  if (net.isIP(hostname) !== 0) {
    if (isBlockedIpAddress(hostname)) {
      throw new HttpError(
        403,
        'SSRF_BLOCKED_DESTINATION',
        'Access to private, loopback, or reserved IP addresses is blocked.',
      );
    }
    return parsed;
  }

  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await dnsLookup(hostname);
  } catch {
    throw new HttpError(422, 'URL_UNREACHABLE', 'Could not resolve the submitted URL hostname.');
  }

  if (!addresses || addresses.length === 0) {
    throw new HttpError(422, 'URL_UNREACHABLE', 'Hostname resolved to no IP addresses.');
  }

  for (const entry of addresses) {
    if (isBlockedIpAddress(entry.address)) {
      throw new HttpError(
        403,
        'SSRF_BLOCKED_DESTINATION',
        'Destination resolves to a private, loopback, or restricted network address.',
      );
    }
  }

  return parsed;
}

async function readResponseWithLimit(response: Response, maxBytes: number): Promise<string> {
  const contentLength = response.headers.get('content-length');
  if (contentLength && Number(contentLength) > maxBytes) {
    throw new HttpError(
      413,
      'URL_RESPONSE_TOO_LARGE',
      'Remote page exceeds the maximum allowed response size.',
    );
  }

  if (!response.body) {
    return '';
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new HttpError(
          413,
          'URL_RESPONSE_TOO_LARGE',
          'Remote page exceeded the maximum allowed size limit.',
        );
      }
      chunks.push(value);
    }
  }

  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
}

function parseHtmlToExtractedContent(html: string, finalUrl: string): FetchedWebpageContent {
  const $ = cheerio.load(html);

  const jsonLdEvents: unknown[] = [];
  $('script[type="application/ld+json"]').each((_idx, el) => {
    const raw = $(el).text().trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as unknown;
      jsonLdEvents.push(parsed);
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  });

  const title =
    $('meta[property="og:title"]').attr('content')?.trim() ||
    $('title').first().text().trim() ||
    null;

  const metaDescription =
    $('meta[property="og:description"]').attr('content')?.trim() ||
    $('meta[name="description"]').attr('content')?.trim() ||
    null;

  $('script, style, noscript, svg, iframe').remove();
  const bodyText = $('body').text().replace(/\s+/g, ' ').trim();

  const links: string[] = [];
  $('a[href]').each((_idx, el) => {
    const href = $(el).attr('href')?.trim();
    const label = $(el).text().replace(/\s+/g, ' ').trim();
    if (href && (href.startsWith('http://') || href.startsWith('https://'))) {
      if (/register|apply|join|devfolio|unstop|hack|form/i.test(`${label} ${href}`)) {
        links.push(`${label || 'Link'}: ${href}`);
      }
    }
  });

  const sections = [
    `Source URL: ${finalUrl}`,
    title ? `Page Title: ${title}` : '',
    metaDescription ? `Summary: ${metaDescription}` : '',
    links.length > 0
      ? `Relevant Links:\n${Array.from(new Set(links)).slice(0, 10).join('\n')}`
      : '',
    jsonLdEvents.length > 0
      ? `Structured JSON-LD:\n${JSON.stringify(jsonLdEvents).slice(0, 4000)}`
      : '',
    bodyText ? `Page Content:\n${bodyText.slice(0, 18000)}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    finalUrl,
    title,
    metaDescription,
    jsonLdEvents,
    extractedText: sections,
  };
}

export async function fetchSafeEventUrl(
  rawUrl: string,
  deps: UrlFetchDeps = {},
): Promise<FetchedWebpageContent> {
  const dnsLookup = deps.dnsLookup;
  const fetchFn = deps.fetchFn ?? fetch;
  const timeoutMs = deps.timeoutMs ?? env.URL_FETCH_TIMEOUT_MS;
  const maxBytes = deps.maxBytes ?? env.URL_FETCH_MAX_BYTES;

  let currentUrl = (await validateSafeExternalUrl(rawUrl, dnsLookup)).toString();
  const maxRedirects = 3;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    let response: Response;
    try {
      response = await fetchFn(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          'User-Agent': 'BITEventHub-MetadataBot/1.0',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
        },
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw new HttpError(
          504,
          'URL_FETCH_TIMEOUT',
          'Timed out while fetching the submitted event URL.',
        );
      }
      throw new HttpError(422, 'URL_UNREACHABLE', 'Unable to connect to the submitted event URL.');
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new HttpError(
          422,
          'URL_REDIRECT_ERROR',
          'Redirect response missing Location header.',
        );
      }
      if (hop === maxRedirects) {
        throw new HttpError(422, 'TOO_MANY_REDIRECTS', 'URL exceeded maximum redirect limit.');
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = (await validateSafeExternalUrl(nextUrl, dnsLookup)).toString();
      continue;
    }

    if (!response.ok) {
      throw new HttpError(
        422,
        'URL_HTTP_ERROR',
        `Target URL returned HTTP status ${response.status}.`,
      );
    }

    const rawContentType = (response.headers.get('content-type') || '').toLowerCase();
    const mimeType = rawContentType.split(';')[0]?.trim() ?? '';
    const allowedContentTypes = new Set(['text/html', 'application/xhtml+xml', 'text/plain']);
    if (!allowedContentTypes.has(mimeType)) {
      throw new HttpError(
        415,
        'UNSUPPORTED_URL_CONTENT_TYPE',
        `Unsupported content type "${mimeType || 'unknown'}". Only HTML or plain text webpages are supported.`,
      );
    }

    const body = await readResponseWithLimit(response, maxBytes);
    if (mimeType === 'text/plain') {
      return {
        finalUrl: currentUrl,
        title: null,
        metaDescription: null,
        jsonLdEvents: [],
        extractedText: `Source URL: ${currentUrl}\n\n${body.slice(0, 20000)}`,
      };
    }

    const parsed = parseHtmlToExtractedContent(body, currentUrl);
    if (parsed.extractedText.trim().length < 20) {
      throw new HttpError(
        422,
        'URL_EMPTY_CONTENT',
        'No readable event text was found at the submitted URL.',
      );
    }
    return parsed;
  }

  throw new HttpError(422, 'TOO_MANY_REDIRECTS', 'URL exceeded maximum redirect limit.');
}
