import type { OnChainFacts, RecentTx, TokenHolding } from '../types';

async function fetchSpotUsd(symbol: string): Promise<number | undefined> {
  try {
    const res = await fetch(`https://api.coinbase.com/v2/prices/${symbol}-USD/spot`);
    if (!res.ok) return undefined;
    const json = (await res.json()) as { data?: { amount?: string } };
    const price = Number(json.data?.amount);
    return Number.isFinite(price) && price > 0 ? price : undefined;
  } catch {
    return undefined;
  }
}

// ── SOLANA (via publicnode CORS JSON-RPC) ────────────────────────────────────
interface SolRpcResp<T> {
  result?: T;
  error?: { message?: string };
}

interface SolSig {
  signature: string;
  blockTime?: number | null;
  err?: unknown;
}

export async function fetchSolFacts(address: string): Promise<OnChainFacts> {
  const explorerUrl = `https://solscan.io/account/${address}`;
  const nowIso = new Date().toISOString();
  const rpc = 'https://solana-rpc.publicnode.com';

  try {
    const [balRes, sigRes, usdPrice] = await Promise.all([
      fetch(rpc, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getBalance', params: [address] }),
      }),
      fetch(rpc, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'getSignaturesForAddress',
          params: [address, { limit: 25 }],
        }),
      }).catch(() => null),
      fetchSpotUsd('SOL'),
    ]);

    if (!balRes.ok) throw new Error(`Solana RPC returned HTTP ${balRes.status}`);
    const balJson = (await balRes.json()) as SolRpcResp<{ value: number }>;
    if (balJson.error) throw new Error(balJson.error.message || 'Solana RPC error');

    const sigJson: SolRpcResp<SolSig[]> =
      sigRes && sigRes.ok ? ((await sigRes.json()) as SolRpcResp<SolSig[]>) : { result: [] };

    const sigs = sigJson.result ?? [];
    const balanceNative = (balJson.result?.value ?? 0) / 1e9;
    const txCount = sigs.length;
    const times = sigs
      .map((s) => s.blockTime)
      .filter((t): t is number => typeof t === 'number' && t > 0)
      .sort((a, b) => a - b);

    const firstSeenUnix = times[0];
    const lastSeenUnix = times[times.length - 1];
    const isBrandNew = txCount === 0 && balanceNative === 0;

    const burnerSignals: string[] = [];
    let burnerScore = 0;
    if (isBrandNew) {
      burnerSignals.push('Brand-new empty Solana wallet: 0 transactions and 0 SOL.');
      burnerScore += 55;
    } else if (txCount <= 3 && balanceNative < 0.01) {
      burnerSignals.push(`Low history (${txCount} tx${txCount === 1 ? '' : 's'}) and near-zero SOL balance.`);
      burnerScore += 45;
    }

    const recentTxs: RecentTx[] = sigs.slice(0, 10).map((s) => ({
      hash: s.signature,
      explorerUrl: `https://solscan.io/tx/${s.signature}`,
      timestampUnix: s.blockTime ?? undefined,
      confirmed: true,
      direction: 'self',
      amountNative: 0,
      symbol: 'SOL',
      status: s.err ? 'error' : 'ok',
    }));

    return {
      chain: 'SOL',
      status: 'ok',
      explorerUrl,
      explorerName: 'Solscan (Solana)',
      txCount,
      balanceNative,
      nativeSymbol: 'SOL',
      usdPrice,
      balanceUsd: usdPrice ? balanceNative * usdPrice : undefined,
      firstSeenUnix,
      lastSeenUnix,
      recentTxs,
      isBrandNew,
      isContract: false,
      publicTags: [],
      burnerSignals,
      burnerScore: Math.min(100, burnerScore),
      knownCounterparties: [],
      fetchedAtIso: nowIso,
    };
  } catch (err) {
    return {
      chain: 'SOL',
      status: 'error',
      errorMessage: err instanceof Error ? err.message : 'Failed to query Solana RPC',
      explorerUrl,
      explorerName: 'Solscan (Solana)',
      txCount: 0,
      balanceNative: 0,
      nativeSymbol: 'SOL',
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

// ── TRON (via TronGrid public CORS API) ──────────────────────────────────────
interface TronAccountData {
  balance?: number;
  create_time?: number;
  latest_opration_time?: number;
  trc20?: Array<Record<string, string>>;
  owner_permission?: {
    threshold?: number;
    keys?: Array<{ address?: string; weight?: number }>;
  };
}

const KNOWN_TRC20: Record<string, { symbol: string; name: string; decimals: number; usdPeg?: boolean }> = {
  TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t: { symbol: 'USDT', name: 'Tether USD (TRC-20)', decimals: 6, usdPeg: true },
  TEkxiTehnzSmSe2XqrBj4w32RUN966rdz8: { symbol: 'USDC', name: 'USD Coin (TRC-20)', decimals: 6, usdPeg: true },
};

export async function fetchTrxFacts(address: string): Promise<OnChainFacts> {
  const explorerUrl = `https://tronscan.org/#/address/${address}`;
  const nowIso = new Date().toISOString();

  try {
    const res = await fetch(`https://api.trongrid.io/v1/accounts/${encodeURIComponent(address)}`);
    if (!res.ok) throw new Error(`TronGrid returned HTTP ${res.status}`);

    const json = (await res.json()) as { data?: TronAccountData[] };
    const acct = json.data?.[0];

    if (!acct) {
      return {
        chain: 'TRX',
        status: 'ok',
        explorerUrl,
        explorerName: 'Tronscan (Tron)',
        txCount: 0,
        balanceNative: 0,
        nativeSymbol: 'TRX',
        isBrandNew: true,
        isContract: false,
        publicTags: [],
        burnerSignals: ['Brand-new unactivated Tron wallet: never seen on-chain (0 TRX).'],
        burnerScore: 55,
        knownCounterparties: [],
        fetchedAtIso: nowIso,
      };
    }

    const balanceNative = (acct.balance ?? 0) / 1e6;
    const firstSeenUnix = acct.create_time ? Math.floor(acct.create_time / 1000) : undefined;
    const lastSeenUnix = acct.latest_opration_time ? Math.floor(acct.latest_opration_time / 1000) : firstSeenUnix;

    const tokenHoldings: TokenHolding[] = [];
    for (const entry of acct.trc20 ?? []) {
      for (const [contract, rawVal] of Object.entries(entry)) {
        const meta = KNOWN_TRC20[contract];
        const decimals = meta?.decimals ?? 6;
        const num = Number(BigInt(rawVal || '0')) / Math.pow(10, decimals);
        if (num > 0) {
          tokenHoldings.push({
            symbol: meta?.symbol ?? 'TRC-20',
            name: meta?.name ?? `${contract.slice(0, 8)}…`,
            balanceFormatted: num.toLocaleString('en-US', { maximumFractionDigits: 4 }),
            usdValue: meta?.usdPeg ? num : undefined,
            contractAddress: contract,
          });
        }
      }
    }

    const burnerSignals: string[] = [];
    let burnerScore = 0;

    // Detect Tron multisig permission hijack (common USDT wallet scam)
    const ownerThresh = acct.owner_permission?.threshold ?? 1;
    const ownerKeys = acct.owner_permission?.keys ?? [];
    if (ownerThresh > 1 || ownerKeys.length > 1) {
      burnerSignals.push(
        `Multi-signature permissions active (${ownerKeys.length} owner keys, threshold ${ownerThresh}) — if this is a personal wallet, verify it wasn't multisig-hijacked.`,
      );
      burnerScore += 30;
    }

    if (firstSeenUnix) {
      const ageDays = Math.floor((Date.now() / 1000 - firstSeenUnix) / 86400);
      if (ageDays <= 14) {
        burnerSignals.push(`Very young Tron account: activated only ${Math.max(1, ageDays)} day(s) ago.`);
        burnerScore += 30;
      }
    }

    if (balanceNative < 1 && tokenHoldings.length === 0) {
      burnerSignals.push('Empty Tron wallet: near-zero TRX and 0 TRC-20 tokens.');
      burnerScore += 30;
    }

    return {
      chain: 'TRX',
      status: 'ok',
      explorerUrl,
      explorerName: 'Tronscan (Tron)',
      txCount: acct.latest_opration_time ? 1 : 0,
      balanceNative,
      nativeSymbol: 'TRX',
      tokenHoldings,
      firstSeenUnix,
      lastSeenUnix,
      isBrandNew: false,
      isContract: false,
      publicTags: [],
      burnerSignals,
      burnerScore: Math.min(100, burnerScore),
      knownCounterparties: [],
      fetchedAtIso: nowIso,
    };
  } catch (err) {
    return {
      chain: 'TRX',
      status: 'error',
      errorMessage: err instanceof Error ? err.message : 'Failed to query TronGrid',
      explorerUrl,
      explorerName: 'Tronscan (Tron)',
      txCount: 0,
      balanceNative: 0,
      nativeSymbol: 'TRX',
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

// ── XRP LEDGER (via xrplcluster CORS JSON-RPC) ───────────────────────────────
const RIPPLE_EPOCH_OFFSET = 946684800;

interface XrpAccountInfoResp {
  result?: {
    error?: string;
    account_data?: {
      Balance?: string;
      Sequence?: number;
    };
    account_flags?: {
      requireDestinationTag?: boolean;
    };
  };
}

interface XrpAccountTxResp {
  result?: {
    transactions?: Array<{
      tx?: {
        hash?: string;
        date?: number;
        Account?: string;
        Destination?: string;
        Amount?: string | { value?: string; currency?: string };
        TransactionType?: string;
      };
    }>;
  };
}

export async function fetchXrpFacts(address: string): Promise<OnChainFacts> {
  const explorerUrl = `https://xrpscan.com/account/${address}`;
  const nowIso = new Date().toISOString();
  const rpc = 'https://xrplcluster.com';

  try {
    const [infoRes, txRes, usdPrice] = await Promise.all([
      fetch(rpc, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: 'account_info',
          params: [{ account: address, ledger_index: 'validated' }],
        }),
      }),
      fetch(rpc, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: 'account_tx',
          params: [{ account: address, limit: 15 }],
        }),
      }).catch(() => null),
      fetchSpotUsd('XRP'),
    ]);

    if (!infoRes.ok) throw new Error(`XRPL returned HTTP ${infoRes.status}`);
    const infoJson = (await infoRes.json()) as XrpAccountInfoResp;

    if (infoJson.result?.error === 'actNotFound') {
      return {
        chain: 'XRP',
        status: 'ok',
        explorerUrl,
        explorerName: 'XRPScan (XRPL)',
        txCount: 0,
        balanceNative: 0,
        nativeSymbol: 'XRP',
        usdPrice,
        balanceUsd: 0,
        isBrandNew: true,
        isContract: false,
        publicTags: [],
        burnerSignals: ['Unactivated XRP wallet: 0 XRP and 0 prior transactions.'],
        burnerScore: 55,
        knownCounterparties: [],
        fetchedAtIso: nowIso,
      };
    }

    const acct = infoJson.result?.account_data;
    const balanceNative = acct?.Balance ? Number(acct.Balance) / 1e6 : 0;
    const txJson: XrpAccountTxResp = txRes && txRes.ok ? ((await txRes.json()) as XrpAccountTxResp) : {};
    const txList = txJson.result?.transactions ?? [];
    const txCount = Math.max(acct?.Sequence ?? 0, txList.length);

    const times = txList
      .map((t) => (t.tx?.date ? t.tx.date + RIPPLE_EPOCH_OFFSET : 0))
      .filter((t) => t > 0)
      .sort((a, b) => a - b);

    const firstSeenUnix = times[0];
    const lastSeenUnix = times[times.length - 1];

    const burnerSignals: string[] = [];
    let burnerScore = 0;
    if (infoJson.result?.account_flags?.requireDestinationTag) {
      burnerSignals.push('Destination Tag required: this is likely an exchange deposit wallet — never send without your tag.');
    }
    if (txCount <= 3 && balanceNative <= 15) {
      burnerSignals.push(`Low history (${txCount} txs) and near-reserve XRP balance.`);
      burnerScore += 35;
    }

    const norm = address.toLowerCase();
    const recentTxs: RecentTx[] = txList
      .filter((t) => t.tx?.hash)
      .slice(0, 10)
      .map((t) => {
        const tx = t.tx!;
        const isOut = tx.Account?.toLowerCase() === norm;
        const amt = typeof tx.Amount === 'string' ? Number(tx.Amount) / 1e6 : 0;
        return {
          hash: tx.hash!,
          explorerUrl: `https://xrpscan.com/tx/${tx.hash}`,
          timestampUnix: tx.date ? tx.date + RIPPLE_EPOCH_OFFSET : undefined,
          confirmed: true,
          direction: isOut ? 'out' : 'in',
          amountNative: amt,
          symbol: 'XRP',
          counterparty: isOut ? tx.Destination : tx.Account,
          method: tx.TransactionType,
          status: 'ok',
        };
      });

    return {
      chain: 'XRP',
      status: 'ok',
      explorerUrl,
      explorerName: 'XRPScan (XRPL)',
      txCount,
      balanceNative,
      nativeSymbol: 'XRP',
      usdPrice,
      balanceUsd: usdPrice ? balanceNative * usdPrice : undefined,
      firstSeenUnix,
      lastSeenUnix,
      recentTxs,
      isBrandNew: false,
      isContract: false,
      publicTags: infoJson.result?.account_flags?.requireDestinationTag ? ['Requires Destination Tag'] : [],
      burnerSignals,
      burnerScore: Math.min(100, burnerScore),
      knownCounterparties: [],
      fetchedAtIso: nowIso,
    };
  } catch (err) {
    return {
      chain: 'XRP',
      status: 'error',
      errorMessage: err instanceof Error ? err.message : 'Failed to query XRPL',
      explorerUrl,
      explorerName: 'XRPScan (XRPL)',
      txCount: 0,
      balanceNative: 0,
      nativeSymbol: 'XRP',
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

// ── DOGECOIN (via BlockCypher public CORS API) ───────────────────────────────
interface DogeAddrResp {
  total_received?: number;
  total_sent?: number;
  final_balance?: number;
  final_n_tx?: number;
  unconfirmed_n_tx?: number;
  unconfirmed_balance?: number;
  txrefs?: Array<{
    tx_hash: string;
    tx_input_n: number;
    tx_output_n: number;
    value: number;
    confirmed?: string;
  }>;
}

export async function fetchDogeFacts(address: string): Promise<OnChainFacts> {
  const explorerUrl = `https://dogechain.info/address/${address}`;
  const nowIso = new Date().toISOString();

  try {
    const [res, usdPrice] = await Promise.all([
      fetch(`https://api.blockcypher.com/v1/doge/main/addrs/${encodeURIComponent(address)}?limit=15`),
      fetchSpotUsd('DOGE'),
    ]);

    if (!res.ok) throw new Error(`BlockCypher returned HTTP ${res.status}`);
    const data = (await res.json()) as DogeAddrResp;

    const balanceNative = (data.final_balance ?? 0) / 1e8;
    const totalReceivedNative = (data.total_received ?? 0) / 1e8;
    const totalSentNative = (data.total_sent ?? 0) / 1e8;
    const txCount = data.final_n_tx ?? 0;
    const isBrandNew = txCount === 0;

    const refs = data.txrefs ?? [];
    const times = refs
      .map((r) => (r.confirmed ? Math.floor(Date.parse(r.confirmed) / 1000) : 0))
      .filter((t) => t > 0)
      .sort((a, b) => a - b);

    const firstSeenUnix = times[0];
    const lastSeenUnix = times[times.length - 1];

    const burnerSignals: string[] = [];
    let burnerScore = 0;
    if (isBrandNew) {
      burnerSignals.push('Brand-new empty Dogecoin wallet: 0 prior transactions.');
      burnerScore += 55;
    } else {
      const sweepRatio = totalReceivedNative > 0 ? totalSentNative / totalReceivedNative : 0;
      if (sweepRatio >= 0.99 && balanceNative < 1) {
        burnerSignals.push('100% drained: all received DOGE was forwarded out.');
        burnerScore += 35;
      }
      if (txCount <= 3) {
        burnerSignals.push(`Very low history: only ${txCount} total transaction(s).`);
        burnerScore += 15;
      }
    }

    const recentTxs: RecentTx[] = refs.slice(0, 10).map((r) => ({
      hash: r.tx_hash,
      explorerUrl: `https://dogechain.info/tx/${r.tx_hash}`,
      timestampUnix: r.confirmed ? Math.floor(Date.parse(r.confirmed) / 1000) : undefined,
      confirmed: Boolean(r.confirmed),
      direction: r.tx_output_n >= 0 ? 'in' : 'out',
      amountNative: r.value / 1e8,
      symbol: 'DOGE',
      status: 'ok',
    }));

    return {
      chain: 'DOGE',
      status: 'ok',
      explorerUrl,
      explorerName: 'Dogechain (Dogecoin)',
      txCount,
      mempoolTxCount: data.unconfirmed_n_tx,
      mempoolBalanceNative: data.unconfirmed_balance ? data.unconfirmed_balance / 1e8 : undefined,
      balanceNative,
      nativeSymbol: 'DOGE',
      usdPrice,
      balanceUsd: usdPrice ? balanceNative * usdPrice : undefined,
      totalReceivedNative,
      totalSentNative,
      totalReceivedUsd: usdPrice ? totalReceivedNative * usdPrice : undefined,
      totalSentUsd: usdPrice ? totalSentNative * usdPrice : undefined,
      firstSeenUnix,
      lastSeenUnix,
      recentTxs,
      isBrandNew,
      isContract: false,
      publicTags: [],
      burnerSignals,
      burnerScore: Math.min(100, burnerScore),
      knownCounterparties: [],
      fetchedAtIso: nowIso,
    };
  } catch (err) {
    return {
      chain: 'DOGE',
      status: 'error',
      errorMessage: err instanceof Error ? err.message : 'Failed to query Dogecoin explorer',
      explorerUrl,
      explorerName: 'Dogechain (Dogecoin)',
      txCount: 0,
      balanceNative: 0,
      nativeSymbol: 'DOGE',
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
