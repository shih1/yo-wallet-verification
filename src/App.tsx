import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Globe,
  Link2,
  Loader2,
  ScanSearch,
  Search,
  Shield,
  ShieldAlert,
} from 'lucide-react';
import { AskPanel } from './components/AskPanel';
import { ScamVerdictCard } from './components/ScamVerdictCard';
import { VerifyDomainModal } from './components/VerifyDomainModal';
import { WalletProfile } from './components/WalletProfile';
import { DEFAULT_KWARGS, runWalletCheck } from './engine';
import type {
  CheckKwargs,
  CheckResult,
  ClaimedEntity,
  ContactChannel,
  SendReason,
} from './engine/types';

type ActiveTab = 'verify' | 'scam';

const CLAIMED_OPTIONS: Array<{ value: ClaimedEntity; label: string }> = [
  { value: 'any', label: 'Anyone' },
  { value: 'coinbase', label: 'Coinbase' },
  { value: 'binance', label: 'Binance' },
  { value: 'kraken', label: 'Kraken' },
  { value: 'gemini', label: 'Gemini' },
  { value: 'support', label: 'Support' },
  { value: 'irs_gov', label: 'IRS / Gov' },
  { value: 'friend', label: 'Friend' },
];

const REASON_OPTIONS: Array<{ value: SendReason; label: string }> = [
  { value: 'unspecified', label: 'Just checking' },
  { value: 'support_vault', label: 'Protect / Vault' },
  { value: 'self_transfer', label: 'My own wallet' },
  { value: 'payment', label: 'Paying someone' },
  { value: 'investing', label: 'Investing' },
  { value: 'recovery_fee', label: 'Unlock / tax fee' },
];

const CHANNEL_OPTIONS: Array<{ value: ContactChannel; label: string }> = [
  { value: 'unspecified', label: 'Not specified' },
  { value: 'phone_call', label: 'Phone call' },
  { value: 'google_meet', label: 'Video call / Meet' },
  { value: 'sms_whatsapp', label: 'Text / WhatsApp / Telegram' },
  { value: 'email', label: 'Email' },
  { value: 'website', label: 'Website / App' },
  { value: 'in_person', label: 'In person' },
];

const VERIFY_DEMOS: Array<{ label: string; address: string }> = [
  { label: 'Coinbase 10 (ETH)', address: '0xA9D1e08C7793af67e9d92fe308d5697FB81d3E43' },
  { label: 'Satoshi Genesis (BTC)', address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa' },
  { label: 'Tornado Cash (OFAC)', address: '0x8589427373D6D84E98730D7795D8f6f8731FDA16' },
];

const SCAM_DEMOS: Array<{
  label: string;
  address: string;
  kwargs: Partial<CheckKwargs>;
}> = [
  {
    label: 'Fake "Coinbase Vault" Call',
    address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
    kwargs: {
      claimed: 'coinbase',
      reason: 'support_vault',
      contactChannel: 'google_meet',
      situation: 'Caller said they are Coinbase support and asked me to move BTC into a Coinbase Vault.',
    },
  },
  {
    label: 'Real Coinbase Wallet (ETH)',
    address: '0xA9D1e08C7793af67e9d92fe308d5697FB81d3E43',
    kwargs: { claimed: 'coinbase', reason: 'unspecified', contactChannel: 'unspecified' },
  },
  {
    label: 'Blacklisted Wallet (OFAC)',
    address: '0x8589427373D6D84E98730D7795D8f6f8731FDA16',
    kwargs: { claimed: 'any', reason: 'unspecified', contactChannel: 'unspecified' },
  },
];

function readParamsFromUrl(): { tab: ActiveTab; address: string; kwargs: CheckKwargs } {
  const sp = new URLSearchParams(window.location.search);
  const address = sp.get('address') ?? sp.get('addr') ?? '';
  const amountRaw = sp.get('amountUsd');
  const amountUsd = amountRaw ? Number(amountRaw) : undefined;

  const kwargs: CheckKwargs = {
    claimed: (sp.get('claimed') as ClaimedEntity) || DEFAULT_KWARGS.claimed,
    reason: (sp.get('reason') as SendReason) || DEFAULT_KWARGS.reason,
    contactChannel: (sp.get('contactChannel') as ContactChannel) || DEFAULT_KWARGS.contactChannel,
    amountUsd: amountUsd && !Number.isNaN(amountUsd) ? amountUsd : undefined,
    situation: sp.get('situation') || undefined,
    compareTo: sp.get('compareTo') || undefined,
  };

  const tabParam = sp.get('tab');
  let tab: ActiveTab = 'verify';
  if (tabParam === 'scam' || tabParam === 'verify') {
    tab = tabParam;
  } else if (
    kwargs.claimed !== 'any' ||
    kwargs.reason !== 'unspecified' ||
    kwargs.contactChannel !== 'unspecified' ||
    kwargs.situation ||
    kwargs.compareTo
  ) {
    tab = 'scam';
  }

  return { tab, address, kwargs };
}

function buildShareUrl(tab: ActiveTab, address: string, kwargs: CheckKwargs): string {
  const url = new URL(window.location.href);
  url.search = '';
  if (tab === 'scam') url.searchParams.set('tab', 'scam');
  if (address.trim()) url.searchParams.set('address', address.trim());
  if (tab === 'scam') {
    if (kwargs.claimed !== 'any') url.searchParams.set('claimed', kwargs.claimed);
    if (kwargs.reason !== 'unspecified') url.searchParams.set('reason', kwargs.reason);
    if (kwargs.contactChannel !== 'unspecified') url.searchParams.set('contactChannel', kwargs.contactChannel);
    if (kwargs.amountUsd) url.searchParams.set('amountUsd', String(kwargs.amountUsd));
    if (kwargs.situation?.trim()) url.searchParams.set('situation', kwargs.situation.trim());
    if (kwargs.compareTo?.trim()) url.searchParams.set('compareTo', kwargs.compareTo.trim());
  }
  return url.toString();
}

export function App() {
  const initial = readParamsFromUrl();
  const [activeTab, setActiveTab] = useState<ActiveTab>(initial.tab);
  const [address, setAddress] = useState(initial.address);
  const [kwargs, setKwargs] = useState<CheckKwargs>(initial.kwargs);
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(
      initial.kwargs.contactChannel !== 'unspecified' ||
        initial.kwargs.amountUsd ||
        initial.kwargs.situation ||
        initial.kwargs.compareTo,
    ),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);

  const executeCheck = async (nextAddr: string, nextKwargs: CheckKwargs, nextTab: ActiveTab = activeTab) => {
    const trimmed = nextAddr.trim();
    if (!trimmed) {
      setError('Paste a Bitcoin, Ethereum, or Litecoin wallet address.');
      setResult(null);
      return;
    }

    setLoading(true);
    setError(null);

    const shareUrl = buildShareUrl(nextTab, trimmed, nextKwargs);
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
      void executeCheck(initial.address, initial.kwargs, initial.tab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchTab = (nextTab: ActiveTab) => {
    setActiveTab(nextTab);
    const shareUrl = buildShareUrl(nextTab, address, kwargs);
    window.history.replaceState({}, '', shareUrl);
  };

  const handleCopyShareLink = async () => {
    const shareUrl = buildShareUrl(activeTab, address, kwargs);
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
      void executeCheck(address, next, activeTab);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/40">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-slate-100">WalletCheck</div>
              <div className="text-[11px] text-slate-400">Browser-only · Zero login · Zero tracking</div>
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

      <main className="mx-auto max-w-4xl px-4 py-8">
        {/* Top Pill Tab Selector */}
        <div className="mb-7 flex justify-center">
          <div
            role="tablist"
            aria-label="Mode"
            className="inline-flex rounded-full border border-slate-800 bg-slate-900/90 p-1 shadow-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'verify'}
              onClick={() => switchTab('verify')}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold transition sm:text-sm ${
                activeTab === 'verify'
                  ? 'bg-sky-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ScanSearch className="h-4 w-4" />
              Wallet Verification
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'scam'}
              onClick={() => switchTab('scam')}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold transition sm:text-sm ${
                activeTab === 'scam'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ShieldAlert className="h-4 w-4" />
              Is this a scam?
            </button>
          </div>
        </div>

        {/* Hero Heading */}
        <div className="mb-6 text-center">
          {activeTab === 'verify' ? (
            <>
              <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                Wallet Verification
              </h1>
              <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">
                Pull everything public about any <strong className="text-slate-200">BTC, ETH, or LTC</strong> wallet —
                balance, USD value, labels, tokens, counterparties, and recent transactions.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                Is this a scam?
              </h1>
              <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">
                Paste the wallet and who&apos;s asking. Get a straight answer in 3 seconds.
              </p>
            </>
          )}
        </div>

        {/* Search & Context Card */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void executeCheck(address, kwargs, activeTab);
          }}
          className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-xl sm:p-5"
        >
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Paste wallet address (1..., bc1q..., 0x..., M..., ltc1...)"
                spellCheck={false}
                autoComplete="off"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pr-4 pl-11 font-mono text-sm text-slate-100 placeholder-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-slate-950 transition disabled:opacity-60 ${
                activeTab === 'verify'
                  ? 'bg-sky-400 hover:bg-sky-300'
                  : 'bg-amber-400 hover:bg-amber-300'
              }`}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {loading ? 'Checking...' : activeTab === 'verify' ? 'Inspect Wallet' : 'Check'}
            </button>
          </div>

          {/* Copy share link row in verify tab when result exists */}
          {activeTab === 'verify' && result && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 transition hover:border-slate-500"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5" />}
                {copiedLink ? 'Link copied' : 'Copy share link'}
              </button>
            </div>
          )}

          {/* Monkey-pass compact scam context pills (Tab 2 only) */}
          {activeTab === 'scam' && (
            <div className="mt-4 space-y-3">
              <div>
                <div className="mb-1.5 text-xs font-semibold text-slate-400">Who is asking?</div>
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
                <div className="mb-1.5 text-xs font-semibold text-slate-400">Why?</div>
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

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 transition hover:text-slate-200"
                >
                  {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  {showAdvanced ? 'Less details' : '+ More details (call, amount, what they said)'}
                </button>

                {result && (
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 transition hover:border-slate-500"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5" />}
                    {copiedLink ? 'Link copied' : 'Copy link'}
                  </button>
                )}
              </div>

              {showAdvanced && (
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">How did they reach you?</label>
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
                    <label className="mb-1 block text-xs text-slate-400">Amount (USD)</label>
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
                    <label className="mb-1 block text-xs text-slate-400">What are they telling you?</label>
                    <input
                      type="text"
                      value={kwargs.situation ?? ''}
                      onChange={(e) => setKwargs((prev) => ({ ...prev, situation: e.target.value }))}
                      placeholder='e.g. "Move BTC to a Coinbase Vault"'
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs text-slate-400">
                      Compare to a saved address (catches fake lookalikes)
                    </label>
                    <input
                      type="text"
                      value={kwargs.compareTo ?? ''}
                      onChange={(e) => setKwargs((prev) => ({ ...prev, compareTo: e.target.value }))}
                      placeholder="Optional address you meant to send to"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </form>

        {/* Demo buttons when empty */}
        {!result && !loading && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-slate-500">Try:</span>
            {activeTab === 'verify'
              ? VERIFY_DEMOS.map((demo) => (
                  <button
                    key={demo.label}
                    type="button"
                    onClick={() => {
                      setAddress(demo.address);
                      void executeCheck(demo.address, kwargs, 'verify');
                    }}
                    className="rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-slate-300 transition hover:border-sky-400/50 hover:text-sky-200"
                  >
                    {demo.label}
                  </button>
                ))
              : SCAM_DEMOS.map((demo) => (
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
                      void executeCheck(demo.address, nextKwargs, 'scam');
                    }}
                    className="rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-slate-300 transition hover:border-amber-400/50 hover:text-amber-200"
                  >
                    {demo.label}
                  </button>
                ))}
          </div>
        )}

        {error && (
          <div className="mt-5 rounded-xl border border-red-500/40 bg-red-950/50 p-4 text-sm text-red-200">
            {error}
          </div>
        )}

        {loading && (
          <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/50 p-8 text-center">
            <Loader2
              className={`mx-auto mb-3 h-7 w-7 animate-spin ${
                activeTab === 'verify' ? 'text-sky-400' : 'text-amber-400'
              }`}
            />
            <div className="text-sm font-medium text-slate-200">
              Pulling live blockchain data &amp; public labels...
            </div>
            <div className="mt-1 text-xs text-slate-500">Direct from your browser — nothing logged.</div>
          </div>
        )}

        {result && !loading && (
          <div className="mt-6 space-y-5">
            {activeTab === 'verify' ? (
              <WalletProfile result={result} onSwitchToScam={() => switchTab('scam')} />
            ) : (
              <>
                <ScamVerdictCard result={result} onViewFullData={() => switchTab('verify')} />
                <AskPanel key={result.detected.raw + result.verdict} result={result} />
              </>
            )}
          </div>
        )}
      </main>

      <footer className="mt-14 border-t border-slate-900 py-6 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-4xl px-4">
          Read-only · Never asks for your seed phrase or wallet connection.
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
