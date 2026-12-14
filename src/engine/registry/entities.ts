import entitiesRaw from '../data/entities.json';
import type { Chain, ClaimedEntity, KnownEntity } from '../types';

const ENTITIES: KnownEntity[] = entitiesRaw as KnownEntity[];

const BY_KEY = new Map<string, KnownEntity>();
for (const entry of ENTITIES) {
  const key = `${entry.chain}:${entry.chain === 'ETH' ? entry.address.toLowerCase() : entry.address}`;
  BY_KEY.set(key, entry);
  // Also index lowercase for bech32 BTC/LTC
  BY_KEY.set(`${entry.chain}:${entry.address.toLowerCase()}`, entry);
}

export function lookupKnownEntity(chain: Chain, address: string): KnownEntity | null {
  return (
    BY_KEY.get(`${chain}:${address}`) ??
    BY_KEY.get(`${chain}:${address.toLowerCase()}`) ??
    null
  );
}

export const EXCHANGE_POLICIES: Record<ClaimedEntity, { title: string; rule: string } | null> = {
  any: null,
  coinbase: {
    title: 'Coinbase Security Fact',
    rule: 'Coinbase Vaults are 100% internal to your Coinbase account. Real Coinbase Support will NEVER call you unexpectedly, join a Google Meet, or ask you to withdraw crypto to an external address to "protect" your funds.',
  },
  binance: {
    title: 'Binance Security Fact',
    rule: 'Binance will NEVER ask you to transfer funds to an external "safe wallet" or "security vault" over phone, SMS, or video call.',
  },
  kraken: {
    title: 'Kraken Security Fact',
    rule: 'Kraken Support will NEVER instruct you to move assets to an external wallet address to secure your account.',
  },
  gemini: {
    title: 'Gemini Security Fact',
    rule: 'Gemini will NEVER ask you to withdraw funds to an external address during a security incident.',
  },
  support: {
    title: 'Universal Support Rule',
    rule: 'NO legitimate crypto exchange, bank, or tech support team (Google, Apple, Coinbase, Kraken) will ever ask you to send cryptocurrency to an external wallet to "keep it safe" or "verify your account."',
  },
  irs_gov: {
    title: 'Government / Law Enforcement Rule',
    rule: 'The IRS, FBI, police, and government agencies NEVER accept or ask you to move funds into cryptocurrency wallets or Bitcoin ATMs. Any such demand is 100% a scam.',
  },
  friend: {
    title: 'Verify Out-of-Band',
    rule: 'If a friend or family member texted/emailed asking for crypto, call them on a phone number you already had saved—hacked accounts are commonly used to impersonate friends.',
  },
};
