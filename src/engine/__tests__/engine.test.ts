import { describe, expect, it } from 'vitest';
import { answerDeterministically } from '../ai/explainer';
import { classifyInput, runTextScamCheck } from '../checkUniversal';
import { matchScamPlaybook } from '../data/scams';
import { detectAddress, detectAddressPoisoning } from '../detect';
import { DEFAULT_KWARGS } from '../index';
import { lookupKnownEntity } from '../registry/entities';
import { lookupThreat } from '../registry/threats';
import type { OnChainFacts } from '../types';
import { buildVerdict } from '../verdict';
import { normalizeDomain } from '../verifyDomain';

function mockFacts(overrides: Partial<OnChainFacts> = {}): OnChainFacts {
  return {
    chain: 'BTC',
    status: 'ok',
    explorerUrl: 'https://mempool.space/address/test',
    explorerName: 'mempool.space',
    txCount: 0,
    balanceNative: 0,
    nativeSymbol: 'BTC',
    isBrandNew: true,
    isContract: false,
    publicTags: [],
    burnerSignals: ['Brand-new empty wallet: 0 prior transactions on the blockchain.'],
    burnerScore: 55,
    knownCounterparties: [],
    fetchedAtIso: new Date().toISOString(),
    ...overrides,
  };
}

describe('detectAddress', () => {
  it('detects BTC legacy, P2SH, SegWit, and Taproot', () => {
    expect(detectAddress('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')?.format).toBe('BTC_P2PKH_LEGACY');
    expect(detectAddress('34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo')?.format).toBe('BTC_P2SH');
    expect(detectAddress('bc1qm34lsc65zpw79lxes69zkqmk6ee3ewf0j77s3h')?.format).toBe('BTC_BECH32_SEGWIT');
    expect(
      detectAddress('bc1p5cyxnuxmeuwuvkwfem96lqzszd02n6xdcjrs20cac6yqjjwudpxqkedrcr')?.format,
    ).toBe('BTC_BECH32M_TAPROOT');
  });

  it('detects ETH and LTC formats', () => {
    expect(detectAddress('0xA9D1e08C7793af67e9d92fe308d5697FB81d3E43')?.chain).toBe('ETH');
    expect(detectAddress('M8T1B2Z97gVdvmfkQcAtYbEepune1tzGua')?.chain).toBe('LTC');
    expect(detectAddress('ltc1q226a99f838f9f320s290k35n5906x99t9v6466')?.chain).toBe('LTC');
  });

  it('rejects invalid addresses', () => {
    expect(detectAddress('')).toBeNull();
    expect(detectAddress('not-a-wallet')).toBeNull();
    expect(detectAddress('0x1234')).toBeNull();
  });
});

describe('detectAddressPoisoning', () => {
  it('flags suspicious lookalike addresses sharing first and last characters', () => {
    const res = detectAddressPoisoning(
      '0xA9D10000000000000000000000000000000d3E43',
      '0xA9D1e08C7793af67e9d92fe308d5697FB81d3E43',
    );
    expect(res.checked).toBe(true);
    expect(res.isSuspiciousLookalike).toBe(true);
  });

  it('recognizes exact match safely', () => {
    const res = detectAddressPoisoning(
      '0xA9D1e08C7793af67e9d92fe308d5697FB81d3E43',
      '0xa9d1e08c7793af67e9d92fe308d5697fb81d3e43',
    );
    expect(res.isExactMatch).toBe(true);
    expect(res.isSuspiciousLookalike).toBe(false);
  });
});

describe('registries & verdict engine', () => {
  it('verifies public Coinbase 10 hot wallet as VERIFIED_ENTITY', () => {
    const addr = '0xA9D1e08C7793af67e9d92fe308d5697FB81d3E43';
    const detected = detectAddress(addr)!;
    const entityMatch = lookupKnownEntity('ETH', addr);
    expect(entityMatch?.entitySlug).toBe('coinbase');

    const res = buildVerdict({
      detected,
      kwargs: { ...DEFAULT_KWARGS, claimed: 'coinbase' },
      entityMatch,
      threatMatch: null,
      onChain: mockFacts({ chain: 'ETH', nativeSymbol: 'ETH', isBrandNew: false, txCount: 500000, burnerSignals: [], burnerScore: 0 }),
      poisoning: { checked: false, isSuspiciousLookalike: false, isExactMatch: false },
    });

    expect(res.verdict).toBe('VERIFIED_ENTITY');
    expect(res.headline).toContain('Coinbase');
  });

  it('flags OFAC sanctioned address as DO_NOT_SEND', () => {
    const addr = '0x8589427373D6D84E98730D7795D8f6f8731FDA16';
    const detected = detectAddress(addr)!;
    const threatMatch = lookupThreat('ETH', addr);
    expect(threatMatch?.category).toBe('ofac_sanctioned');

    const res = buildVerdict({
      detected,
      kwargs: DEFAULT_KWARGS,
      entityMatch: null,
      threatMatch,
      onChain: mockFacts({ chain: 'ETH', nativeSymbol: 'ETH' }),
      poisoning: { checked: false, isSuspiciousLookalike: false, isExactMatch: false },
    });

    expect(res.verdict).toBe('DO_NOT_SEND');
  });

  it('explicitly confirms NOT Coinbase on unverified BTC wallet', () => {
    const addr = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa';
    const detected = detectAddress(addr)!;

    const res = buildVerdict({
      detected,
      kwargs: { ...DEFAULT_KWARGS, claimed: 'coinbase' },
      entityMatch: null,
      threatMatch: null,
      onChain: mockFacts(),
      poisoning: { checked: false, isSuspiciousLookalike: false, isExactMatch: false },
    });

    expect(res.verdict).toBe('UNVERIFIED_CAUTION');
    expect(res.headline).toContain('NOT A VERIFIED COINBASE ADDRESS');
    expect(res.policyCallout).toContain('Coinbase Vaults are 100% internal');
  });

  it('triggers DO_NOT_SEND on Coinbase Vault support call scam script', () => {
    const addr = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa';
    const detected = detectAddress(addr)!;

    const res = buildVerdict({
      detected,
      kwargs: {
        ...DEFAULT_KWARGS,
        claimed: 'coinbase',
        reason: 'support_vault',
        contactChannel: 'google_meet',
        situation: 'They read back 3 words I emailed to security@coinbase.com and asked me to move BTC to a Vault.',
      },
      entityMatch: null,
      threatMatch: null,
      onChain: mockFacts(),
      poisoning: { checked: false, isSuspiciousLookalike: false, isExactMatch: false },
    });

    expect(res.verdict).toBe('DO_NOT_SEND');
    expect(res.scamTriggers.length).toBeGreaterThanOrEqual(3);

    const qa = answerDeterministically(res, 'They read back 3 words I emailed to Coinbase — are they legit?');
    expect(qa).toContain('compromised-email');
  });

  it('detects entity mismatch when claiming Coinbase on a Binance address', () => {
    const addr = '34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo';
    const detected = detectAddress(addr)!;
    const entityMatch = lookupKnownEntity('BTC', addr);

    const res = buildVerdict({
      detected,
      kwargs: { ...DEFAULT_KWARGS, claimed: 'coinbase' },
      entityMatch,
      threatMatch: null,
      onChain: mockFacts({ isBrandNew: false, txCount: 1000, burnerSignals: [], burnerScore: 0 }),
      poisoning: { checked: false, isSuspiciousLookalike: false, isExactMatch: false },
    });

    expect(res.verdict).toBe('DO_NOT_SEND');
    expect(res.scamTriggers.some((t) => t.includes('Entity mismatch'))).toBe(true);
  });
});

describe('normalizeDomain', () => {
  it('normalizes valid domains and rejects invalid ones', () => {
    expect(normalizeDomain('https://Coinbase.com/foo')).toBe('coinbase.com');
    expect(normalizeDomain('example.org')).toBe('example.org');
    expect(normalizeDomain('not a domain')).toBeNull();
  });
});

describe('universal scam & input classifier', () => {
  it('classifies wallets, domains, emails, and plain text accurately', () => {
    expect(classifyInput('0xA9D1e08C7793af67e9d92fe308d5697FB81d3E43').kind).toBe('wallet');
    expect(classifyInput('Send BTC to 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa now').kind).toBe('wallet');
    expect(classifyInput('usps-track-redelivery.top').kind).toBe('domain');
    expect(classifyInput('security@coinbase-vault.com').domainInfo?.email).toBe('security@coinbase-vault.com');
    expect(classifyInput('Chase called asking for my 6-digit code').kind).toBe('text');
  });

  it('matches non-crypto scam scripts in the playbook', () => {
    expect(matchScamPlaybook('Chase fraud dept asked for my 6-digit 2FA code')[0]?.id).toBe('bank-fraud-2fa-theft');
    expect(matchScamPlaybook('Buyer said pay $300 to upgrade Zelle to a business account')[0]?.id).toBe(
      'zelle-business-upgrade',
    );
    expect(matchScamPlaybook('USPS package held due to incomplete address')[0]?.id).toBe('usps-toll-smishing');
    expect(runTextScamCheck('Geek Squad renewal rep asked me to install AnyDesk').verdict).toBe('LIKELY_SCAM');
  });
});
