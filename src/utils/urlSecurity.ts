/**
 * Validates outbound webpage import URLs against SSRF targets
 * (loopback, private IPv4/IPv6 subnets, link-local metadata endpoints, and internal hostnames).
 */

function parseIpv4Octets(hostname: string): [number, number, number, number] | null {
  const parts = hostname.split('.');
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const num = Number(part);
    if (!Number.isInteger(num) || num < 0 || num > 255) return null;
    octets.push(num);
  }
  return [octets[0], octets[1], octets[2], octets[3]];
}

function isBlockedIpv4(octets: [number, number, number, number]): boolean {
  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8 ("this host")
  if (a === 10) return true; // 10.0.0.0/8 private
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isBlockedIpv6(rawHost: string): boolean {
  const host = rawHost.replace(/^\[|\]$/g, '').toLowerCase().split('%')[0];
  if (!host.includes(':')) return false;

  if (
    host === '::' ||
    host === '::1' ||
    /^0+(?::0+){6}:0*[01]$/.test(host)
  ) {
    return true;
  }
  if (host.startsWith('fe80:') || host.startsWith('fe80::')) return true; // link-local
  if (host.startsWith('fc') || host.startsWith('fd')) return true; // ULA fc00::/7
  if (host.startsWith('ff')) return true; // multicast

  // Dotted IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1 or ::ffff:169.254.169.254
  const lastColon = host.lastIndexOf(':');
  const tail = lastColon >= 0 ? host.slice(lastColon + 1) : '';
  const mappedIpv4 = parseIpv4Octets(tail);
  if (mappedIpv4 && isBlockedIpv4(mappedIpv4)) {
    return true;
  }

  // WHATWG URL normalizes ::ffff:127.0.0.1 -> ::ffff:7f00:1 (two 16-bit hex groups)
  const hexMappedMatch = host.match(
    /^(?:::ffff:|::|0+:0+:0+:0+:0+:ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/
  );
  if (hexMappedMatch) {
    const hi = Number.parseInt(hexMappedMatch[1], 16);
    const lo = Number.parseInt(hexMappedMatch[2], 16);
    const octets: [number, number, number, number] = [
      (hi >> 8) & 0xff,
      hi & 0xff,
      (lo >> 8) & 0xff,
      lo & 0xff,
    ];
    if (isBlockedIpv4(octets)) {
      return true;
    }
  }

  return false;
}

export function isBlockedInternalHostname(rawHostname: string): boolean {
  const hostname = rawHostname.trim().toLowerCase().replace(/\.+$/, '');
  if (!hostname) return true;

  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localdomain') ||
    hostname === 'metadata.google.internal' ||
    hostname === 'metadata'
  ) {
    return true;
  }

  if (isBlockedIpv6(hostname)) {
    return true;
  }

  const ipv4 = parseIpv4Octets(hostname);
  if (ipv4 && isBlockedIpv4(ipv4)) {
    return true;
  }

  // Handle single integer / hex IPv4 notations like http://2130706433 or http://0x7f000001
  if (/^(?:\d+|0x[0-9a-f]+)$/i.test(hostname)) {
    return true;
  }

  return false;
}

export function validateExternalWebpageUrl(
  rawUrl: string
): { ok: true; url: URL } | { ok: false; status: 400 | 403; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      ok: false,
      status: 400,
      error: 'Podaj poprawny adres URL strony (http:// lub https://).',
    };
  }

  let parsed: URL;
  try {
    const hasExplicitScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:(?!\d+(?:$|[/?#]))/.test(
      trimmed
    );
    const normalized = hasExplicitScheme ? trimmed : `https://${trimmed}`;
    parsed = new URL(normalized);
  } catch {
    return {
      ok: false,
      status: 400,
      error: 'Nieprawidłowy format adresu URL.',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      ok: false,
      status: 400,
      error: 'Obsługiwane są wyłącznie adresy http:// oraz https://.',
    };
  }

  if (isBlockedInternalHostname(parsed.hostname)) {
    return {
      ok: false,
      status: 403,
      error: 'Niedozwolony docelowy adres sieciowy.',
    };
  }

  return { ok: true, url: parsed };
}
