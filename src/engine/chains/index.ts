import { getCached, setCached } from './cache';
import { fetchEsploraFacts } from './esplora';
import { fetchEthFacts } from './eth';
import { fetchDogeFacts, fetchSolFacts, fetchTrxFacts, fetchXrpFacts } from './extraChains';
import type { Chain, OnChainFacts } from '../types';

export async function fetchOnChainFacts(chain: Chain, address: string): Promise<OnChainFacts> {
  const key = `${chain}:${address.toLowerCase()}`;
  const cached = getCached<OnChainFacts>(key);
  if (cached) return cached;

  let facts: OnChainFacts;
  switch (chain) {
    case 'ETH':
      facts = await fetchEthFacts(address);
      break;
    case 'BTC':
    case 'LTC':
      facts = await fetchEsploraFacts(chain, address);
      break;
    case 'SOL':
      facts = await fetchSolFacts(address);
      break;
    case 'TRX':
      facts = await fetchTrxFacts(address);
      break;
    case 'XRP':
      facts = await fetchXrpFacts(address);
      break;
    case 'DOGE':
      facts = await fetchDogeFacts(address);
      break;
  }

  if (facts.status === 'ok') {
    setCached(key, facts, 60_000);
  }
  return facts;
}
