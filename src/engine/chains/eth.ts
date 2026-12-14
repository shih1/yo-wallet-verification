import { lookupKnownEntity } from '../registry/entities';
import type { CounterpartyHit, OnChainFacts } from '../types';

interface BlockscoutAddress {
  hash?: string;
  coin_balance?: string | null;
  is_contract?: boolean;
  is_verified?: boolean;
  name?: string | null;
  ens_domain_name?: string | null;
  public_tags?: Array<{ display_name?: string; name?: string }>;
}

interface BlockscoutCounters {
  transactions_count?: string;
  token_transfers_count?: string;
}

interface BlockscoutTxList {
  items?: Array<{
    timestamp?: string;
    from?: { hash?: string };
    to?: { hash?: string };
  }>;
}

const API_BASE = 'https://eth.blockscout.com/api/v2';

export async function fetchEthFacts(address: string): Promise<OnChainFacts> {
  const explorerUrl = `https://eth.blockscout.com/address/${address}`;
  const nowIso = new Date().toISOString();

  try {
    const [addrRes, countersRes, txsRes] = await Promise.all([
      fetch(`${API_BASE}/addresses/${encodeURIComponent(address)}`),
      fetch(`${API_BASE}/addresses/${encodeURIComponent(address)}/counters`).catch(() => null),
      fetch(`${API_BASE}/addresses/${encodeURIComponent(address)}/transactions`).catch(() => null),
    ]);

    if (!addrRes.ok) {
      throw new Error(`Blockscout returned HTTP ${addrRes.status}`);
    }

    const addrData = (await addrRes.json()) as BlockscoutAddress;
    const counters: BlockscoutCounters =
      countersRes && countersRes.ok ? ((await countersRes.json()) as BlockscoutCounters) : {};
    const txList: BlockscoutTxList =
      txsRes && txsRes.ok ? ((await txsRes.json()) as BlockscoutTxList) : { items: [] };

    const weiStr = addrData.coin_balance ?? '0';
    const balanceNative = Number(BigInt(weiStr)) / 1e18;
    const txCount = Number.parseInt(counters.transactions_count ?? '0', 10) || 0;
    const tokenTransfers = Number.parseInt(counters.token_transfers_count ?? '0', 10) || 0;
    const totalActivity = txCount + tokenTransfers;

    const publicTags = (addrData.public_tags ?? [])
      .map((t) => t.display_name || t.name)
      .filter((t): t is string => Boolean(t));

    const items = txList.items ?? [];
    const timestamps = items
      .map((i) => (i.timestamp ? Math.floor(Date.parse(i.timestamp) / 1000) : 0))
      .filter((t) => t > 0)
      .sort((a, b) => a - b);

    const firstSeenUnix = timestamps.length > 0 ? timestamps[0] : undefined;
    const lastSeenUnix = timestamps.length > 0 ? timestamps[timestamps.length - 1] : undefined;
    const isBrandNew = totalActivity === 0 && balanceNative === 0;
    const isContract = Boolean(addrData.is_contract);

    const burnerSignals: string[] = [];
    let burnerScore = 0;

    if (isBrandNew) {
      burnerSignals.push('Brand-new empty Ethereum wallet: 0 transactions and 0 ETH balance.');
      burnerScore += 55;
    } else if (!isContract) {
      if (txCount <= 3 && balanceNative < 0.0005) {
        burnerSignals.push(
          `Near-empty pass-through pattern: only ${txCount} tx${txCount === 1 ? '' : 's'} and dust balance (${balanceNative.toFixed(6)} ETH) remaining.`,
        );
        burnerScore += 45;
      }
      if (txCount <= 5 && firstSeenUnix && lastSeenUnix && lastSeenUnix - firstSeenUnix <= 86400 && balanceNative < 0.001) {
        burnerSignals.push('Short-lived wallet: active within a single 24-hour window and emptied.');
        burnerScore += 30;
      }
    }

    if (isContract && !addrData.is_verified && publicTags.length === 0) {
      burnerSignals.push('Unverified smart contract: source code is not publicly verified.');
      burnerScore += 40;
    }

    // 1-hop counterparty scan
    const cpMap = new Map<string, CounterpartyHit>();
    const normTarget = address.toLowerCase();

    for (const item of items.slice(0, 25)) {
      const from = item.from?.hash;
      const to = item.to?.hash;
      if (from && from.toLowerCase() !== normTarget) {
        const entity = lookupKnownEntity('ETH', from);
        if (entity) {
          const existing = cpMap.get(from.toLowerCase());
          if (!existing) cpMap.set(from.toLowerCase(), { address: from, direction: 'in', entity });
          else if (existing.direction === 'out') existing.direction = 'both';
        }
      }
      if (to && to.toLowerCase() !== normTarget) {
        const entity = lookupKnownEntity('ETH', to);
        if (entity) {
          const existing = cpMap.get(to.toLowerCase());
          if (!existing) cpMap.set(to.toLowerCase(), { address: to, direction: 'out', entity });
          else if (existing.direction === 'in') existing.direction = 'both';
        }
      }
    }

    return {
      chain: 'ETH',
      status: 'ok',
      explorerUrl,
      explorerName: 'Blockscout (Ethereum)',
      txCount,
      balanceNative,
      nativeSymbol: 'ETH',
      firstSeenUnix,
      lastSeenUnix,
      isBrandNew,
      isContract,
      contractVerified: addrData.is_verified,
      contractName: addrData.name ?? undefined,
      ensName: addrData.ens_domain_name ?? undefined,
      publicTags,
      burnerSignals,
      burnerScore: Math.min(100, burnerScore),
      knownCounterparties: Array.from(cpMap.values()),
      fetchedAtIso: nowIso,
    };
  } catch (err) {
    return {
      chain: 'ETH',
      status: 'error',
      errorMessage: err instanceof Error ? err.message : 'Failed to query Blockscout',
      explorerUrl,
      explorerName: 'Blockscout (Ethereum)',
      txCount: 0,
      balanceNative: 0,
      nativeSymbol: 'ETH',
      isBrandNew: false,
      isContract: false,
      publicTags: [],
      burnerSignals: [],
      burnerScore: 0,
      knownCounterparties: [],
      fetchedAtIso: nowIso,
    };
  }
}
