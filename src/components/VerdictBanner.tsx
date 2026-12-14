import { AlertTriangle, CheckCircle2, OctagonAlert, ShieldAlert } from 'lucide-react';
import type { CheckResult } from '../engine/types';

interface Props {
  result: CheckResult;
}

export function VerdictBanner({ result }: Props) {
  const styles =
    result.verdict === 'DO_NOT_SEND'
      ? {
          wrap: 'border-red-500/60 bg-red-950/70 text-red-50',
          badge: 'bg-red-500/20 text-red-200 border-red-400/40',
          icon: <OctagonAlert className="h-8 w-8 shrink-0 text-red-400" />,
          label: 'DO NOT SEND',
        }
      : result.verdict === 'VERIFIED_ENTITY'
        ? {
            wrap: 'border-emerald-500/60 bg-emerald-950/60 text-emerald-50',
            badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
            icon: <CheckCircle2 className="h-8 w-8 shrink-0 text-emerald-400" />,
            label: 'VERIFIED PUBLIC ENTITY',
          }
        : {
            wrap: 'border-amber-500/60 bg-amber-950/60 text-amber-50',
            badge: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
            icon: <AlertTriangle className="h-8 w-8 shrink-0 text-amber-400" />,
            label: 'UNVERIFIED — CAUTION',
          };

  return (
    <section className={`rounded-2xl border-2 p-6 shadow-xl ${styles.wrap}`}>
      <div className="flex items-start gap-4">
        {styles.icon}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold tracking-wider ${styles.badge}`}>
              {styles.label}
            </span>
            <span className="truncate font-mono text-xs opacity-75">{result.detected.raw}</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{result.headline}</h2>
          <p className="text-sm leading-relaxed opacity-90 sm:text-base">{result.subheadline}</p>
        </div>
      </div>

      {result.scamTriggers.length > 0 && (
        <div className="mt-5 rounded-xl border border-red-400/30 bg-black/30 p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold tracking-wider text-red-300 uppercase">
            <ShieldAlert className="h-4 w-4" />
            Why this was flagged
          </div>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-red-100">
            {result.scamTriggers.map((trigger, i) => (
              <li key={i}>{trigger}</li>
            ))}
          </ul>
        </div>
      )}

      {result.policyCallout && (
        <div className="mt-4 rounded-xl border border-white/15 bg-black/25 px-4 py-3 text-sm leading-relaxed">
          {result.policyCallout}
        </div>
      )}

      {result.nextSteps.length > 0 && (
        <div className="mt-4 border-t border-white/15 pt-4">
          <div className="mb-2 text-xs font-bold tracking-wider uppercase opacity-75">What to do right now</div>
          <ol className="list-decimal space-y-1 pl-5 text-sm opacity-95">
            {result.nextSteps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
