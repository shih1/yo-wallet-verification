import { matchScamPlaybook, type ScamPlaybookEntry } from './data/scams';
import { detectAddress } from './detect';

interface BrandRule {
  name: string;
  officialDomains: string[];
  keywords: string[];
}

const PROTECTED_BRANDS: BrandRule[] = [
  { name: 'Coinbase', officialDomains: ['coinbase.com'], keywords: ['coinbase', 'c0inbase'] },
  { name: 'Binance', officialDomains: ['binance.com', 'binance.us'], keywords: ['binance'] },
  { name: 'Kraken', officialDomains: ['kraken.com'], keywords: ['kraken'] },
  { name: 'Gemini', officialDomains: ['gemini.com'], keywords: ['gemini'] },
  { name: 'Chase', officialDomains: ['chase.com'], keywords: ['chase'] },
  { name: 'Bank of America', officialDomains: ['bankofamerica.com', 'bofa.com'], keywords: ['bankofamerica', 'bofa'] },
  { name: 'Wells Fargo', officialDomains: ['wellsfargo.com'], keywords: ['wellsfargo'] },
  { name: 'PayPal', officialDomains: ['paypal.com'], keywords: ['paypal', 'paypa1'] },
  { name: 'Zelle', officialDomains: ['zellepay.com'], keywords: ['zelle'] },
  { name: 'Venmo', officialDomains: ['venmo.com'], keywords: ['venmo'] },
  { name: 'USPS', officialDomains: ['usps.com'], keywords: ['usps'] },
  { name: 'UPS', officialDomains: ['ups.com'], keywords: ['ups-track', 'ups-delivery', 'upspackage'] },
  { name: 'FedEx', officialDomains: ['fedex.com'], keywords: ['fedex'] },
  { name: 'Apple', officialDomains: ['apple.com', 'icloud.com'], keywords: ['apple-support', 'icloud-verify', 'appleid'] },
  { name: 'Amazon', officialDomains: ['amazon.com'], keywords: ['amazon', 'amaz0n'] },
  { name: 'Microsoft', officialDomains: ['microsoft.com', 'live.com', 'outlook.com'], keywords: ['microsoft', 'geeksquad'] },
  { name: 'IRS / US Gov', officialDomains: ['irs.gov', 'ssa.gov', 'usa.gov'], keywords: ['irs-', 'irs.', 'socialsecurity'] },
];

const SUSPICIOUS_TLDS = new Set([
  'top',
  'xyz',
  'vip',
  'icu',
  'buzz',
  'click',
  'loan',
  'work',
  'gq',
  'tk',
  'ml',
  'cf',
  'cyou',
  'sbs',
  'cfd',
]);

const SUSPICIOUS_WORDS = [
  'vault',
  'verify',
  'secure',
  'support',
  'helpdesk',
  'redelivery',
  'toll',
  'unpaid',
  'refund',
  'unlock',
  'recovery',
  'alert',
  'billing',
];

export type UniversalInputKind = 'wallet' | 'domain' | 'text';

export interface DomainCheckResult {
  rawInput: string;
  domain: string;
  emailAddress?: string;
  verdict: 'DO_NOT_TRUST' | 'CAUTION' | 'OFFICIAL_BRAND';
  headline: string;
  oneLiner: string;
  officialBrandMatch?: string;
  impersonatedBrand?: string;
  rdapStatus: 'ok' | 'error';
  createdDateIso?: string;
  ageDays?: number;
  registrar?: string;
  reasons: string[];
  actions: string[];
  matchedPlaybooks: ScamPlaybookEntry[];
}

export interface TextCheckResult {
  rawInput: string;
  verdict: 'LIKELY_SCAM' | 'UNKNOWN_CAUTION';
  headline: string;
  oneLiner: string;
  matchedPlaybooks: ScamPlaybookEntry[];
}

export function extractDomainFromInput(input: string): { domain: string; email?: string } | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Check for email address anywhere in input
  const emailMatch = trimmed.match(/\b([a-zA-Z0-9._%+-]+@([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+))\b/);
  if (emailMatch) {
    return {
      email: emailMatch[1].toLowerCase(),
      domain: emailMatch[2].toLowerCase().replace(/^www\./, ''),
    };
  }

  // Check for URL or bare domain
  const urlMatch = trimmed.match(
    /(?:https?:\/\/)?(?:www\.)?([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)(?:[/?#][^\s]*)?/i,
  );
  if (urlMatch) {
    const candidate = urlMatch[1].toLowerCase();
    const parts = candidate.split('.');
    const tld = parts[parts.length - 1];
    // Must have a realistic alphabetic TLD of 2-12 chars
    if (parts.length >= 2 && /^[a-z]{2,12}$/.test(tld)) {
      return { domain: candidate };
    }
  }

  return null;
}

export function classifyInput(raw: string): {
  kind: UniversalInputKind;
  walletAddress?: string;
  domainInfo?: { domain: string; email?: string };
} {
  const trimmed = raw.trim();
  if (!trimmed) return { kind: 'text' };

  // Direct wallet match
  if (detectAddress(trimmed)) {
    return { kind: 'wallet', walletAddress: trimmed };
  }

  // Embedded wallet inside a longer sentence
  const walletRegex =
    /\b(bc1[a-z0-9]{25,62}|ltc1[a-z0-9]{25,62}|0x[a-fA-F0-9]{40}|T[1-9A-HJ-NP-Za-km-z]{33}|r[1-9A-HJ-NP-Za-km-z]{24,34}|D[5-9A-HJ-NP-U][1-9A-HJ-NP-Za-km-z]{32}|[13LM][a-km-zA-HJ-NP-Z1-9]{25,34}|[1-9A-HJ-NP-Za-km-z]{43,44})\b/;
  const embedded = trimmed.match(walletRegex);
  if (embedded && detectAddress(embedded[1])) {
    return { kind: 'wallet', walletAddress: embedded[1] };
  }

  // Domain or email
  const domainInfo = extractDomainFromInput(trimmed);
  if (domainInfo) {
    return { kind: 'domain', domainInfo };
  }

  return { kind: 'text' };
}

function getRegistrableDomain(hostname: string): string {
  const parts = hostname.toLowerCase().split('.');
  if (parts.length <= 2) return hostname.toLowerCase();
  return parts.slice(-2).join('.');
}

function isOfficialDomain(hostname: string, officialList: string[]): boolean {
  const lower = hostname.toLowerCase();
  return officialList.some((off) => lower === off || lower.endsWith(`.${off}`));
}

interface RdapResponse {
  events?: Array<{ eventAction?: string; eventDate?: string }>;
  entities?: Array<{
    roles?: string[];
    vcardArray?: [string, Array<[string, Record<string, unknown>, string, string]>];
  }>;
}

async function fetchRdap(domain: string): Promise<{
  status: 'ok' | 'error';
  createdDateIso?: string;
  ageDays?: number;
  registrar?: string;
}> {
  try {
    const regDomain = getRegistrableDomain(domain);
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(regDomain)}`);
    if (!res.ok) return { status: 'error' };
    const data = (await res.json()) as RdapResponse;

    const regEvent = data.events?.find((e) => e.eventAction === 'registration');
    const createdDateIso = regEvent?.eventDate;
    let ageDays: number | undefined;
    if (createdDateIso) {
      const ms = Date.now() - Date.parse(createdDateIso);
      if (Number.isFinite(ms) && ms >= 0) {
        ageDays = Math.floor(ms / (1000 * 60 * 60 * 24));
      }
    }

    let registrar: string | undefined;
    const regEntity = data.entities?.find((e) => e.roles?.includes('registrar'));
    if (regEntity?.vcardArray?.[1]) {
      const fn = regEntity.vcardArray[1].find((item) => item[0] === 'fn');
      if (fn && typeof fn[3] === 'string') registrar = fn[3];
    }

    return { status: 'ok', createdDateIso, ageDays, registrar };
  } catch {
    return { status: 'error' };
  }
}

export async function runDomainCheck(
  rawInput: string,
  domain: string,
  emailAddress?: string,
): Promise<DomainCheckResult> {
  const lower = domain.toLowerCase();
  const tld = lower.split('.').pop() ?? '';
  const matchedPlaybooks = matchScamPlaybook(rawInput);

  // Check official brand vs impersonation
  let officialBrandMatch: string | undefined;
  let impersonatedBrand: string | undefined;

  for (const brand of PROTECTED_BRANDS) {
    if (isOfficialDomain(lower, brand.officialDomains)) {
      officialBrandMatch = brand.name;
      break;
    }
    if (brand.keywords.some((kw) => lower.includes(kw))) {
      impersonatedBrand = brand.name;
      break;
    }
  }

  const rdap = await fetchRdap(lower);
  const reasons: string[] = [];

  if (impersonatedBrand) {
    reasons.push(`Fake lookalike domain — uses "${impersonatedBrand}" in the URL, but is NOT the official ${impersonatedBrand} site.`);
  }

  if (rdap.status === 'ok' && rdap.ageDays !== undefined) {
    if (rdap.ageDays <= 30) {
      reasons.push(`Brand-new website: registered only ${rdap.ageDays} day${rdap.ageDays === 1 ? '' : 's'} ago.`);
    } else if (rdap.ageDays <= 90) {
      reasons.push(`Very young domain: registered ${rdap.ageDays} days ago.`);
    }
  }

  const hasSuspiciousTld = SUSPICIOUS_TLDS.has(tld);
  const hasSuspiciousWord = SUSPICIOUS_WORDS.some((w) => lower.includes(w));
  if (hasSuspiciousTld) {
    reasons.push(`Uses ".${tld}" — a cheap domain ending heavily used in phishing texts.`);
  }
  if (hasSuspiciousWord && !officialBrandMatch) {
    reasons.push('Contains high-risk lure words (like verify, vault, support, redelivery, or toll).');
  }
  if (matchedPlaybooks.length > 0) {
    reasons.push(`Matches known scam script: ${matchedPlaybooks[0].title}.`);
  }

  if (officialBrandMatch && matchedPlaybooks.length === 0) {
    return {
      rawInput,
      domain: lower,
      emailAddress,
      verdict: 'OFFICIAL_BRAND',
      headline: `OFFICIAL DOMAIN: ${officialBrandMatch}`,
      oneLiner: `${lower} is the real ${officialBrandMatch} website — still watch out for spoofed emails or calls.`,
      officialBrandMatch,
      rdapStatus: rdap.status,
      createdDateIso: rdap.createdDateIso,
      ageDays: rdap.ageDays,
      registrar: rdap.registrar,
      reasons: [
        `Matches the real official domain for ${officialBrandMatch}.`,
        ...(rdap.ageDays !== undefined ? [`Domain age: ${Math.floor(rdap.ageDays / 365)}+ years old.`] : []),
        ...(emailAddress
          ? ['Note: Scammers can spoof "From" email addresses or read your replies if your own email is hacked.']
          : []),
      ],
      actions: [
        'Type the website into your browser yourself rather than clicking links.',
        'Never read a 2FA code or send crypto to a "Vault" even if an email looks official.',
      ],
      matchedPlaybooks,
    };
  }

  const isDanger =
    Boolean(impersonatedBrand) ||
    matchedPlaybooks.length > 0 ||
    (rdap.ageDays !== undefined && rdap.ageDays <= 30) ||
    (hasSuspiciousTld && hasSuspiciousWord);

  if (isDanger) {
    return {
      rawInput,
      domain: lower,
      emailAddress,
      verdict: 'DO_NOT_TRUST',
      headline: impersonatedBrand ? `FAKE ${impersonatedBrand.toUpperCase()} SITE — DO NOT CLICK` : 'HIGH SCAM RISK — DO NOT TRUST',
      oneLiner: impersonatedBrand
        ? `This is a fake lookalike pretending to be ${impersonatedBrand}.`
        : 'Strong phishing / scam signals detected on this link.',
      impersonatedBrand,
      rdapStatus: rdap.status,
      createdDateIso: rdap.createdDateIso,
      ageDays: rdap.ageDays,
      registrar: rdap.registrar,
      reasons,
      actions: [
        'Do not click the link, log in, or enter any card or wallet info.',
        'Delete the text/email and block the sender.',
        'If you already typed a password or card number, change your password / lock your card right now.',
      ],
      matchedPlaybooks,
    };
  }

  return {
    rawInput,
    domain: lower,
    emailAddress,
    verdict: 'CAUTION',
    headline: 'UNKNOWN WEBSITE — BE CAREFUL',
    oneLiner: 'Not a known brand impersonator, but not verified either. Double-check before logging in or paying.',
    rdapStatus: rdap.status,
    createdDateIso: rdap.createdDateIso,
    ageDays: rdap.ageDays,
    registrar: rdap.registrar,
    reasons:
      reasons.length > 0
        ? reasons
        : [
            rdap.ageDays !== undefined
              ? `Registered ${rdap.ageDays.toLocaleString()} days ago${rdap.registrar ? ` via ${rdap.registrar}` : ''}.`
              : 'Could not verify domain age publicly.',
            'No public scam match — remember brand-new phishing sites appear every minute.',
          ],
    actions: [
      'Only enter passwords or payment info if you know and trust this business.',
      'Never log into your bank or crypto exchange through a link someone texted you.',
    ],
    matchedPlaybooks,
  };
}

export function runTextScamCheck(rawInput: string): TextCheckResult {
  const matchedPlaybooks = matchScamPlaybook(rawInput);

  if (matchedPlaybooks.length > 0) {
    return {
      rawInput,
      verdict: 'LIKELY_SCAM',
      headline: `STOP — MATCHES KNOWN SCAM: ${matchedPlaybooks[0].title.toUpperCase()}`,
      oneLiner: matchedPlaybooks[0].proof,
      matchedPlaybooks,
    };
  }

  return {
    rawInput,
    verdict: 'UNKNOWN_CAUTION',
    headline: 'NO EXACT SCRIPT MATCH — STILL BE CAREFUL',
    oneLiner: 'We didn’t match a specific script from those words, but zero match never means safe.',
    matchedPlaybooks: [],
  };
}
