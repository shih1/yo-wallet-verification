import { AlertTriangle, CheckCircle2, Globe, OctagonAlert, ShieldAlert } from 'lucide-react';
import type { DomainCheckResult, TextCheckResult } from '../engine/checkUniversal';

interface DomainProps {
  result: DomainCheckResult;
}

export function DomainVerdictCard({ result }: DomainProps) {
  const isDanger = result.verdict === 'DO_NOT_TRUST';
  const isSafe = result.verdict === 'OFFICIAL_BRAND';

  const style = isDanger
    ? {
        wrap: 'border-red-500/70 bg-red-950/70 text-red-50',
        badge: 'bg-red-500 text-white',
        icon: <OctagonAlert className="h-7 w-7 shrink-0 text-red-400" />,
      }
    : isSafe
      ? {
          wrap: 'border-emerald-500/60 bg-emerald-950/60 text-emerald-50',
          badge: 'bg-emerald-500 text-slate-950',
          icon: <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-400" />,
        }
      : {
          wrap: 'border-amber-500/60 bg-amber-950/60 text-amber-50',
          badge: 'bg-amber-400 text-slate-950',
          icon: <AlertTriangle className="h-7 w-7 shrink-0 text-amber-400" />,
        };

  return (
    <section className={`rounded-2xl border-2 p-5 shadow-xl ${style.wrap}`}>
      <div className="flex items-start gap-3.5">
        {style.icon}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold tracking-wide ${style.badge}`}>
              {result.headline}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-black/25 px-2 py-0.5 font-mono text-xs">
              <Globe className="h-3 w-3" />
              {result.domain}
            </span>
          </div>
          <p className="mt-2 text-base font-semibold leading-snug">{result.oneLiner}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-black/25 p-3.5">
          <div className="mb-1.5 text-[11px] font-bold tracking-wider uppercase opacity-75">Why</div>
          <ul className="space-y-1 text-sm leading-snug">
            {result.reasons.map((r, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl bg-black/25 p-3.5">
          <div className="mb-1.5 text-[11px] font-bold tracking-wider uppercase opacity-75">Do this right now</div>
          <ul className="space-y-1 text-sm leading-snug">
            {result.actions.map((a, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" />
                <span>{a}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {result.rdapStatus === 'ok' && (result.createdDateIso || result.registrar) && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-white/15 pt-3 text-xs opacity-85">
          {result.createdDateIso && (
            <span className="rounded-md bg-black/25 px-2 py-0.5">
              Registered: {new Date(result.createdDateIso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
              {result.ageDays !== undefined ? ` (${result.ageDays.toLocaleString()}d ago)` : ''}
            </span>
          )}
          {result.registrar && <span className="rounded-md bg-black/25 px-2 py-0.5">Registrar: {result.registrar}</span>}
        </div>
      )}
    </section>
  );
}

interface TextProps {
  result: TextCheckResult;
  onBrowsePlaybook: () => void;
}

export function TextVerdictCard({ result, onBrowsePlaybook }: TextProps) {
  const isScam = result.verdict === 'LIKELY_SCAM';

  if (!isScam) {
    return (
      <section className="rounded-2xl border-2 border-amber-500/60 bg-amber-950/60 p-5 text-amber-50 shadow-xl">
        <div className="flex items-start gap-3.5">
          <AlertTriangle className="h-7 w-7 shrink-0 text-amber-400" />
          <div className="min-w-0 flex-1">
            <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-slate-950">
              {result.headline}
            </span>
            <p className="mt-2 text-base font-semibold leading-snug">{result.oneLiner}</p>
            <ul className="mt-3 space-y-1 text-sm opacity-95">
              <li>• Are they rushing you, telling you to keep it secret, or asking for crypto / gift cards / 2FA codes? That&apos;s a scam.</li>
              <li>• Paste the exact wallet address, website link, or email they gave you for a live check.</li>
            </ul>
            <button
              type="button"
              onClick={onBrowsePlaybook}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/25"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Browse all known scam scripts
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {result.matchedPlaybooks.map((scam) => (
        <section
          key={scam.id}
          className="rounded-2xl border-2 border-red-500/70 bg-red-950/70 p-5 text-red-50 shadow-xl"
        >
          <div className="flex items-start gap-3.5">
            <OctagonAlert className="h-7 w-7 shrink-0 text-red-400" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-red-500 px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-white">
                  STOP — KNOWN SCAM SCRIPT
                </span>
                <span className="rounded-full border border-red-400/40 bg-black/25 px-2.5 py-0.5 text-xs font-semibold text-red-200">
                  {scam.categoryLabel}
                </span>
              </div>
              <h2 className="mt-2 text-lg font-bold">{scam.title}</h2>
              <p className="mt-1 text-sm font-medium text-red-100">{scam.proof}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl bg-black/25 p-3.5 text-sm">
              <div>
                <span className="text-[11px] font-bold tracking-wider text-red-300 uppercase">The Hook: </span>
                <span>{scam.hook}</span>
              </div>
              <div>
                <span className="text-[11px] font-bold tracking-wider text-red-300 uppercase">The Trick: </span>
                <span>{scam.trick}</span>
              </div>
            </div>

            <div className="rounded-xl bg-black/25 p-3.5">
              <div className="mb-1.5 text-[11px] font-bold tracking-wider text-red-300 uppercase">Do this right now</div>
              <ul className="space-y-1 text-sm leading-snug">
                {scam.actions.map((a, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-300" />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
