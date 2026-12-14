import { AlertTriangle, ArrowRight, CheckCircle2, OctagonAlert } from 'lucide-react';
import type { CheckResult } from '../engine/types';

interface Props {
  result: CheckResult;
  onViewFullData: () => void;
}

function walletAgeReason(result: CheckResult): string | null {
  if (result.onChain.status !== 'ok') return null;
  if (result.onChain.isBrandNew) {
    return 'Brand-new empty wallet (0 past transactions).';
  }
  const sampleCap = result.onChain.chain === 'ETH' ? 50 : 25;
  if (result.onChain.txCount > sampleCap) {
    return `Established wallet (${result.onChain.txCount.toLocaleString()} past transactions).`;
  }
  if (result.onChain.firstSeenUnix) {
    const days = Math.max(0, Math.floor((Date.now() / 1000 - result.onChain.firstSeenUnix) / 86400));
    const dateStr = new Date(result.onChain.firstSeenUnix * 1000).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const ageLabel =
      days === 0 ? 'today' : days < 30 ? `${days} day${days === 1 ? '' : 's'} old` : days < 365 ? `${Math.floor(days / 30)} mo old` : `${(days / 365).toFixed(1)} yrs old`;
    const drained = result.onChain.balanceNative < 0.0001 && result.onChain.txCount <= 10;
    return drained
      ? `Throwaway burner wallet: ${ageLabel} (first seen ${dateStr}), drained to 0.`
      : `Wallet age: ${ageLabel} (first seen ${dateStr}, ${result.onChain.txCount} tx${result.onChain.txCount === 1 ? '' : 's'}).`;
  }
  return null;
}

function shortReasons(result: CheckResult): string[] {
  const out: string[] = [];

  if (result.threatMatch) {
    out.push(`Blacklisted: ${result.threatMatch.name}.`);
  }
  if (result.poisoning.isSuspiciousLookalike) {
    out.push('Fake lookalike address — matches start/end, different in the middle.');
  }
  if (result.kwargs.reason === 'support_vault') {
    out.push('Real exchanges NEVER ask you to send crypto to a "Vault" or external wallet.');
  }
  if (result.kwargs.reason === 'recovery_fee') {
    out.push('Upfront "unlock" or "recovery" fees in crypto are always a scam.');
  }
  if (result.kwargs.claimed === 'irs_gov') {
    out.push('The government / IRS / police never ask for crypto.');
  }
  if (result.kwargs.contactChannel === 'phone_call' || result.kwargs.contactChannel === 'google_meet') {
    out.push('Real support never walks you through crypto transfers on a phone or video call.');
  }
  if (result.kwargs.situation?.trim()) {
    for (const trig of result.scamTriggers) {
      if (trig.includes('compromise your personal email')) {
        out.push('They read back your email? That means your email is hacked, not that they are legit.');
      } else if (trig.includes('seed/recovery')) {
        out.push('Never share your 12/24-word recovery phrase with anyone.');
      } else if (trig.includes('screen-sharing')) {
        out.push('Screen-sharing during a crypto transfer is a classic scam.');
      }
    }
  }
  if (result.scamTriggers.some((t) => t.startsWith('Entity mismatch'))) {
    out.push(`Wrong company — this wallet actually belongs to ${result.entityMatch?.entity}.`);
  }
  if (result.entityMatch?.category === 'stablecoin_contract') {
    out.push('This is a token contract, not a wallet — sending here burns your money.');
  }

  const ageNote = walletAgeReason(result);

  // Fallback to concise facts if no scam triggers fired
  if (out.length === 0) {
    if (result.entityMatch) {
      out.push(`Verified public wallet for ${result.entityMatch.entity} (${result.entityMatch.label}).`);
    } else if (result.liveEntityTag) {
      out.push(`Publicly labeled as "${result.liveEntityTag}".`);
    } else {
      out.push(
        result.kwargs.claimed !== 'any'
          ? `No proof this belongs to ${result.kwargs.claimed}.`
          : 'Unknown owner — not a verified exchange or company.',
      );
    }

    if (ageNote) {
      out.push(ageNote);
    }
    if (result.detected.isLegacyFormat) {
      out.push('Uses an older legacy address format (modern exchanges usually use newer formats).');
    }
  } else if (ageNote && out.length < 4) {
    out.push(ageNote);
  }

  return Array.from(new Set(out)).slice(0, 4);
}

function shortActions(result: CheckResult): string[] {
  if (result.verdict === 'DO_NOT_SEND') {
    const steps = ['Stop. Do not send even a $1 "test".', 'Hang up or close the chat right now.'];
    if (result.scamTriggers.some((t) => t.includes('email'))) {
      steps.push('Change your email password on a clean device.');
    } else {
      steps.push('Only log into your exchange by typing the website yourself.');
    }
    return steps;
  }

  if (result.verdict === 'UNVERIFIED_CAUTION') {
    const steps = ['Only send if you personally know and trust the owner.'];
    if (result.kwargs.amountUsd && result.kwargs.amountUsd >= 500) {
      steps.push('Send a $5 test first and confirm they got it.');
    }
    steps.push('Never send here if "Support" or "Security" told you to.');
    return steps;
  }

  return [
    'Even for real exchanges, only deposit to your own address copied inside the official app.',
    'Do not send here just because someone on a call told you to.',
  ];
}

export function ScamVerdictCard({ result, onViewFullData }: Props) {
  const isDanger = result.verdict === 'DO_NOT_SEND';
  const isSafe = result.verdict === 'VERIFIED_ENTITY';

  const style = isDanger
    ? {
        wrap: 'border-red-500/70 bg-red-950/70 text-red-50',
        badge: 'bg-red-500 text-white',
        icon: <OctagonAlert className="h-7 w-7 shrink-0 text-red-400" />,
        title: 'STOP — DO NOT SEND',
        oneLiner: result.threatMatch
          ? 'This wallet is on a known scam/sanctions list.'
          : result.poisoning.isSuspiciousLookalike
            ? 'This is a fake lookalike address.'
            : 'This looks like a scam. Do not move your money.',
      }
    : isSafe
      ? {
          wrap: 'border-emerald-500/60 bg-emerald-950/60 text-emerald-50',
          badge: 'bg-emerald-500 text-slate-950',
          icon: <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-400" />,
          title: `REAL WALLET: ${result.entityMatch?.entity ?? result.liveEntityTag}`,
          oneLiner: 'This is a known public wallet, not a random stranger.',
        }
      : {
          wrap: 'border-amber-500/60 bg-amber-950/60 text-amber-50',
          badge: 'bg-amber-400 text-slate-950',
          icon: <AlertTriangle className="h-7 w-7 shrink-0 text-amber-400" />,
          title:
            result.kwargs.claimed !== 'any' && result.kwargs.claimed !== 'friend'
              ? `NOT VERIFIED AS ${result.kwargs.claimed.toUpperCase()}`
              : 'UNKNOWN WALLET — BE CAREFUL',
          oneLiner: 'Not on a scam list, but nobody has verified who owns it. Scammers use fresh wallets every time.',
        };

  const reasons = shortReasons(result);
  const actions = shortActions(result);

  return (
    <section className={`rounded-2xl border-2 p-5 shadow-xl ${style.wrap}`}>
      <div className="flex items-start gap-3.5">
        {style.icon}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold tracking-wide ${style.badge}`}>
              {style.title}
            </span>
          </div>
          <p className="mt-2 text-base font-semibold leading-snug">{style.oneLiner}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-black/25 p-3.5">
          <div className="mb-1.5 text-[11px] font-bold tracking-wider uppercase opacity-75">Why</div>
          <ul className="space-y-1 text-sm leading-snug">
            {reasons.map((r, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl bg-black/25 p-3.5">
          <div className="mb-1.5 text-[11px] font-bold tracking-wider uppercase opacity-75">What to do</div>
          <ul className="space-y-1 text-sm leading-snug">
            {actions.map((a, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" />
                <span>{a}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 text-xs opacity-90">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-black/25 px-2 py-0.5 font-mono">{result.detected.chain}</span>
          {result.detected.isLegacyFormat && (
            <span className="rounded-md bg-black/25 px-2 py-0.5">Legacy format</span>
          )}
          {result.onChain.status === 'ok' && (
            <>
              <span className="rounded-md bg-black/25 px-2 py-0.5">
                {result.onChain.isBrandNew
                  ? 'Brand-new (0 txs)'
                  : result.onChain.txCount > (result.onChain.chain === 'ETH' ? 50 : 25)
                    ? 'Established wallet'
                    : result.onChain.firstSeenUnix
                      ? `First seen ${Math.max(1, Math.floor((Date.now() / 1000 - result.onChain.firstSeenUnix) / 86400))}d ago`
                      : 'Active wallet'}
              </span>
              <span className="rounded-md bg-black/25 px-2 py-0.5">
                {result.onChain.txCount.toLocaleString()} txs
              </span>
              <span className="rounded-md bg-black/25 px-2 py-0.5 font-mono">
                {result.onChain.balanceNative.toFixed(4)} {result.onChain.nativeSymbol}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onViewFullData}
          className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 font-semibold transition hover:bg-white/25"
        >
          See full wallet data
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </section>
  );
}
