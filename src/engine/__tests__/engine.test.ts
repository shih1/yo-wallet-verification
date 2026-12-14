import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerDeterministically } from '../ai/explainer';
import { classifyInput, runDomainCheck, runTextScamCheck } from '../checkUniversal';
import { matchScamPlaybook, SCAM_PLAYBOOK } from '../data/scams';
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

  it('detects ETH, LTC, SOL, TRX, XRP, and DOGE formats', () => {
    expect(detectAddress('0xA9D1e08C7793af67e9d92fe308d5697FB81d3E43')?.chain).toBe('ETH');
    expect(detectAddress('M8T1B2Z97gVdvmfkQcAtYbEepune1tzGua')?.chain).toBe('LTC');
    expect(detectAddress('ltc1q226a99f838f9f320s290k35n5906x99t9v6466')?.chain).toBe('LTC');
    expect(detectAddress('H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS')?.chain).toBe('SOL');
    expect(detectAddress('TNPeeaaFB7K9cmo4uQpcU32zGK8G1NYqeL')?.chain).toBe('TRX');
    expect(detectAddress('rEb8TK3gBgk5auZkwc6sHnwrGVJH8DuaLh')?.chain).toBe('XRP');
    expect(detectAddress('DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L')?.chain).toBe('DOGE');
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
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('classifies wallets, domains, emails, and plain text accurately', () => {
    expect(classifyInput('0xA9D1e08C7793af67e9d92fe308d5697FB81d3E43').kind).toBe('wallet');
    expect(classifyInput('Send BTC to 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa now').kind).toBe('wallet');
    expect(classifyInput('usps-track-redelivery.top').kind).toBe('domain');
    expect(classifyInput('security@coinbase-vault.com').domainInfo?.email).toBe('security@coinbase-vault.com');
    expect(classifyInput('Chase called asking for my 6-digit code').kind).toBe('text');
  });

  it('matches every scam playbook entry against its own example text', () => {
    for (const entry of SCAM_PLAYBOOK) {
      const hits = matchScamPlaybook(entry.exampleText);
      expect(hits.map((h) => h.id), `Expected "${entry.id}" to match its exampleText`).toContain(entry.id);
      expect(runTextScamCheck(entry.exampleText).verdict).toBe('LIKELY_SCAM');
    }
  });

  it('returns UNKNOWN_CAUTION (never a false green) on unrecognized text', () => {
    const res = runTextScamCheck('Hey want to grab lunch tomorrow at noon?');
    expect(res.verdict).toBe('UNKNOWN_CAUTION');
    expect(res.matchedPlaybooks).toHaveLength(0);
  });

  it('flags known bad wallets (OFAC, exploits, burn address, token contracts) as DO_NOT_SEND', () => {
    const badWallets = [
      '0x8589427373D6D84E98730D7795D8f6f8731FDA16', // Tornado Cash Router
      '0x098B716B8Aaf21512996dC57EB0615e2383E2f96', // Lazarus / Ronin
      '0x59ABf3837Fa962d6853b4Cc0a19513AA031fd32b', // FTX Drainer
      '0x000000000000000000000000000000000000dEaD', // ETH Burn
      '12QtD5BFwRsdNsAZY76UVE1xyCGNTojH9h', // OFAC BTC
      '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', // USDC Token Contract
    ];

    for (const addr of badWallets) {
      const detected = detectAddress(addr)!;
      expect(detected).not.toBeNull();
      const entityMatch = lookupKnownEntity(detected.chain, addr);
      const threatMatch = lookupThreat(detected.chain, addr);
      const res = buildVerdict({
        detected,
        kwargs: DEFAULT_KWARGS,
        entityMatch,
        threatMatch,
        onChain: mockFacts({ chain: detected.chain, nativeSymbol: detected.chain }),
        poisoning: { checked: false, isSuspiciousLookalike: false, isExactMatch: false },
      });
      expect(res.verdict).toBe('DO_NOT_SEND');
    }
  });

  it('verifies known good public exchange wallets across all 7 chains', () => {
    const goodWallets = [
      { addr: '0xA9D1e08C7793af67e9d92fe308d5697FB81d3E43', entity: 'Coinbase' },
      { addr: 'bc1q7cyrfmck2ffu2ud3rn5l5a8yv6f0chkp0zpemf', entity: 'Coinbase' },
      { addr: '34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo', entity: 'Binance' },
      { addr: '0x2910543Af39abA0Cd09dBb2D50200b3E800A63D2', entity: 'Kraken' },
      { addr: 'M8T1B2Z97gVdvmfkQcAtYbEepune1tzGua', entity: 'Binance' },
      { addr: 'H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS', entity: 'Coinbase' },
      { addr: 'TNPeeaaFB7K9cmo4uQpcU32zGK8G1NYqeL', entity: 'Binance' },
      { addr: 'rEb8TK3gBgk5auZkwc6sHnwrGVJH8DuaLh', entity: 'Binance' },
      { addr: 'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L', entity: 'Robinhood' },
    ];

    for (const { addr, entity } of goodWallets) {
      const detected = detectAddress(addr)!;
      const entityMatch = lookupKnownEntity(detected.chain, addr);
      expect(entityMatch?.entity).toBe(entity);
      const res = buildVerdict({
        detected,
        kwargs: DEFAULT_KWARGS,
        entityMatch,
        threatMatch: null,
        onChain: mockFacts({
          chain: detected.chain,
          nativeSymbol: detected.chain,
          isBrandNew: false,
          txCount: 10000,
          burnerSignals: [],
          burnerScore: 0,
        }),
        poisoning: { checked: false, isSuspiciousLookalike: false, isExactMatch: false },
      });
      expect(res.verdict).toBe('VERIFIED_ENTITY');
    }
  });

  it('detects fake impersonation domains, brand-new domains, and official domains via runDomainCheck', async () => {
    const twoDaysAgo = new Date(Date.now() - 2 * 86400 * 1000).toISOString();
    const tenYearsAgo = new Date(Date.now() - 3650 * 86400 * 1000).toISOString();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('coinbase.com')) {
        return new Response(
          JSON.stringify({ events: [{ eventAction: 'registration', eventDate: tenYearsAgo }] }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({ events: [{ eventAction: 'registration', eventDate: twoDaysAgo }] }),
        { status: 200 },
      );
    });

    const fakeUsps = await runDomainCheck('usps-track-redelivery.top', 'usps-track-redelivery.top');
    expect(fakeUsps.verdict).toBe('DO_NOT_TRUST');
    expect(fakeUsps.impersonatedBrand).toBe('USPS');

    const fakeCoinbase = await runDomainCheck('security@coinbase-vault.com', 'coinbase-vault.com', 'security@coinbase-vault.com');
    expect(fakeCoinbase.verdict).toBe('DO_NOT_TRUST');
    expect(fakeCoinbase.impersonatedBrand).toBe('Coinbase');

    const realCoinbase = await runDomainCheck('coinbase.com', 'coinbase.com');
    expect(realCoinbase.verdict).toBe('OFFICIAL_BRAND');
    expect(realCoinbase.officialBrandMatch).toBe('Coinbase');
  });
});
