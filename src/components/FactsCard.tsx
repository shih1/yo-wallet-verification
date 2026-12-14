import { ExternalLink, Flame, Info, ShieldCheck, ShieldOff } from 'lucide-react';
import type { CheckResult } from '../engine/types';

interface Props {
  result: CheckResult;
}

export function FactsCard({ result }: Props) {
  const dotColor = (severity: 'safe' | 'info' | 'warn' | 'danger') => {
    switch (severity) {
      case 'safe':
        return 'bg-emerald-400';
      case 'warn':
        return 'bg-amber-400';
      case 'danger':
        return 'bg-red-400';
      default:
        return 'bg-sky-400';
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold tracking-wider text-slate-300 uppercase">
            What we know about this address
          </h3>
          <p className="text-xs text-slate-400">
            Deterministic facts pulled live from {result.onChain.explorerName} & public registries
          </p>
        </div>
        <div className="flex items-center gap-2">
          {result.onChain.burnerScore >= 50 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300">
              <Flame className="h-3.5 w-3.5" />
              Burner score {result.onChain.burnerScore}/100
            </span>
          )}
          <a
            href={result.onChain.explorerUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-700"
          >
            View raw ledger
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      <dl className="divide-y divide-slate-800/80">
        {result.bullets.map((b, i) => (
          <div key={i} className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
            <dt className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-400 uppercase">
              <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor(b.severity)}`} />
              {b.label}
            </dt>
            <dd className="text-sm text-slate-100 sm:col-span-2">{b.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-800 pt-3 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          {result.entityMatch || result.liveEntityTag ? (
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          ) : (
            <ShieldOff className="h-4 w-4 text-amber-400" />
          )}
          Checked directly from your browser — zero server logging
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Info className="h-4 w-4 text-slate-500" />
          Note: Wallets are generated offline, so no creation date or owner name exists on-chain.
        </span>
      </div>
    </section>
  );
}
