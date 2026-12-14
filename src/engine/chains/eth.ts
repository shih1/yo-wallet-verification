import { lookupKnownEntity } from '../registry/entities';
import type { CounterpartyHit, OnChainFacts, RecentTx, TokenHolding } from '../types';

interface BlockscoutAddress {
  hash?: string;
  coin_balance?: string | null;
  exchange_rate?: string | null;
  is_contract?: boolean;
  is_verified?: boolean;
  name?: string | null;
  ens_domain_name?: string | null;
  creator_address_hash?: string | null;
  creation_transaction_hash?: string | null;
  public_tags?: Array<{ display_name?: string; name?: string }>;
}

interface BlockscoutCounters {
  transactions_count?: string;
  token_transfers_count?: string;
  gas_usage_count?: string;
}

interface BlockscoutTxList {
  items?: Array<{
    hash?: string;
    timestamp?: string;
    value?: string;
    fee?: { value?: string };
    method?: string | null;
    status?: string;
    from?: { hash?: string; name?: string | null; ens_domain_name?: string | null };
    to?: { hash?: string; name?: string | null; ens_domain_name?: string | null };
  }>;
}

interface BlockscoutTokensResponse {
  items?: Array<{
    value?: string;
    token?: {
      address?: string;
      address_hash?: string;
      symbol?: string | null;
      name?: string | null;
      decimals?: string | null;
      exchange_rate?: string | null;
    };
  }>;
}

const API_BASE = 'https://eth.blockscout.com/api/v2';

function formatTokenBalance(rawValue: string, decimals: number): { num: number; formatted: string } {
  try {
    const val = BigInt(rawValue);
    const d = Math.min(Math.max(decimals, 0), 36);
    const num = Number(val) / Math.pow(10, d);
    if (!Number.isFinite(num)) return { num: 0, formatted: '0' };
    if (num >= 1_000_000) return { num, formatted: `${(num / 1_000_000).toFixed(2)}M` };
    if (num >= 1_000) return { num, formatted: num.toLocaleString('en-US', { maximumFractionDigits: 2 }) };
    if (num >= 1) return { num, formatted: num.toLocaleString('en-US', { maximumFractionDigits: 4 }) };
    return { num, formatted: num.toPrecision(4) };
  } catch {
    return { num: 0, formatted: '0' };
  }
}

export async function fetchEthFacts(address: string): Promise<OnChainFacts> {
  const explorerUrl = `https://eth.blockscout.com/address/${address}`;
  const nowIso = new Date().toISOString();

  try {
    const [addrRes, countersRes, txsRes, tokensRes] = await Promise.all([
      fetch(`${API_BASE}/addresses/${encodeURIComponent(address)}`),
      fetch(`${API_BASE}/addresses/${encodeURIComponent(address)}/counters`).catch(() => null),
      fetch(`${API_BASE}/addresses/${encodeURIComponent(address)}/transactions`).catch(() => null),
      fetch(`${API_BASE}/addresses/${encodeURIComponent(address)}/tokens?type=ERC-20`).catch(() => null),
    ]);

    if (!addrRes.ok) {
      throw new Error(`Blockscout returned HTTP ${addrRes.status}`);
    }

    const addrData = (await addrRes.json()) as BlockscoutAddress;
    const counters: BlockscoutCounters =
      countersRes && countersRes.ok ? ((await countersRes.json()) as BlockscoutCounters) : {};
    const txList: BlockscoutTxList =
      txsRes && txsRes.ok ? ((await txsRes.json()) as BlockscoutTxList) : { items: [] };
    const tokensData: BlockscoutTokensResponse =
      tokensRes && tokensRes.ok ? ((await tokensRes.json()) as BlockscoutTokensResponse) : { items: [] };

    const weiStr = addrData.coin_balance ?? '0';
    const balanceNative = Number(BigInt(weiStr)) / 1e18;
    const usdPriceRaw = addrData.exchange_rate ? Number(addrData.exchange_rate) : undefined;
    const usdPrice = usdPriceRaw && Number.isFinite(usdPriceRaw) && usdPriceRaw > 0 ? usdPriceRaw : undefined;
    const balanceUsd = usdPrice ? balanceNative * usdPrice : undefined;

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

    // Parse ERC-20 token holdings
    const tokenHoldings: TokenHolding[] = (tokensData.items ?? [])
      .filter((item) => item.value && item.value !== '0' && item.token?.symbol)
      .map((item) => {
        const decimals = Number.parseInt(item.token?.decimals ?? '18', 10) || 18;
        const { num, formatted } = formatTokenBalance(item.value ?? '0', decimals);
        const rate = item.token?.exchange_rate ? Number(item.token.exchange_rate) : undefined;
        const usdValue = rate && Number.isFinite(rate) && rate > 0 ? num * rate : undefined;
        return {
          symbol: item.token?.symbol ?? 'TOKEN',
          name: item.token?.name ?? item.token?.symbol ?? 'Unknown Token',
          balanceFormatted: formatted,
          usdValue,
          contractAddress: item.token?.address_hash ?? item.token?.address ?? '',
        };
      })
      .sort((a, b) => (b.usdValue ?? -1) - (a.usdValue ?? -1))
      .slice(0, 12);

    // 1-hop counterparty scan + recent transactions
    const cpMap = new Map<string, CounterpartyHit>();
    const normTarget = address.toLowerCase();
    const recentTxs: RecentTx[] = [];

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

      if (recentTxs.length < 15 && item.hash) {
        const isFrom = from?.toLowerCase() === normTarget;
        const isTo = to?.toLowerCase() === normTarget;
        const direction: 'in' | 'out' | 'self' = isFrom && isTo ? 'self' : isFrom ? 'out' : 'in';
        const cpAddr = direction === 'out' ? to : from;
        const cpObj = direction === 'out' ? item.to : item.from;
        const cpEntity = cpAddr ? lookupKnownEntity('ETH', cpAddr) : null;
        const counterpartyLabel = cpEntity
          ? `${cpEntity.entity} (${cpEntity.label})`
          : cpObj?.ens_domain_name || cpObj?.name || undefined;

        const valNative = item.value ? Number(BigInt(item.value)) / 1e18 : 0;
        const feeNative = item.fee?.value ? Number(BigInt(item.fee.value)) / 1e18 : undefined;
        const ts = item.timestamp ? Math.floor(Date.parse(item.timestamp) / 1000) : undefined;

        recentTxs.push({
          hash: item.hash,
          explorerUrl: `https://eth.blockscout.com/tx/${item.hash}`,
          timestampUnix: ts && ts > 0 ? ts : undefined,
          confirmed: true,
          direction,
          amountNative: valNative,
          symbol: 'ETH',
          feeNative,
          counterparty: cpAddr,
          counterpartyLabel,
          method: item.method || undefined,
          status: item.status === 'error' ? 'error' : 'ok',
        });
      }
    }

    return {
      chain: 'ETH',
      status: 'ok',
      explorerUrl,
      explorerName: 'Blockscout (Ethereum)',
      txCount,
      tokenTransferCount: tokenTransfers,
      gasUsedTotal: counters.gas_usage_count,
      creatorAddress: addrData.creator_address_hash ?? undefined,
      creationTxHash: addrData.creation_transaction_hash ?? undefined,
      tokenHoldings,
      recentTxs,
      balanceNative,
      nativeSymbol: 'ETH',
      usdPrice,
      balanceUsd,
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
