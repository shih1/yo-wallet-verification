import { useState } from 'react';
import {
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

  const uniqueCounterparties = Array.from(
    new Map(onChain.knownCounterparties.map((c) => [c.entity.entity, c])).values(),
  );

  return (
    <div className="space-y-5">
      {/* Threat Alert if flagged */}
      {threatMatch && (
        <section className="rounded-2xl border-2 border-[#9B2C38] bg-[#45141B]/80 p-4 text-red-50 shadow-lg">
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

      {/* Compact Address Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1D314A] bg-[#0F1B2B]/85 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="rounded-md bg-[#3A9BDC]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#6BC1FA]">
            {detected.chain}
          </span>
          <code className="truncate font-mono text-xs font-semibold text-white sm:text-sm">
            {detected.raw}
          </code>
          <button
            type="button"
            onClick={copyAddress}
            title="Copy address"
            className="shrink-0 rounded-md border border-[#223955] bg-[#132236] p-1 text-[#9BB4CE] transition hover:border-[#52B2F2] hover:text-white"
          >
            {copiedAddr ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>

        <a
          href={onChain.explorerUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#6BC1FA] transition hover:text-white"
        >
          {onChain.explorerName}
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* THE 4 LITTLE BOXES: 1. Identity, 2. Age & Lifespan, 3. Money & Behavior, 4. Connections */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Identity */}
        <div className="rounded-2xl border border-[#1D314A] bg-[#0F1B2B]/90 p-4">
          <div className="flex items-center justify-between text-[11px] font-bold tracking-wider text-[#85A2C0] uppercase">
            <span>1. Identity</span>
            {threatMatch ? (
              <OctagonAlert className="h-4 w-4 text-red-400" />
            ) : entityMatch || liveEntityTag ? (
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            ) : (
              <ShieldQuestion className="h-4 w-4 text-amber-400" />
            )}
          </div>
          <div
            className={`mt-2 truncate text-base font-bold ${
              threatMatch ? 'text-red-300' : entityMatch || liveEntityTag ? 'text-emerald-300' : 'text-amber-300'
            }`}
          >
            {threatMatch
              ? 'Flagged / Bad'
              : entityMatch
                ? entityMatch.entity
                : liveEntityTag ?? 'Unknown Owner'}
          </div>
          <div className="mt-1 truncate text-xs text-[#C7DDF4]">
            {threatMatch
              ? threatMatch.source
              : entityMatch
                ? entityMatch.label
                : onChain.isContract
                  ? `Smart Contract (${onChain.contractVerified ? 'Verified' : 'Unverified'})`
                  : 'Standard personal wallet'}
          </div>
          {(onChain.ensName || onChain.publicTags.length > 0) && (
            <div className="mt-1 truncate text-[11px] text-[#6BC1FA]">
              {onChain.ensName ?? `#${onChain.publicTags[0]}`}
            </div>
          )}
        </div>

        {/* 2. Age & Lifespan */}
        <div className="rounded-2xl border border-[#1D314A] bg-[#0F1B2B]/90 p-4">
          <div className="flex items-center justify-between text-[11px] font-bold tracking-wider text-[#85A2C0] uppercase">
            <span>2. Age &amp; Lifespan</span>
            <Clock className="h-4 w-4 text-[#52B2F2]" />
          </div>
          {onChain.status !== 'ok' ? (
            <div className="mt-2 text-sm text-[#85A2C0]">Unavailable</div>
          ) : onChain.isBrandNew ? (
            <>
              <div className="mt-2 text-base font-bold text-amber-300">Brand-New</div>
              <div className="mt-1 text-xs text-[#C7DDF4]">Never used (0 txs)</div>
            </>
          ) : onChain.txCount > (onChain.chain === 'ETH' ? 50 : 25) ? (
            <>
              <div className="mt-2 text-base font-bold text-emerald-300">Old / Established</div>
              <div className="mt-1 text-xs text-[#C7DDF4]">Last active {fmtTimeAgo(onChain.lastSeenUnix)}</div>
              <div className="mt-0.5 text-[11px] text-[#7F9BB8]">{onChain.txCount.toLocaleString()}+ txs</div>
            </>
          ) : (
            <>
              <div className="mt-2 text-base font-bold text-white">{fmtDate(onChain.firstSeenUnix)}</div>
              <div className="mt-1 text-xs text-[#C7DDF4]">~{fmtAge(onChain.firstSeenUnix)}</div>
              <div className="mt-0.5 text-[11px] text-[#7F9BB8]">
                {fmtLifespan(onChain.firstSeenUnix, onChain.lastSeenUnix) ?? `Last ${fmtTimeAgo(onChain.lastSeenUnix)}`}
              </div>
            </>
          )}
        </div>

        {/* 3. Money & Behavior */}
        <div className="rounded-2xl border border-[#1D314A] bg-[#0F1B2B]/90 p-4">
          <div className="flex items-center justify-between text-[11px] font-bold tracking-wider text-[#85A2C0] uppercase">
            <span>3. Behavior</span>
            <Flame className={`h-4 w-4 ${onChain.burnerScore >= 50 ? 'text-amber-400' : 'text-[#52B2F2]'}`} />
          </div>
          {onChain.status !== 'ok' ? (
            <div className="mt-2 text-sm text-[#85A2C0]">Unavailable</div>
          ) : (
            <>
              <div className="mt-2 text-base font-bold text-white">
                {onChain.isBrandNew
                  ? 'Empty (0 txs)'
                  : sweepPct !== null && sweepPct >= 99 && onChain.balanceNative < 0.0001
                    ? '100% Drained'
                    : onChain.burnerScore >= 50
                      ? 'Throwaway / Pass-Through'
                      : 'Normal Activity'}
              </div>
              <div className="mt-1 text-xs text-[#C7DDF4]">
                Burner score {onChain.burnerScore}/100
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1A2D45]">
                <div className={`h-full rounded-full ${burnerBarColor}`} style={{ width: `${onChain.burnerScore}%` }} />
              </div>
            </>
          )}
        </div>

        {/* 4. Connections */}
        <div className="rounded-2xl border border-[#1D314A] bg-[#0F1B2B]/90 p-4">
          <div className="flex items-center justify-between text-[11px] font-bold tracking-wider text-[#85A2C0] uppercase">
            <span>4. Connections</span>
            <Layers className="h-4 w-4 text-[#52B2F2]" />
          </div>
          {onChain.status !== 'ok' ? (
            <div className="mt-2 text-sm text-[#85A2C0]">Unavailable</div>
          ) : uniqueCounterparties.length > 0 ? (
            <>
              <div className="mt-2 truncate text-base font-bold text-white">
                {uniqueCounterparties.map((c) => c.entity.entity).join(', ')}
              </div>
              <div className="mt-1 text-xs text-[#C7DDF4]">
                {uniqueCounterparties.length} known service{uniqueCounterparties.length === 1 ? '' : 's'} (1-hop)
              </div>
            </>
          ) : (
            <>
              <div className="mt-2 text-base font-bold text-[#9BB4CE]">None Detected</div>
              <div className="mt-1 text-xs text-[#7F9BB8]">No known exchanges in recent txs</div>
            </>
          )}
        </div>
      </section>

      {onChain.status === 'error' && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-xs text-amber-200">
          Live explorer lookup failed ({onChain.errorMessage ?? 'network error'}). Showing format &amp; registry data only.
        </div>
      )}

      {/* WALLET INFO: Amounts, Flow, Tokens & Details */}
      {onChain.status === 'ok' && (
        <section className="rounded-2xl border border-[#1D314A] bg-[#0F1B2B]/85 p-5">
          <div className="mb-4 flex items-center gap-2 text-xs font-bold tracking-wider text-[#85A2C0] uppercase">
            <Wallet className="h-4 w-4 text-[#52B2F2]" />
            Wallet Info &amp; Amounts
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <div className="text-[11px] text-[#7F9BB8]">Current Balance</div>
              <div className="mt-1 font-mono text-base font-bold text-white">
                {fmtNative(onChain.balanceNative, onChain.nativeSymbol)}
              </div>
              <div className="text-xs text-[#6BC1FA]">
                {fmtUsd(onChain.balanceUsd) ?? (onChain.usdPrice ? '$0.00' : 'USD n/a')}
              </div>
            </div>

            <div>
              <div className="text-[11px] text-[#7F9BB8]">Transactions</div>
              <div className="mt-1 font-mono text-base font-bold text-white">
                {onChain.txCount.toLocaleString()}
              </div>
              <div className="text-xs text-[#85A2C0]">
                {onChain.chain === 'ETH'
                  ? `${(onChain.tokenTransferCount ?? 0).toLocaleString()} token transfers`
                  : onChain.utxoCount !== undefined
                    ? `${onChain.utxoCount} unspent UTXO${onChain.utxoCount === 1 ? '' : 's'}`
                    : onChain.chain === 'SOL'
                      ? 'recent signatures'
                      : 'on-chain activity'}
              </div>
            </div>

            {onChain.totalReceivedNative !== undefined ? (
              <>
                <div>
                  <div className="text-[11px] text-[#7F9BB8]">Total Received</div>
                  <div className="mt-1 font-mono text-sm font-bold text-emerald-300">
                    {fmtNative(onChain.totalReceivedNative, onChain.nativeSymbol)}
                  </div>
                  <div className="text-xs text-[#85A2C0]">{fmtUsd(onChain.totalReceivedUsd) ?? ''}</div>
                </div>

                <div>
                  <div className="text-[11px] text-[#7F9BB8]">Total Sent</div>
                  <div className="mt-1 font-mono text-sm font-bold text-rose-300">
                    {fmtNative(onChain.totalSentNative ?? 0, onChain.nativeSymbol)}
                  </div>
                  <div className="text-xs text-[#85A2C0]">
                    {sweepPct !== null ? `${sweepPct}% forwarded out` : '—'}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <div className="text-[11px] text-[#7F9BB8]">Token Holdings</div>
                  <div className="mt-1 font-mono text-base font-bold text-white">
                    {onChain.tokenHoldings?.length ?? 0}
                  </div>
                  <div className="text-xs text-[#85A2C0]">
                    {onChain.chain === 'TRX' ? 'TRC-20 tokens' : onChain.chain === 'ETH' ? 'ERC-20 tokens' : 'Tracked tokens'}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] text-[#7F9BB8]">
                    {onChain.chain === 'ETH' ? 'Gas Used' : 'Last Active'}
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-white">
                    {onChain.chain === 'ETH'
                      ? onChain.gasUsedTotal
                        ? Number(onChain.gasUsedTotal).toLocaleString()
                        : '—'
                      : fmtTimeAgo(onChain.lastSeenUnix)}
                  </div>
                  <div className="text-xs text-[#85A2C0]">
                    {onChain.isContract ? 'Smart Contract' : detected.formatLabel}
                  </div>
                </div>
              </>
            )}
          </div>

          {onChain.mempoolTxCount ? (
            <div className="mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              Pending in mempool: {onChain.mempoolTxCount} tx ({onChain.mempoolBalanceNative && onChain.mempoolBalanceNative >= 0 ? '+' : ''}
              {fmtNative(onChain.mempoolBalanceNative ?? 0, onChain.nativeSymbol)})
            </div>
          ) : null}

          {onChain.burnerSignals.length > 0 && (
            <div className="mt-4 border-t border-[#1A2D45] pt-3">
              <div className="mb-1.5 text-[11px] font-bold tracking-wider text-amber-300 uppercase">Signals</div>
              <ul className="space-y-1 text-xs text-[#DDEAF7]">
                {onChain.burnerSignals.map((sig, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span>{sig}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {entityMatch && (
            <p className="mt-3 border-t border-[#1A2D45] pt-3 text-xs text-[#9BB4CE]">
              {entityMatch.explanation} <span className="text-[#6884A3]">(Source: {entityMatch.source})</span>
            </p>
          )}
        </section>
      )}

      {/* ERC-20 Token Holdings (ETH) */}
      {onChain.tokenHoldings && onChain.tokenHoldings.length > 0 && (
        <section className="rounded-2xl border border-[#1D314A] bg-[#0F1B2B]/85 p-5">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold tracking-wider text-[#85A2C0] uppercase">
            <Coins className="h-4 w-4 text-[#52B2F2]" />
            ERC-20 Token Holdings ({onChain.tokenHoldings.length})
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {onChain.tokenHoldings.map((tok) => (
              <div
                key={tok.contractAddress || tok.symbol}
                className="flex items-center justify-between rounded-xl border border-[#1A2D45] bg-[#0B131E]/80 px-3 py-2.5"
              >
                <div className="min-w-0 pr-2">
                  <div className="truncate text-xs font-bold text-white">{tok.symbol}</div>
                  <div className="truncate text-[11px] text-[#7F9BB8]">{tok.name}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-xs font-semibold text-white">{tok.balanceFormatted}</div>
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
        <section className="rounded-2xl border border-[#1D314A] bg-[#0F1B2B]/85 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-bold tracking-wider text-[#85A2C0] uppercase">
              Recent Transactions ({onChain.recentTxs.length})
            </h3>
            <span className="text-[11px] text-[#6884A3]">Live from {onChain.explorerName}</span>
          </div>
          <div className="divide-y divide-[#1A2D45]">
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
                          : 'bg-[#1A2D45] text-[#9BB4CE]'
                    }`}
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
                        className="font-mono text-[#6BC1FA] hover:underline"
                      >
                        {shortHash(tx.hash, 10, 6)}
                      </a>
                      {tx.method && (
                        <span className="rounded bg-[#1A2D45] px-1.5 py-0.5 font-mono text-[10px] text-[#C7DDF4]">
                          {tx.method}
                        </span>
                      )}
                      {!tx.confirmed && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                          Pending
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[11px] text-[#7F9BB8]">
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
                          : 'text-[#C7DDF4]'
                    }`}
                  >
                    {tx.direction === 'in' ? '+' : tx.direction === 'out' ? '-' : ''}
                    {fmtNative(tx.amountNative, tx.symbol)}
                  </div>
                  <div className="text-[11px] text-[#6884A3]">{fmtTimeAgo(tx.timestampUnix)}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Footer Telemetry & Scam CTA */}
      <section className="rounded-2xl border border-[#1D314A] bg-[#0F1B2B]/70 p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 text-[#7F9BB8]">
            <div>
              {detected.formatLabel} · {threatMatch ? `Flagged (${threatMatch.source})` : 'No public blacklist hit'}
            </div>
            {detected.checksumWarning && (
              <div className="text-amber-300">
                <Info className="mr-1 inline h-3.5 w-3.5" />
                {detected.checksumWarning}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onSwitchToScam}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#3A9BDC]/40 bg-[#3A9BDC]/15 px-3 py-1.5 text-xs font-semibold text-[#8FD0FA] transition hover:bg-[#3A9BDC]/25 hover:text-white"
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
