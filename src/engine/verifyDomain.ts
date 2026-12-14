import type { DomainVerifyResult } from './types';

interface WellKnownWalletsDoc {
  entity?: string;
  wallets?: Array<{
    chain?: string;
    address?: string;
    label?: string;
  }>;
}

const DOMAIN_REGEX = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;

export function normalizeDomain(raw: string): string | null {
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
  if (!DOMAIN_REGEX.test(cleaned)) return null;
  return cleaned;
}

export async function verifyDomainWallet(rawDomain: string, rawAddress: string): Promise<DomainVerifyResult> {
  const domain = normalizeDomain(rawDomain);
  const address = rawAddress.trim();

  if (!domain) {
    return {
      domain: rawDomain,
      address,
      url: '',
      verified: false,
      error: 'Enter a valid domain name (e.g., coinbase.com or example.org).',
    };
  }

  const url = `https://${domain}/.well-known/wallets.json`;

  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) {
      return {
        domain,
        address,
        url,
        verified: false,
        error: `${domain} does not publish a /.well-known/wallets.json proof (HTTP ${res.status}).`,
      };
    }

    const doc = (await res.json()) as WellKnownWalletsDoc;
    const wallets = Array.isArray(doc.wallets) ? doc.wallets : [];
    const match = wallets.find(
      (w) => typeof w.address === 'string' && w.address.trim().toLowerCase() === address.toLowerCase(),
    );

    if (match) {
      return {
        domain,
        address,
        url,
        verified: true,
        entityName: doc.entity ?? domain,
        matchedLabel: match.label ?? 'Official Domain-Verified Wallet',
      };
    }

    return {
      domain,
      address,
      url,
      verified: false,
      entityName: doc.entity ?? domain,
      error: `${domain} publishes /.well-known/wallets.json (${wallets.length} wallet(s)), but this address is NOT listed.`,
    };
  } catch {
    return {
      domain,
      address,
      url,
      verified: false,
      corsHint: true,
      error: `Could not fetch ${url} from the browser (either the file does not exist or ${domain} does not send Access-Control-Allow-Origin: *).`,
    };
  }
}
