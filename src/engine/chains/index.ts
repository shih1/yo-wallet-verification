import { getCached, setCached } from './cache';
import { fetchEsploraFacts } from './esplora';
import { fetchEthFacts } from './eth';
import type { Chain, OnChainFacts } from '../types';

export async function fetchOnChainFacts(chain: Chain, address: string): Promise<OnChainFacts> {
  const key = `${chain}:${address.toLowerCase()}`;
  const cached = getCached<OnChainFacts>(key);
  if (cached) return cached;

  const facts =
    chain === 'ETH'
      ? await fetchEthFacts(address)
      : await fetchEsploraFacts(chain, address);

  if (facts.status === 'ok') {
    setCached(key, facts, 60_000);
  }
  return facts;
}
