import { lookupKnownEntity } from '../registry/entities';
import type { Chain, CounterpartyHit, OnChainFacts } from '../types';

interface EsploraStats {
  funded_txo_count: number;
  funded_txo_sum: number;
  spent_txo_count: number;
  spent_txo_sum: number;
  tx_count: number;
}

interface EsploraAddressResponse {
  address: string;
  chain_stats: EsploraStats;
  mempool_stats: EsploraStats;
}

interface EsploraTx {
  txid: string;
  status?: {
    confirmed?: boolean;
    block_time?: number;
  };
  vin?: Array<{
    prevout?: {
      scriptpubkey_address?: string;
    };
  }>;
  vout?: Array<{
    scriptpubkey_address?: string;
  }>;
}

const CONFIG: Record<'BTC' | 'LTC', { apiBase: string; explorerBase: string; explorerName: string; symbol: string }> = {
  BTC: {
    apiBase: 'https://mempool.space/api',
    explorerBase: 'https://mempool.space/address',
    explorerName: 'mempool.space',
    symbol: 'BTC',
  },
  LTC: {
    apiBase: 'https://litecoinspace.org/api',
    explorerBase: 'https://litecoinspace.org/address',
    explorerName: 'litecoinspace.org',
    symbol: 'LTC',
  },
};

export async function fetchEsploraFacts(chain: 'BTC' | 'LTC', address: string): Promise<OnChainFacts> {
  const cfg = CONFIG[chain];
  const explorerUrl = `${cfg.explorerBase}/${address}`;
  const nowIso = new Date().toISOString();

  try {
    const [addrRes, txsRes] = await Promise.all([
      fetch(`${cfg.apiBase}/address/${encodeURIComponent(address)}`),
      fetch(`${cfg.apiBase}/address/${encodeURIComponent(address)}/txs`).catch(() => null),
    ]);

    if (!addrRes.ok) {
      throw new Error(`Explorer returned HTTP ${addrRes.status}`);
    }

    const data = (await addrRes.json()) as EsploraAddressResponse;
    const txs: EsploraTx[] = txsRes && txsRes.ok ? ((await txsRes.json()) as EsploraTx[]) : [];

    const fundedSum = (data.chain_stats.funded_txo_sum ?? 0) + (data.mempool_stats.funded_txo_sum ?? 0);
    const spentSum = (data.chain_stats.spent_txo_sum ?? 0) + (data.mempool_stats.spent_txo_sum ?? 0);
    const fundedCount = (data.chain_stats.funded_txo_count ?? 0) + (data.mempool_stats.funded_txo_count ?? 0);
    const spentCount = (data.chain_stats.spent_txo_count ?? 0) + (data.mempool_stats.spent_txo_count ?? 0);
    const txCount = (data.chain_stats.tx_count ?? 0) + (data.mempool_stats.tx_count ?? 0);

    const balanceNative = Math.max(0, fundedSum - spentSum) / 1e8;
    const totalReceivedNative = fundedSum / 1e8;
    const totalSentNative = spentSum / 1e8;

    const times = txs
      .map((t) => t.status?.block_time)
      .filter((t): t is number => typeof t === 'number' && t > 0)
      .sort((a, b) => a - b);

    const firstSeenUnix = times.length > 0 ? times[0] : undefined;
    const lastSeenUnix = times.length > 0 ? times[times.length - 1] : undefined;
    const isBrandNew = txCount === 0;

    // Burner / pass-through heuristics
    const burnerSignals: string[] = [];
    let burnerScore = 0;

    if (isBrandNew) {
      burnerSignals.push('Brand-new empty wallet: 0 prior transactions on the blockchain.');
      burnerScore += 55;
    } else {
      const sweepRatio = totalReceivedNative > 0 ? totalSentNative / totalReceivedNative : 0;
      if (sweepRatio >= 0.99 && balanceNative < 0.0001) {
        burnerSignals.push(
          `100% drained: received ${totalReceivedNative.toFixed(6)} ${cfg.symbol} and forwarded all of it out (0 balance left).`,
        );
        burnerScore += 35;
      }
      if (txCount <= 10 && firstSeenUnix && lastSeenUnix) {
        const lifespanHours = (lastSeenUnix - firstSeenUnix) / 3600;
        if (lifespanHours <= 24 && sweepRatio >= 0.95) {
          burnerSignals.push(
            `Rapid pass-through: active for less than 24 hours (${Math.max(1, Math.round(lifespanHours * 60))} min window), then emptied — typical of a single-use burner wallet.`,
          );
          burnerScore += 40;
        }
      }
      if (txCount <= 3 && !isBrandNew) {
        burnerSignals.push(`Very low history: only ${txCount} total transaction${txCount === 1 ? '' : 's'} ever.`);
        burnerScore += 15;
      }
    }

    // 1-hop counterparty lookup against known entity registry
    const cpMap = new Map<string, CounterpartyHit>();
    const normTarget = address.toLowerCase();

    for (const tx of txs.slice(0, 25)) {
      const inAddrs = (tx.vin ?? [])
        .map((v) => v.prevout?.scriptpubkey_address)
        .filter((a): a is string => Boolean(a));
      const outAddrs = (tx.vout ?? [])
        .map((v) => v.scriptpubkey_address)
        .filter((a): a is string => Boolean(a));

      const targetWasInput = inAddrs.some((a) => a.toLowerCase() === normTarget);
      const targetWasOutput = outAddrs.some((a) => a.toLowerCase() === normTarget);

      const record = (addr: string, dir: 'in' | 'out') => {
        if (addr.toLowerCase() === normTarget) return;
        const entity = lookupKnownEntity(chain as Chain, addr);
        if (!entity) return;
        const existing = cpMap.get(addr.toLowerCase());
        if (!existing) {
          cpMap.set(addr.toLowerCase(), { address: addr, direction: dir, entity });
        } else if (existing.direction !== dir) {
          existing.direction = 'both';
        }
      };

      if (targetWasOutput) {
        for (const a of inAddrs) record(a, 'in');
      }
      if (targetWasInput) {
        for (const a of outAddrs) record(a, 'out');
      }
    }

    return {
      chain,
      status: 'ok',
      explorerUrl,
      explorerName: cfg.explorerName,
      txCount,
      fundedCount,
      spentCount,
      balanceNative,
      nativeSymbol: cfg.symbol,
      totalReceivedNative,
      totalSentNative,
      firstSeenUnix,
      lastSeenUnix,
      isBrandNew,
      isContract: false,
      publicTags: [],
      burnerSignals,
      burnerScore: Math.min(100, burnerScore),
      knownCounterparties: Array.from(cpMap.values()),
      fetchedAtIso: nowIso,
    };
  } catch (err) {
    return {
      chain,
      status: 'error',
      errorMessage: err instanceof Error ? err.message : 'Failed to query live explorer',
      explorerUrl,
      explorerName: cfg.explorerName,
      txCount: 0,
      balanceNative: 0,
      nativeSymbol: cfg.symbol,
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
