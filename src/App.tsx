import { useEffect, useState } from 'react';
import {
  BookOpen,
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
import { ScamPlaybookView } from './components/ScamPlaybookView';
import { ScamVerdictCard } from './components/ScamVerdictCard';
import { DomainVerdictCard, TextVerdictCard } from './components/UniversalResultCard';
import { VerifyDomainModal } from './components/VerifyDomainModal';
import { WalletProfile } from './components/WalletProfile';
import { DEFAULT_KWARGS, runWalletCheck } from './engine';
import {
  classifyInput,
  runDomainCheck,
  runTextScamCheck,
  type DomainCheckResult,
  type TextCheckResult,
} from './engine/checkUniversal';
import type {
  CheckKwargs,
  CheckResult,
  ClaimedEntity,
  ContactChannel,
  SendReason,
} from './engine/types';

type ActiveTab = 'scam' | 'verify' | 'playbook';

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
  input: string;
  kwargs?: Partial<CheckKwargs>;
}> = [
  {
    label: 'Fake "Coinbase Vault" Call',
    input: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
    kwargs: {
      claimed: 'coinbase',
      reason: 'support_vault',
      contactChannel: 'google_meet',
      situation: 'Caller said they are Coinbase support and asked me to move BTC into a Coinbase Vault.',
    },
  },
  {
    label: 'Fake USPS Text Link',
    input: 'usps-track-redelivery.top',
  },
  {
    label: 'Bank 2FA Code Call',
    input: 'Chase fraud department called and asked me to read back the 6-digit code to cancel a charge.',
  },
  {
    label: 'Real Coinbase Wallet (ETH)',
    input: '0xA9D1e08C7793af67e9d92fe308d5697FB81d3E43',
    kwargs: { claimed: 'coinbase', reason: 'unspecified', contactChannel: 'unspecified' },
  },
];

function readParamsFromUrl(): { tab: ActiveTab; input: string; kwargs: CheckKwargs } {
  const sp = new URLSearchParams(window.location.search);
  const input = sp.get('q') ?? sp.get('address') ?? sp.get('addr') ?? '';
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
  let tab: ActiveTab = 'scam';
  if (tabParam === 'scam' || tabParam === 'verify' || tabParam === 'playbook') {
    tab = tabParam;
  }

  return { tab, input, kwargs };
}

function buildShareUrl(tab: ActiveTab, input: string, kwargs: CheckKwargs): string {
  const url = new URL(window.location.href);
  url.search = '';
  if (tab !== 'scam') url.searchParams.set('tab', tab);
  if (input.trim()) url.searchParams.set(tab === 'verify' ? 'address' : 'q', input.trim());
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
  const [input, setInput] = useState(initial.input);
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
  const [walletResult, setWalletResult] = useState<CheckResult | null>(null);
  const [domainResult, setDomainResult] = useState<DomainCheckResult | null>(null);
  const [textResult, setTextResult] = useState<TextCheckResult | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);

  const clearResults = () => {
    setWalletResult(null);
    setDomainResult(null);
    setTextResult(null);
  };

  const executeCheck = async (nextInput: string, nextKwargs: CheckKwargs, nextTab: ActiveTab = activeTab) => {
    const trimmed = nextInput.trim();
    if (!trimmed) {
      setError(
        nextTab === 'verify'
          ? 'Paste a Bitcoin, Ethereum, or Litecoin wallet address.'
          : 'Paste a wallet address, suspicious link, email, or what someone is telling you.',
      );
      clearResults();
      return;
    }

    setLoading(true);
    setError(null);
    clearResults();

    const shareUrl = buildShareUrl(nextTab, trimmed, nextKwargs);
    window.history.replaceState({}, '', shareUrl);

    if (nextTab === 'verify') {
      const out = await runWalletCheck(trimmed, nextKwargs);
      setLoading(false);
      if (out.error) setError(out.error);
      else if (out.result) setWalletResult(out.result);
      return;
    }

    // Universal "Am I Being Pwned?" routing
    const classified = classifyInput(trimmed);
    if (classified.kind === 'wallet' && classified.walletAddress) {
      const mergedKwargs: CheckKwargs = {
        ...nextKwargs,
        situation:
          nextKwargs.situation ||
          (trimmed !== classified.walletAddress ? trimmed : undefined),
      };
      const out = await runWalletCheck(classified.walletAddress, mergedKwargs);
      setLoading(false);
      if (out.error) setError(out.error);
      else if (out.result) setWalletResult(out.result);
      return;
    }

    if (classified.kind === 'domain' && classified.domainInfo) {
      const res = await runDomainCheck(trimmed, classified.domainInfo.domain, classified.domainInfo.email);
      setLoading(false);
      setDomainResult(res);
      return;
    }

    const res = runTextScamCheck(trimmed);
    setLoading(false);
    setTextResult(res);
  };

  useEffect(() => {
    if (initial.input.trim() && initial.tab !== 'playbook') {
      void executeCheck(initial.input, initial.kwargs, initial.tab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchTab = (nextTab: ActiveTab) => {
    setActiveTab(nextTab);
    setError(null);
    const shareUrl = buildShareUrl(nextTab, input, kwargs);
    window.history.replaceState({}, '', shareUrl);
  };

  const handleCopyShareLink = async () => {
    const shareUrl = buildShareUrl(activeTab, input, kwargs);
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
    if (walletResult && input.trim()) {
      void executeCheck(input, next, activeTab);
    }
  };

  const hasAnyResult = Boolean(walletResult || domainResult || textResult);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/40">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-extrabold tracking-tight text-white">Am I Being Pwned?</div>
              <div className="text-[11px] text-slate-400">Present-tense scam &amp; wallet check · Zero login · Zero tracking</div>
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
            className="inline-flex flex-wrap justify-center gap-1 rounded-full border border-slate-800 bg-slate-900/90 p-1 shadow-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'scam'}
              onClick={() => switchTab('scam')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition sm:px-5 sm:text-sm ${
                activeTab === 'scam'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ShieldAlert className="h-4 w-4" />
              Am I Being Pwned?
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'verify'}
              onClick={() => switchTab('verify')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition sm:px-5 sm:text-sm ${
                activeTab === 'verify'
                  ? 'bg-sky-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ScanSearch className="h-4 w-4" />
              Wallet Verify
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'playbook'}
              onClick={() => switchTab('playbook')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition sm:px-5 sm:text-sm ${
                activeTab === 'playbook'
                  ? 'bg-rose-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              Scam Playbook
            </button>
          </div>
        </div>

        {/* Hero Heading */}
        <div className="mb-6 text-center">
          {activeTab === 'scam' ? (
            <>
              <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
                Am I being pwned?
              </h1>
              <p className="mx-auto mt-2.5 max-w-xl text-sm text-slate-400 sm:text-base">
                Paste a <strong className="text-slate-200">wallet, link, email, or what they&apos;re telling you</strong>. Get a
                straight answer in 3 seconds — before you send money or hand over your account.
              </p>
            </>
          ) : activeTab === 'verify' ? (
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
                Comprehensive Scam Playbook
              </h1>
              <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">
                Real-world scam scripts across crypto, banks, texts, tech support, and AI — boiled down to the hook, the
                trick, and the 100% proof.
              </p>
            </>
          )}
        </div>

        {/* Tab 3: Scam Playbook */}
        {activeTab === 'playbook' ? (
          <ScamPlaybookView
            onTestExample={(exampleText) => {
              setInput(exampleText);
              setActiveTab('scam');
              void executeCheck(exampleText, DEFAULT_KWARGS, 'scam');
            }}
          />
        ) : (
          <>
            {/* Search & Context Card */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void executeCheck(input, kwargs, activeTab);
              }}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-xl sm:p-5"
            >
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={
                      activeTab === 'verify'
                        ? 'Paste wallet address (1..., bc1q..., 0x..., M..., ltc1...)'
                        : 'Paste a wallet, suspicious link, email, or what they told you...'
                    }
                    spellCheck={false}
                    autoComplete="off"
                    className={`w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pr-4 pl-11 text-sm text-slate-100 placeholder-slate-500 focus:outline-none ${
                      activeTab === 'verify'
                        ? 'font-mono focus:border-sky-400'
                        : 'focus:border-amber-400'
                    }`}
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
                  {loading ? 'Checking...' : activeTab === 'verify' ? 'Inspect Wallet' : 'Check Now'}
                </button>
              </div>

              {activeTab === 'verify' && walletResult && (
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

              {/* Compact scam context pills (Tab 1: Am I Being Pwned?) */}
              {activeTab === 'scam' && (
                <div className="mt-4 space-y-3">
                  <div>
                    <div className="mb-1.5 text-xs font-semibold text-slate-400">Who is asking? <span className="font-normal text-slate-500">(optional)</span></div>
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
                    <div className="mb-1.5 text-xs font-semibold text-slate-400">Why? <span className="font-normal text-slate-500">(optional)</span></div>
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
                      {showAdvanced ? 'Less details' : '+ More details (call, amount, compare address)'}
                    </button>

                    {hasAnyResult && (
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
            {!hasAnyResult && !loading && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
                <span className="text-slate-500">Try:</span>
                {activeTab === 'verify'
                  ? VERIFY_DEMOS.map((demo) => (
                      <button
                        key={demo.label}
                        type="button"
                        onClick={() => {
                          setInput(demo.address);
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
                          const nextKwargs: CheckKwargs = { ...DEFAULT_KWARGS, ...(demo.kwargs ?? {}) };
                          setInput(demo.input);
                          setKwargs(nextKwargs);
                          if (demo.kwargs?.situation || (demo.kwargs?.contactChannel && demo.kwargs.contactChannel !== 'unspecified')) {
                            setShowAdvanced(true);
                          } else {
                            setShowAdvanced(false);
                          }
                          void executeCheck(demo.input, nextKwargs, 'scam');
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
                  Checking public ledgers, domain records &amp; scam scripts...
                </div>
                <div className="mt-1 text-xs text-slate-500">Direct from your browser — nothing logged.</div>
              </div>
            )}

            {!loading && (
              <div className="mt-6 space-y-5">
                {activeTab === 'verify' && walletResult && (
                  <WalletProfile result={walletResult} onSwitchToScam={() => switchTab('scam')} />
                )}

                {activeTab === 'scam' && walletResult && (
                  <>
                    <ScamVerdictCard result={walletResult} onViewFullData={() => switchTab('verify')} />
                    <AskPanel key={walletResult.detected.raw + walletResult.verdict} result={walletResult} />
                  </>
                )}

                {activeTab === 'scam' && domainResult && <DomainVerdictCard result={domainResult} />}

                {activeTab === 'scam' && textResult && (
                  <TextVerdictCard result={textResult} onBrowsePlaybook={() => switchTab('playbook')} />
                )}
              </div>
            )}
          </>
        )}
      </main>

      <footer className="mt-14 border-t border-slate-900 py-6 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-4xl px-4">
          Am I Being Pwned? · Open-source, search-only, zero login, zero tracking. Never connect a wallet or share a 2FA code.
        </div>
      </footer>

      {showVerifyModal && (
        <VerifyDomainModal
          initialAddress={input}
          onClose={() => setShowVerifyModal(false)}
        />
      )}
    </div>
  );
}
