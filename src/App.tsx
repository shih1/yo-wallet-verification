import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Globe,
  Link2,
  Loader2,
  Search,
  Shield,
} from 'lucide-react';
import { AskPanel } from './components/AskPanel';
import { FactsCard } from './components/FactsCard';
import { VerdictBanner } from './components/VerdictBanner';
import { VerifyDomainModal } from './components/VerifyDomainModal';
import { DEFAULT_KWARGS, runWalletCheck } from './engine';
import type {
  CheckKwargs,
  CheckResult,
  ClaimedEntity,
  ContactChannel,
  SendReason,
} from './engine/types';

const CLAIMED_OPTIONS: Array<{ value: ClaimedEntity; label: string }> = [
  { value: 'any', label: 'Any' },
  { value: 'coinbase', label: 'Coinbase' },
  { value: 'binance', label: 'Binance' },
  { value: 'kraken', label: 'Kraken' },
  { value: 'gemini', label: 'Gemini' },
  { value: 'support', label: 'Support / Security' },
  { value: 'irs_gov', label: 'IRS / Gov' },
  { value: 'friend', label: 'Friend' },
];

const REASON_OPTIONS: Array<{ value: SendReason; label: string }> = [
  { value: 'unspecified', label: 'Just checking' },
  { value: 'support_vault', label: 'Support / Vault / Protect account' },
  { value: 'self_transfer', label: 'My own wallet' },
  { value: 'payment', label: 'Paying someone' },
  { value: 'investing', label: 'Investing / trading' },
  { value: 'recovery_fee', label: 'Recovery / unlock fee' },
];

const CHANNEL_OPTIONS: Array<{ value: ContactChannel; label: string }> = [
  { value: 'unspecified', label: 'Not specified' },
  { value: 'phone_call', label: 'Phone call' },
  { value: 'google_meet', label: 'Google Meet / Video call' },
  { value: 'sms_whatsapp', label: 'Text / WhatsApp / Telegram' },
  { value: 'email', label: 'Email' },
  { value: 'website', label: 'Website / App' },
  { value: 'in_person', label: 'In person' },
];

const DEMO_CHECKS: Array<{
  label: string;
  address: string;
  kwargs: Partial<CheckKwargs>;
}> = [
  {
    label: 'Real Coinbase Hot Wallet (ETH)',
    address: '0xA9D1e08C7793af67e9d92fe308d5697FB81d3E43',
    kwargs: { claimed: 'coinbase', reason: 'unspecified', contactChannel: 'unspecified' },
  },
  {
    label: 'OFAC Sanctioned (Tornado Cash)',
    address: '0x8589427373D6D84E98730D7795D8f6f8731FDA16',
    kwargs: { claimed: 'any', reason: 'unspecified', contactChannel: 'unspecified' },
  },
  {
    label: 'Fake "Coinbase Vault" Call Demo',
    address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
    kwargs: {
      claimed: 'coinbase',
      reason: 'support_vault',
      contactChannel: 'google_meet',
      situation: 'Caller said they are Coinbase support and asked me to move BTC into a Coinbase Vault.',
    },
  },
];

function readParamsFromUrl(): { address: string; kwargs: CheckKwargs } {
  const sp = new URLSearchParams(window.location.search);
  const address = sp.get('address') ?? sp.get('addr') ?? '';
  const amountRaw = sp.get('amountUsd');
  const amountUsd = amountRaw ? Number(amountRaw) : undefined;

  return {
    address,
    kwargs: {
      claimed: (sp.get('claimed') as ClaimedEntity) || DEFAULT_KWARGS.claimed,
      reason: (sp.get('reason') as SendReason) || DEFAULT_KWARGS.reason,
      contactChannel: (sp.get('contactChannel') as ContactChannel) || DEFAULT_KWARGS.contactChannel,
      amountUsd: amountUsd && !Number.isNaN(amountUsd) ? amountUsd : undefined,
      situation: sp.get('situation') || undefined,
      compareTo: sp.get('compareTo') || undefined,
    },
  };
}

function buildShareUrl(address: string, kwargs: CheckKwargs): string {
  const url = new URL(window.location.href);
  url.search = '';
  if (address.trim()) url.searchParams.set('address', address.trim());
  if (kwargs.claimed !== 'any') url.searchParams.set('claimed', kwargs.claimed);
  if (kwargs.reason !== 'unspecified') url.searchParams.set('reason', kwargs.reason);
  if (kwargs.contactChannel !== 'unspecified') url.searchParams.set('contactChannel', kwargs.contactChannel);
  if (kwargs.amountUsd) url.searchParams.set('amountUsd', String(kwargs.amountUsd));
  if (kwargs.situation?.trim()) url.searchParams.set('situation', kwargs.situation.trim());
  if (kwargs.compareTo?.trim()) url.searchParams.set('compareTo', kwargs.compareTo.trim());
  return url.toString();
}

export function App() {
  const initial = readParamsFromUrl();
  const [address, setAddress] = useState(initial.address);
  const [kwargs, setKwargs] = useState<CheckKwargs>(initial.kwargs);
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(initial.kwargs.contactChannel !== 'unspecified' || initial.kwargs.amountUsd || initial.kwargs.situation || initial.kwargs.compareTo),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);

  const executeCheck = async (nextAddr: string, nextKwargs: CheckKwargs) => {
    const trimmed = nextAddr.trim();
    if (!trimmed) {
      setError('Paste a Bitcoin, Ethereum, or Litecoin wallet address to check.');
      setResult(null);
      return;
    }

    setLoading(true);
    setError(null);

    const shareUrl = buildShareUrl(trimmed, nextKwargs);
    window.history.replaceState({}, '', shareUrl);

    const out = await runWalletCheck(trimmed, nextKwargs);
    setLoading(false);

    if (out.error) {
      setError(out.error);
      setResult(null);
    } else if (out.result) {
      setResult(out.result);
    }
  };

  useEffect(() => {
    if (initial.address.trim()) {
      void executeCheck(initial.address, initial.kwargs);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCopyShareLink = async () => {
    const shareUrl = buildShareUrl(address, kwargs);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const updateKwarg = <K extends keyof CheckKwargs>(key: K, value: CheckKwargs[K]) => {
    const next = { ...kwargs, [key]: value };
    setKwargs(next);
    if (result && address.trim()) {
      void executeCheck(address, next);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/40">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-slate-100">WalletCheck</div>
              <div className="text-[11px] text-slate-400">Search-only · Zero login · No wallet-connect</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowVerifyModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/60 hover:text-emerald-300"
          >
            <Globe className="h-3.5 w-3.5" />
            Verify a Domain
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Is this wallet safe to send to?
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-400 sm:text-base">
            Paste any <strong className="text-slate-200">Bitcoin, Ethereum, or Litecoin</strong> address before you hit send.
            We check live blockchain history, public exchange labels, and scam scripts — in plain English.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void executeCheck(address, kwargs);
          }}
          className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-xl sm:p-6"
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Paste wallet address (1..., bc1q..., 0x..., M..., ltc1...)"
                spellCheck={false}
                autoComplete="off"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3.5 pr-4 pl-11 font-mono text-sm text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 py-3.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {loading ? 'Checking...' : 'Check Wallet'}
            </button>
          </div>

          {/* Claimed entity pills */}
          <div className="mt-4 space-y-3">
            <div>
              <div className="mb-1.5 text-xs font-semibold tracking-wide text-slate-400 uppercase">
                Who claims to own this wallet? <span className="font-normal text-slate-500">(optional)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CLAIMED_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updateKwarg('claimed', opt.value)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      kwargs.claimed === opt.value
                        ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                        : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-semibold tracking-wide text-slate-400 uppercase">
                Why are you sending? <span className="font-normal text-slate-500">(optional — catches scam scripts)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {REASON_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updateKwarg('reason', opt.value)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      kwargs.reason === opt.value
                        ? opt.value === 'support_vault' || opt.value === 'recovery_fee'
                          ? 'border-red-400 bg-red-500/20 text-red-200'
                          : 'border-amber-400 bg-amber-400/20 text-amber-200'
                        : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Expandable kwargs */}
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 transition hover:text-slate-200"
              >
                {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                {showAdvanced ? 'Hide extra context' : 'Add extra context (phone/Meet, amount, compare address)'}
              </button>

              {result && (
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 transition hover:border-slate-500"
                >
                  {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5" />}
                  {copiedLink ? 'Link copied' : 'Copy shareable check link'}
                </button>
              )}
            </div>

            {showAdvanced && (
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-400">How did they contact you?</label>
                  <select
                    value={kwargs.contactChannel}
                    onChange={(e) => updateKwarg('contactChannel', e.target.value as ContactChannel)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                  >
                    {CHANNEL_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-400">Approximate amount (USD)</label>
                  <input
                    type="number"
                    min={0}
                    value={kwargs.amountUsd ?? ''}
                    onChange={(e) =>
                      updateKwarg('amountUsd', e.target.value ? Number(e.target.value) : undefined)
                    }
                    placeholder="e.g. 5000"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-400">
                    What are they telling you? (detects social-engineering scripts)
                  </label>
                  <input
                    type="text"
                    value={kwargs.situation ?? ''}
                    onChange={(e) => setKwargs((prev) => ({ ...prev, situation: e.target.value }))}
                    placeholder='e.g. "They read back 3 words I emailed to security@coinbase.com and asked me to move to a Vault"'
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-400">
                    Compare to a previous address (catches address-poisoning lookalikes)
                  </label>
                  <input
                    type="text"
                    value={kwargs.compareTo ?? ''}
                    onChange={(e) => setKwargs((prev) => ({ ...prev, compareTo: e.target.value }))}
                    placeholder="Optional reference address you meant to send to"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        </form>

        {/* Demo buttons when empty */}
        {!result && !loading && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-slate-500">Try an example:</span>
            {DEMO_CHECKS.map((demo) => (
              <button
                key={demo.label}
                type="button"
                onClick={() => {
                  const nextKwargs: CheckKwargs = { ...DEFAULT_KWARGS, ...demo.kwargs };
                  setAddress(demo.address);
                  setKwargs(nextKwargs);
                  if (demo.kwargs.situation || demo.kwargs.contactChannel !== 'unspecified') {
                    setShowAdvanced(true);
                  }
                  void executeCheck(demo.address, nextKwargs);
                }}
                className="rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-slate-300 transition hover:border-amber-400/50 hover:text-amber-200"
              >
                {demo.label}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="mt-6 rounded-xl border border-red-500/40 bg-red-950/50 p-4 text-sm text-red-200">
            {error}
          </div>
        )}

        {loading && (
          <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/50 p-8 text-center">
            <Loader2 className="mx-auto mb-3 h-7 w-7 animate-spin text-amber-400" />
            <div className="text-sm font-medium text-slate-200">
              Checking public registries, scam lists, and live blockchain ledger...
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Direct browser lookup — your address is never sent to any backend server.
            </div>
          </div>
        )}

        {result && !loading && (
          <div className="mt-8 space-y-6">
            <VerdictBanner result={result} />
            <FactsCard result={result} />
            <AskPanel key={result.detected.raw + result.verdict} result={result} />
          </div>
        )}
      </main>

      <footer className="mt-16 border-t border-slate-900 py-8 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-4xl space-y-1 px-4">
          <p>
            WalletCheck is an open-source, read-only sanity checker. It never asks you to connect a wallet or enter a seed phrase.
          </p>
          <p>
            Remember: zero scam reports never guarantees safety. Real exchange support will never ask you to withdraw to an external address.
          </p>
        </div>
      </footer>

      {showVerifyModal && (
        <VerifyDomainModal
          initialAddress={address}
          onClose={() => setShowVerifyModal(false)}
        />
      )}
    </div>
  );
}
