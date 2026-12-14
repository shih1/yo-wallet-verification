import { useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Coins,
  Copy,
  ExternalLink,
  Flame,
  Info,
  Layers,
  OctagonAlert,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Tag,
  Wallet,
} from 'lucide-react';
import type { CheckResult } from '../engine/types';

interface Props {
  result: CheckResult;
  onSwitchToScam: () => void;
}

function fmtUsd(val?: number): string | null {
  if (val === undefined || !Number.isFinite(val)) return null;
  if (val >= 1_000_000_000) return `$${(val / 1_000_000_000).toFixed(2)}B`;
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  return val.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
}

function fmtNative(val: number, symbol: string): string {
  if (val === 0) return `0 ${symbol}`;
  if (val >= 1000) return `${val.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${symbol}`;
  if (val >= 1) return `${val.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${symbol}`;
  return `${val.toFixed(6)} ${symbol}`;
}

function fmtDate(unix?: number): string {
  if (!unix) return '—';
  return new Date(unix * 1000).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function fmtTimeAgo(unix?: number): string {
  if (!unix) return 'Pending';
  const sec = Math.max(0, Math.floor(Date.now() / 1000) - unix);
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 365) return `${days}d ago`;
  return `${(days / 365).toFixed(1)}y ago`;
}

function fmtAge(unix?: number): string {
  if (!unix) return '0 days';
  const sec = Math.max(0, Math.floor(Date.now() / 1000) - unix);
  const hr = Math.floor(sec / 3600);
  if (hr < 24) return `${Math.max(1, hr)}h old`;
  const days = Math.floor(hr / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} old`;
  if (days < 365) return `${Math.floor(days / 30)} mo old`;
  return `${(days / 365).toFixed(1)} yrs old`;
}

function fmtLifespan(firstUnix?: number, lastUnix?: number): string | null {
  if (!firstUnix || !lastUnix || lastUnix < firstUnix) return null;
  const sec = lastUnix - firstUnix;
  if (sec < 60) return '< 1 min active span';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min active span`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h active span`;
  const days = Math.floor(hr / 24);
  if (days < 365) return `${days}d active span`;
  return `${(days / 365).toFixed(1)}y active span`;
}

function shortHash(hash?: string, head = 8, tail = 6): string {
  if (!hash) return '—';
  if (hash.length <= head + tail + 3) return hash;
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}

export function WalletProfile({ result, onSwitchToScam }: Props) {
  const [copiedAddr, setCopiedAddr] = useState(false);
  const { detected, onChain, entityMatch, liveEntityTag, threatMatch } = result;

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(detected.raw);
      setCopiedAddr(true);
      setTimeout(() => setCopiedAddr(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const sweepPct =
    onChain.totalReceivedNative && onChain.totalReceivedNative > 0 && onChain.totalSentNative !== undefined
      ? Math.min(100, Math.round((onChain.totalSentNative / onChain.totalReceivedNative) * 100))
      : null;

  const burnerBarColor =
    onChain.burnerScore >= 65
      ? 'bg-red-500'
      : onChain.burnerScore >= 35
        ? 'bg-amber-400'
        : 'bg-emerald-400';

  return (
    <div className="space-y-5">
      {/* Threat Alert if flagged */}
      {threatMatch && (
        <section className="rounded-2xl border-2 border-red-500/70 bg-red-950/70 p-4 text-red-50 shadow-lg">
          <div className="flex items-start gap-3">
            <OctagonAlert className="mt-0.5 h-6 w-6 shrink-0 text-red-400" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold tracking-wider text-red-300 uppercase">
                Flagged on {threatMatch.source}
              </div>
              <div className="mt-0.5 text-base font-bold">{threatMatch.name}</div>
              <p className="mt-1 text-xs text-red-100/90">{threatMatch.details}</p>
            </div>
          </div>
        </section>
      )}

      {/* Identity & Header Card */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-sky-500/40 bg-sky-500/15 px-2.5 py-0.5 text-xs font-bold text-sky-300">
                {detected.chain}
              </span>
              <span className="inline-flex items-center rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                {detected.formatLabel}
              </span>
              {onChain.isContract ? (
                <span className="inline-flex items-center rounded-full border border-purple-500/40 bg-purple-500/15 px-2.5 py-0.5 text-xs font-medium text-purple-200">
                  Smart Contract{onChain.contractVerified ? ' · Verified' : ' · Unverified'}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full border border-slate-700 bg-slate-800/70 px-2.5 py-0.5 text-xs text-slate-400">
                  Standard Wallet (EOA)
                </span>
              )}
              {entityMatch ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {entityMatch.entity} · {entityMatch.label}
                </span>
              ) : liveEntityTag ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-200">
                  <Tag className="h-3.5 w-3.5" />
                  {liveEntityTag}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-200">
                  <ShieldQuestion className="h-3.5 w-3.5" />
                  Unattributed Wallet
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <code className="break-all font-mono text-sm font-semibold text-white sm:text-base">
                {detected.raw}
              </code>
              <button
                type="button"
                onClick={copyAddress}
                title="Copy address"
                className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 transition hover:border-slate-500 hover:text-white"
              >
                {copiedAddr ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>

            {(onChain.ensName || onChain.contractName || onChain.publicTags.length > 0) && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                {onChain.ensName && (
                  <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 font-mono text-indigo-200 ring-1 ring-indigo-500/30">
                    ENS: {onChain.ensName}
                  </span>
                )}
                {onChain.contractName && (
                  <span className="rounded-md bg-purple-500/15 px-2 py-0.5 text-purple-200 ring-1 ring-purple-500/30">
                    Contract: {onChain.contractName}
                  </span>
                )}
                {onChain.publicTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-slate-800 px-2 py-0.5 text-slate-200 ring-1 ring-slate-700"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {entityMatch && (
              <p className="text-xs leading-relaxed text-slate-300">
                {entityMatch.explanation} <span className="text-slate-500">(Source: {entityMatch.source})</span>
              </p>
            )}
          </div>

          <a
            href={onChain.explorerUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-700"
          >
            {onChain.explorerName}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {onChain.status === 'error' && (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-200">
            Live explorer lookup failed ({onChain.errorMessage ?? 'network error'}). Showing format &amp; registry data only.
          </div>
        )}
      </section>

      {/* Primary Metrics Grid */}
      {onChain.status === 'ok' && (
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Balance */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-400">
              <span>Current Balance</span>
              <Wallet className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 font-mono text-lg font-bold text-white">
              {fmtNative(onChain.balanceNative, onChain.nativeSymbol)}
            </div>
            <div className="mt-0.5 text-xs text-slate-400">
              {fmtUsd(onChain.balanceUsd) ?? (onChain.usdPrice ? `$0.00` : 'Spot USD unavailable')}
            </div>
            {onChain.mempoolTxCount ? (
              <div className="mt-1.5 text-[11px] text-amber-300">
                Pending mempool: {onChain.mempoolTxCount} tx ({onChain.mempoolBalanceNative && onChain.mempoolBalanceNative >= 0 ? '+' : ''}
                {fmtNative(onChain.mempoolBalanceNative ?? 0, onChain.nativeSymbol)})
              </div>
            ) : null}
          </div>

          {/* Activity / Tx Count */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-400">
              <span>Transactions</span>
              <Activity className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-2 font-mono text-lg font-bold text-white">
              {onChain.txCount.toLocaleString()}
            </div>
            <div className="mt-0.5 text-xs text-slate-400">
              {onChain.chain === 'ETH'
                ? `${(onChain.tokenTransferCount ?? 0).toLocaleString()} token transfers`
                : `${onChain.utxoCount ?? 0} unspent UTXO${onChain.utxoCount === 1 ? '' : 's'}`}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {onChain.isBrandNew ? 'Brand-new (never used)' : `Last active ${fmtTimeAgo(onChain.lastSeenUnix)}`}
            </div>
          </div>

          {/* Wallet Age & Likely Made */}
          <div className="rounded-2xl border border-[#1D314A] bg-[#0F1B2B]/85 p-4">
            <div className="flex items-center justify-between text-xs font-medium text-[#85A2C0]">
              <span>Likely Made</span>
              <Clock className="h-4 w-4 text-[#52B2F2]" />
            </div>
            {onChain.isBrandNew ? (
              <>
                <div className="mt-2 text-lg font-bold text-amber-300">Brand-New</div>
                <div className="mt-0.5 text-xs text-[#85A2C0]">Never used on-chain (0 txs)</div>
              </>
            ) : onChain.txCount > (onChain.chain === 'ETH' ? 50 : 25) ? (
              <>
                <div className="mt-2 text-lg font-bold text-emerald-300">Old / Established</div>
                <div className="mt-0.5 text-xs text-[#C7DDF4]">
                  {onChain.txCount.toLocaleString()}+ txs · Last {fmtTimeAgo(onChain.lastSeenUnix)}
                </div>
                <div className="mt-1 text-[11px] text-[#7F9BB8]">
                  Recent window: {fmtDate(onChain.firstSeenUnix)} – {fmtDate(onChain.lastSeenUnix)}
                </div>
              </>
            ) : (
              <>
                <div className="mt-2 text-lg font-bold text-white">{fmtDate(onChain.firstSeenUnix)}</div>
                <div className="mt-0.5 text-xs text-[#C7DDF4]">~{fmtAge(onChain.firstSeenUnix)} (first used)</div>
                <div className="mt-1 text-[11px] text-[#7F9BB8]">
                  {fmtLifespan(onChain.firstSeenUnix, onChain.lastSeenUnix) ?? `Last active ${fmtTimeAgo(onChain.lastSeenUnix)}`}
                </div>
              </>
            )}
          </div>

          {/* Burner / Risk Meter */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-400">
              <span>Burner Score</span>
              <Flame className={`h-4 w-4 ${onChain.burnerScore >= 50 ? 'text-amber-400' : 'text-slate-500'}`} />
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-mono text-lg font-bold text-white">{onChain.burnerScore}</span>
              <span className="text-xs text-slate-500">/ 100</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div className={`h-full rounded-full ${burnerBarColor}`} style={{ width: `${onChain.burnerScore}%` }} />
            </div>
            <div className="mt-1.5 text-[11px] text-slate-400">
              {onChain.burnerScore >= 65
                ? 'High burner / pass-through pattern'
                : onChain.burnerScore >= 35
                  ? 'Low history or empty wallet'
                  : 'Normal / established history'}
            </div>
          </div>
        </section>
      )}

      {/* Behavioral Signals & Known Counterparties */}
      {(onChain.burnerSignals.length > 0 || onChain.knownCounterparties.length > 0) && (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {onChain.burnerSignals.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold tracking-wider text-amber-300 uppercase">
                <Flame className="h-4 w-4" />
                Behavioral Signals
              </div>
              <ul className="space-y-1.5 text-xs text-slate-200">
                {onChain.burnerSignals.map((sig, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span>{sig}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {onChain.knownCounterparties.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold tracking-wider text-sky-300 uppercase">
                <Layers className="h-4 w-4" />
                1-Hop Known Counterparties
              </div>
              <div className="flex flex-wrap gap-2">
                {onChain.knownCounterparties.map((cp) => (
                  <div
                    key={cp.address}
                    className="rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-white">{cp.entity.entity}</span>{' '}
                    <span className="text-slate-400">({cp.entity.label})</span>
                    <span className="ml-1.5 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-sky-300 uppercase">
                      {cp.direction}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ERC-20 Token Holdings (ETH) */}
      {onChain.tokenHoldings && onChain.tokenHoldings.length > 0 && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-300 uppercase">
              <Coins className="h-4 w-4 text-amber-400" />
              ERC-20 Token Holdings ({onChain.tokenHoldings.length})
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {onChain.tokenHoldings.map((tok) => (
              <div
                key={tok.contractAddress || tok.symbol}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2.5"
              >
                <div className="min-w-0 pr-2">
                  <div className="truncate text-xs font-bold text-slate-100">{tok.symbol}</div>
                  <div className="truncate text-[11px] text-slate-500">{tok.name}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-xs font-semibold text-slate-100">{tok.balanceFormatted}</div>
                  {tok.usdValue !== undefined && (
                    <div className="text-[11px] text-emerald-400">{fmtUsd(tok.usdValue)}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent Transactions */}
      {onChain.recentTxs && onChain.recentTxs.length > 0 && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-bold tracking-wider text-slate-300 uppercase">
              Recent Transactions ({onChain.recentTxs.length})
            </h3>
            <span className="text-[11px] text-slate-500">Latest from {onChain.explorerName}</span>
          </div>
          <div className="divide-y divide-slate-800/80">
            {onChain.recentTxs.slice(0, 10).map((tx) => (
              <div
                key={tx.hash}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                      tx.direction === 'in'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : tx.direction === 'out'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-slate-800 text-slate-300'
                    }`}
                    title={tx.direction.toUpperCase()}
                  >
                    {tx.direction === 'in' ? (
                      <ArrowDownLeft className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href={tx.explorerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-sky-300 hover:underline"
                      >
                        {shortHash(tx.hash, 10, 6)}
                      </a>
                      {tx.method && (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                          {tx.method}
                        </span>
                      )}
                      {!tx.confirmed && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                          Pending
                        </span>
                      )}
                      {tx.status === 'error' && (
                        <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] text-red-300">
                          Failed
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">
                      {tx.direction === 'in' ? 'From ' : tx.direction === 'out' ? 'To ' : 'Self '}
                      {tx.counterpartyLabel ? (
                        <span className="font-medium text-emerald-300">{tx.counterpartyLabel}</span>
                      ) : (
                        <span className="font-mono">{shortHash(tx.counterparty, 8, 6)}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div
                    className={`font-mono font-semibold ${
                      tx.direction === 'in'
                        ? 'text-emerald-300'
                        : tx.direction === 'out'
                          ? 'text-rose-300'
                          : 'text-slate-300'
                    }`}
                  >
                    {tx.direction === 'in' ? '+' : tx.direction === 'out' ? '-' : ''}
                    {fmtNative(tx.amountNative, tx.symbol)}
                  </div>
                  <div className="text-[11px] text-slate-500">{fmtTimeAgo(tx.timestampUnix)}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Technical Metadata & Telemetry */}
      <section className="rounded-2xl border border-[#1D314A] bg-[#0F1B2B]/80 p-4 text-xs">
        <div className="mb-2.5 text-[11px] font-bold tracking-wider text-[#85A2C0] uppercase">
          Address Telemetry &amp; Flow
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <span className="text-[#7F9BB8]">Format note: </span>
            <span className="text-[#DDEAF7]">{detected.formatNote}</span>
          </div>
          <div>
            <span className="text-[#7F9BB8]">Sanctions / Scam Lists: </span>
            <span className={threatMatch ? 'font-semibold text-red-300' : 'text-[#DDEAF7]'}>
              {threatMatch ? `Flagged (${threatMatch.source})` : 'No public blacklist hit'}
            </span>
          </div>
          {onChain.status === 'ok' && onChain.chain !== 'ETH' && (
            <>
              <div>
                <span className="text-[#7F9BB8]">Total Received: </span>
                <span className="font-mono text-emerald-300">
                  {fmtNative(onChain.totalReceivedNative ?? 0, onChain.nativeSymbol)}
                  {onChain.totalReceivedUsd ? ` (${fmtUsd(onChain.totalReceivedUsd)})` : ''}
                </span>
              </div>
              <div>
                <span className="text-[#7F9BB8]">Total Sent: </span>
                <span className="font-mono text-rose-300">
                  {fmtNative(onChain.totalSentNative ?? 0, onChain.nativeSymbol)}
                  {sweepPct !== null ? ` (${sweepPct}% forwarded out)` : ''}
                </span>
              </div>
            </>
          )}
          {onChain.status === 'ok' && onChain.chain === 'ETH' && onChain.gasUsedTotal && (
            <div>
              <span className="text-[#7F9BB8]">Total Gas Used: </span>
              <span className="font-mono text-[#DDEAF7]">{Number(onChain.gasUsedTotal).toLocaleString()}</span>
            </div>
          )}
          {detected.checksumWarning && (
            <div className="sm:col-span-2 text-amber-300">
              <Info className="mr-1 inline h-3.5 w-3.5" />
              {detected.checksumWarning}
            </div>
          )}
          {onChain.creatorAddress && (
            <div className="sm:col-span-2">
              <span className="text-[#7F9BB8]">Contract Creator: </span>
              <span className="font-mono text-[#DDEAF7]">{onChain.creatorAddress}</span>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
          <span className="text-slate-500">
            Fetched live in your browser at {new Date(onChain.fetchedAtIso).toLocaleTimeString()} · Zero logging
          </span>
          <button
            type="button"
            onClick={onSwitchToScam}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/20"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Someone asking you to send here? Check if it&apos;s a scam
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>
    </div>
  );
}
