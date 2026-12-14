import type { DetectedAddress, PoisoningCheck } from './types';

const BTC_P2PKH = /^1[1-9A-HJ-NP-Za-km-z]{25,34}$/;
const BTC_P2SH = /^3[1-9A-HJ-NP-Za-km-z]{25,34}$/;
const BTC_BECH32 = /^bc1q[ac-hj-np-z02-9]{38,58}$/i;
const BTC_TAPROOT = /^bc1p[ac-hj-np-z02-9]{58}$/i;

const ETH_ADDR = /^0x[0-9a-fA-F]{40}$/;

const LTC_LEGACY = /^L[1-9A-HJ-NP-Za-km-z]{25,34}$/;
const LTC_P2SH = /^M[1-9A-HJ-NP-Za-km-z]{25,34}$/;
const LTC_BECH32 = /^ltc1[ac-hj-np-z02-9]{39,59}$/i;

export function detectAddress(input: string): DetectedAddress | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (ETH_ADDR.test(trimmed)) {
    const isAllLower = trimmed.slice(2) === trimmed.slice(2).toLowerCase();
    const isAllUpper = trimmed.slice(2) === trimmed.slice(2).toUpperCase();
    const checksumWarning =
      !isAllLower && !isAllUpper
        ? undefined
        : 'Address has no mixed-case EIP-55 checksum — double-check every character against typos.';

    return {
      raw: trimmed,
      normalized: trimmed.toLowerCase(),
      chain: 'ETH',
      format: 'ETH_EVM',
      formatLabel: 'Ethereum / EVM (0x)',
      formatNote: 'Standard 42-character Ethereum / EVM address (also valid on Base, Arbitrum, Polygon).',
      isLegacyFormat: false,
      checksumWarning,
    };
  }

  if (BTC_BECH32.test(trimmed)) {
    return {
      raw: trimmed,
      normalized: trimmed.toLowerCase(),
      chain: 'BTC',
      format: 'BTC_BECH32_SEGWIT',
      formatLabel: 'Bitcoin — Native SegWit (bc1q)',
      formatNote: 'Modern Bitcoin SegWit address format commonly used by exchanges and modern wallets.',
      isLegacyFormat: false,
    };
  }

  if (BTC_TAPROOT.test(trimmed)) {
    return {
      raw: trimmed,
      normalized: trimmed.toLowerCase(),
      chain: 'BTC',
      format: 'BTC_BECH32M_TAPROOT',
      formatLabel: 'Bitcoin — Taproot (bc1p)',
      formatNote: 'Modern Bitcoin Taproot address format (2021+).',
      isLegacyFormat: false,
    };
  }

  if (BTC_P2PKH.test(trimmed)) {
    return {
      raw: trimmed,
      normalized: trimmed,
      chain: 'BTC',
      format: 'BTC_P2PKH_LEGACY',
      formatLabel: 'Bitcoin — Legacy (1...)',
      formatNote:
        'Oldest 2009 Bitcoin format. Modern exchanges like Coinbase typically default to newer bc1q/3... formats for fresh addresses.',
      isLegacyFormat: true,
    };
  }

  if (BTC_P2SH.test(trimmed)) {
    return {
      raw: trimmed,
      normalized: trimmed,
      chain: 'BTC',
      format: 'BTC_P2SH',
      formatLabel: 'Bitcoin — Wrapped SegWit / Multisig (3...)',
      formatNote: 'Pay-to-Script-Hash Bitcoin address (used for wrapped SegWit or multisig wallets).',
      isLegacyFormat: false,
    };
  }

  if (LTC_BECH32.test(trimmed)) {
    return {
      raw: trimmed,
      normalized: trimmed.toLowerCase(),
      chain: 'LTC',
      format: 'LTC_BECH32_SEGWIT',
      formatLabel: 'Litecoin — Native SegWit (ltc1)',
      formatNote: 'Modern Litecoin SegWit address format.',
      isLegacyFormat: false,
    };
  }

  if (LTC_P2SH.test(trimmed)) {
    return {
      raw: trimmed,
      normalized: trimmed,
      chain: 'LTC',
      format: 'LTC_P2SH',
      formatLabel: 'Litecoin — SegWit P2SH (M...)',
      formatNote: 'Standard Litecoin SegWit-compatible address format.',
      isLegacyFormat: false,
    };
  }

  if (LTC_LEGACY.test(trimmed)) {
    return {
      raw: trimmed,
      normalized: trimmed,
      chain: 'LTC',
      format: 'LTC_LEGACY',
      formatLabel: 'Litecoin — Legacy (L...)',
      formatNote: 'Older Litecoin legacy address format.',
      isLegacyFormat: true,
    };
  }

  return null;
}

/**
 * Detects clipboard hijacking / "address poisoning" lookalike attacks
 * where an attacker crafts an address sharing the first 3-5 and last 3-5 characters
 * of an address you previously sent to.
 */
export function detectAddressPoisoning(
  targetAddress: string,
  compareTo?: string,
): PoisoningCheck {
  const a = targetAddress.trim();
  const b = (compareTo ?? '').trim();

  if (!b) {
    return { checked: false, isSuspiciousLookalike: false, isExactMatch: false };
  }

  const aNorm = a.toLowerCase();
  const bNorm = b.toLowerCase();

  if (aNorm === bNorm) {
    return {
      checked: true,
      isSuspiciousLookalike: false,
      isExactMatch: true,
      message: 'Exact character-for-character match with your comparison address.',
    };
  }

  const stripPrefix = (s: string) =>
    s.startsWith('0x') ? s.slice(2) : s.startsWith('bc1q') || s.startsWith('bc1p') || s.startsWith('ltc1') ? s.slice(4) : s.slice(1);

  const aCore = stripPrefix(aNorm);
  const bCore = stripPrefix(bNorm);

  let prefixMatch = 0;
  while (prefixMatch < aCore.length && prefixMatch < bCore.length && aCore[prefixMatch] === bCore[prefixMatch]) {
    prefixMatch++;
  }

  let suffixMatch = 0;
  while (
    suffixMatch < aCore.length &&
    suffixMatch < bCore.length &&
    aCore[aCore.length - 1 - suffixMatch] === bCore[bCore.length - 1 - suffixMatch]
  ) {
    suffixMatch++;
  }

  if (prefixMatch >= 3 && suffixMatch >= 3) {
    return {
      checked: true,
      isSuspiciousLookalike: true,
      isExactMatch: false,
      message: `POSSIBLE ADDRESS POISONING: Shares the same first ${prefixMatch} and last ${suffixMatch} characters as your reference address, but the middle is DIFFERENT. Do NOT send!`,
    };
  }

  return {
    checked: true,
    isSuspiciousLookalike: false,
    isExactMatch: false,
    message: 'Does NOT match your reference address — verify you copied the right destination.',
  };
}
