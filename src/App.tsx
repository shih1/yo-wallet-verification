import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Link2,
  Loader2,
  ScanSearch,
  ShieldAlert,
  SlidersHorizontal,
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
import { SCAM_PLAYBOOK } from './engine/data/scams';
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
    label: 'Fake Coinbase Vault',
    input: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
    kwargs: {
      claimed: 'coinbase',
      reason: 'support_vault',
      contactChannel: 'google_meet',
      situation: 'Caller said they are Coinbase support and asked me to move BTC into a Coinbase Vault.',
    },
  },
  {
    label: 'Fake USPS Link',
    input: 'usps-track-redelivery.top',
  },
  {
    label: 'Bank 2FA Call',
    input: 'Chase fraud department called and asked me to read back the 6-digit code to cancel a charge.',
  },
  {
    label: 'Real Coinbase Wallet',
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
  const [contextPinned, setContextPinned] = useState(
    Boolean(
      initial.kwargs.claimed !== 'any' ||
        initial.kwargs.reason !== 'unspecified' ||
        initial.kwargs.contactChannel !== 'unspecified' ||
        initial.kwargs.amountUsd ||
        initial.kwargs.situation ||
        initial.kwargs.compareTo,
    ),
  );
  const [contextHovered, setContextHovered] = useState(false);
  const [contextFocused, setContextFocused] = useState(false);
  const hoverCloseTimer = useRef<number | null>(null);
  const showContext = contextPinned || contextHovered || contextFocused;

  const openContextHover = () => {
    if (hoverCloseTimer.current) {
      window.clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = null;
    }
    setContextHovered(true);
  };

  const scheduleCloseContextHover = () => {
    if (hoverCloseTimer.current) window.clearTimeout(hoverCloseTimer.current);
    hoverCloseTimer.current = window.setTimeout(() => {
      setContextHovered(false);
    }, 180);
  };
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
          ? 'Enter a Bitcoin, Ethereum, or Litecoin wallet address.'
          : 'Enter a wallet address, suspicious link, email, or what someone is telling you.',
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
    <div className="flex min-h-screen flex-col">
      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#1D314A]/60 bg-[#0B131E]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => {
              switchTab('scam');
              clearResults();
              setInput('');
              window.history.replaceState({}, '', window.location.pathname);
            }}
            className="flex items-center gap-2.5 text-left transition hover:opacity-90"
          >
            <span className="rounded-lg border border-[#3A9BDC]/40 bg-[#3A9BDC]/15 px-2.5 py-0.5 font-mono text-sm font-bold tracking-wider text-[#6BC1FA]">
              *_*
            </span>
            <span className="text-base font-extrabold italic tracking-tight text-white">
              am i being pwned?
            </span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-12 pb-16 sm:px-6 sm:pt-16">
        {/* Iconic HIBP Centered Wordmark Hero */}
        <div className="text-center">
          <h1 className="hibp-wordmark text-4xl font-extrabold italic tracking-tight sm:text-6xl">
            {activeTab === 'verify'
              ? 'wallet verify'
              : activeTab === 'playbook'
                ? 'scam playbook'
                : 'am i being pwned?'}
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[#95AFC9] sm:text-base">
            {activeTab === 'verify'
              ? 'Inspect live public balance, tokens, labels, counterparties, and recent transactions for BTC, ETH, and LTC.'
              : activeTab === 'playbook'
                ? 'Comprehensive plain-English log of active scams — crypto, banks, texts, tech support, and AI.'
                : 'Check if a wallet, suspicious link, email, or caller script is trying to pwn you right now.'}
          </p>
        </div>

        {/* Top Pill Mode Switcher */}
        <div className="mt-7 flex justify-center">
          <div
            role="tablist"
            aria-label="Mode"
            className="inline-flex flex-wrap justify-center gap-1 rounded-full border border-[#1E334D] bg-[#0F1A2A] p-1 shadow-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'scam'}
              onClick={() => switchTab('scam')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition sm:px-5 sm:text-sm ${
                activeTab === 'scam'
                  ? 'bg-[#3A9BDC] text-[#07111C] shadow'
                  : 'text-[#95AFC9] hover:text-white'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Am I Being Pwned?
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'verify'}
              onClick={() => switchTab('verify')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition sm:px-5 sm:text-sm ${
                activeTab === 'verify'
                  ? 'bg-[#3A9BDC] text-[#07111C] shadow'
                  : 'text-[#95AFC9] hover:text-white'
              }`}
            >
              <ScanSearch className="h-3.5 w-3.5" />
              Wallet Verify
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'playbook'}
              onClick={() => switchTab('playbook')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition sm:px-5 sm:text-sm ${
                activeTab === 'playbook'
                  ? 'bg-[#3A9BDC] text-[#07111C] shadow'
                  : 'text-[#95AFC9] hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Scam Playbook
            </button>
          </div>
        </div>

        {/* Tab 3: Scam Playbook */}
        {activeTab === 'playbook' ? (
          <div className="mt-8">
            <ScamPlaybookView
              onTestExample={(exampleText) => {
                setInput(exampleText);
                setActiveTab('scam');
                void executeCheck(exampleText, DEFAULT_KWARGS, 'scam');
              }}
            />
          </div>
        ) : (
          <>
            {/* Signature HIBP Fused Search Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void executeCheck(input, kwargs, activeTab);
              }}
              className="mx-auto mt-7 max-w-2xl"
            >
              <div className="flex overflow-hidden rounded-xl border border-[#253E5E] bg-[#101C2E] p-1.5 shadow-[0_8px_30px_rgba(0,0,0,0.45)] transition focus-within:border-[#52B2F2] focus-within:ring-2 focus-within:ring-[#3A9BDC]/30">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    activeTab === 'verify'
                      ? 'wallet address (1..., bc1q..., 0x..., M..., ltc1...)'
                      : 'wallet address, link, email, or what they told you'
                  }
                  spellCheck={false}
                  autoComplete="off"
                  className={`min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-white placeholder-[#6884A3] focus:outline-none sm:text-base ${
                    activeTab === 'verify' ? 'font-mono' : ''
                  }`}
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="hibp-btn inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-bold text-[#061320] shadow transition disabled:opacity-60 sm:px-7"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {loading ? 'Checking...' : activeTab === 'verify' ? 'Verify' : 'Check'}
                </button>
              </div>

              {/* Hover-to-open animated Context Zone (keeps HIBP hero super clean by default) */}
              {activeTab === 'scam' ? (
                <div
                  onMouseEnter={openContextHover}
                  onMouseLeave={scheduleCloseContextHover}
                  onFocus={() => setContextFocused(true)}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      setContextFocused(false);
                    }
                  }}
                >
                  <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setContextPinned((v) => !v)}
                      className={`group inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium backdrop-blur transition-all duration-200 ${
                        showContext
                          ? 'border-[#52B2F2]/80 bg-[#3A9BDC]/20 text-white shadow-[0_0_16px_rgba(58,155,220,0.22)]'
                          : 'border-[#203550] bg-[#0F1B2B]/80 text-[#9EB7D1] hover:border-[#52B2F2]/60 hover:bg-[#132236] hover:text-white'
                      }`}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#52B2F2]" />
                      <span>Add details</span>
                      {(kwargs.claimed !== 'any' ||
                        kwargs.reason !== 'unspecified' ||
                        kwargs.contactChannel !== 'unspecified' ||
                        Boolean(kwargs.amountUsd) ||
                        Boolean(kwargs.compareTo?.trim())) && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#52B2F2]" />
                      )}
                      <ChevronDown
                        className={`h-3.5 w-3.5 text-[#6E8DAC] transition-transform duration-300 group-hover:text-[#52B2F2] ${
                          showContext ? 'rotate-180 text-[#52B2F2]' : ''
                        }`}
                      />
                    </button>

                    {hasAnyResult && (
                      <button
                        type="button"
                        onClick={handleCopyShareLink}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#203550] bg-[#0F1B2B]/80 px-3.5 py-1.5 text-xs font-medium text-[#C7DDF4] transition hover:border-[#52B2F2]/60 hover:text-white"
                      >
                        {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5" />}
                        {copiedLink ? 'Link copied' : 'Share'}
                      </button>
                    )}
                  </div>

                  {/* Animated Grid Accordion Drawer */}
                  <div
                    className={`grid transition-all duration-300 ease-out ${
                      showContext
                        ? 'mt-3 grid-rows-[1fr] opacity-100 translate-y-0'
                        : 'mt-0 grid-rows-[0fr] opacity-0 -translate-y-1 pointer-events-none'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="space-y-3 rounded-xl border border-[#1E334D] bg-[#0F1B2B]/95 p-4 text-left shadow-xl">
                        <div>
                          <div className="mb-1.5 text-[11px] font-semibold tracking-wide text-[#85A2C0] uppercase">
                            Who is asking?
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {CLAIMED_OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                  setContextPinned(true);
                                  updateKwarg('claimed', opt.value);
                                }}
                                className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                                  kwargs.claimed === opt.value
                                    ? 'border-[#52B2F2] bg-[#3A9BDC]/20 text-white'
                                    : 'border-[#223854] bg-[#0B1421] text-[#9EB7D1] hover:border-[#3A9BDC]/60'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="mb-1.5 text-[11px] font-semibold tracking-wide text-[#85A2C0] uppercase">
                            Why?
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {REASON_OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                  setContextPinned(true);
                                  updateKwarg('reason', opt.value);
                                }}
                                className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                                  kwargs.reason === opt.value
                                    ? opt.value === 'support_vault' || opt.value === 'recovery_fee'
                                      ? 'border-red-400 bg-red-500/20 text-red-200'
                                      : 'border-[#52B2F2] bg-[#3A9BDC]/20 text-white'
                                    : 'border-[#223854] bg-[#0B1421] text-[#9EB7D1] hover:border-[#3A9BDC]/60'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] text-[#85A2C0]">How did they reach you?</label>
                            <select
                              value={kwargs.contactChannel}
                              onChange={(e) => {
                                setContextPinned(true);
                                updateKwarg('contactChannel', e.target.value as ContactChannel);
                              }}
                              className="w-full rounded-lg border border-[#223854] bg-[#0B1421] px-3 py-1.5 text-xs text-white focus:border-[#52B2F2] focus:outline-none"
                            >
                              {CHANNEL_OPTIONS.map((c) => (
                                <option key={c.value} value={c.value}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] text-[#85A2C0]">Amount (USD)</label>
                            <input
                              type="number"
                              min={0}
                              value={kwargs.amountUsd ?? ''}
                              onChange={(e) => {
                                setContextPinned(true);
                                updateKwarg('amountUsd', e.target.value ? Number(e.target.value) : undefined);
                              }}
                              placeholder="e.g. 5000"
                              className="w-full rounded-lg border border-[#223854] bg-[#0B1421] px-3 py-1.5 text-xs text-white placeholder-[#5C7794] focus:border-[#52B2F2] focus:outline-none"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-[11px] text-[#85A2C0]">
                              Compare to a saved address (catches fake lookalikes)
                            </label>
                            <input
                              type="text"
                              value={kwargs.compareTo ?? ''}
                              onChange={(e) => {
                                setContextPinned(true);
                                setKwargs((prev) => ({ ...prev, compareTo: e.target.value }));
                              }}
                              placeholder="Optional address you meant to send to"
                              className="w-full rounded-lg border border-[#223854] bg-[#0B1421] px-3 py-1.5 font-mono text-xs text-white placeholder-[#5C7794] focus:border-[#52B2F2] focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#7F9BB8]">
                  <span>100% browser-side lookup — zero login, zero logging.</span>
                  {hasAnyResult && (
                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#223955] bg-[#101C2E] px-2.5 py-1 text-xs text-[#C7DDF4] transition hover:border-[#3A9BDC] hover:text-white"
                    >
                      {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5" />}
                      {copiedLink ? 'Link copied' : 'Copy share link'}
                    </button>
                  )}
                </div>
              )}

              {/* Subtle 1-click examples */}
              {!hasAnyResult && !loading && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-xs">
                  <span className="text-[#6884A3]">Try:</span>
                  {activeTab === 'verify'
                    ? VERIFY_DEMOS.map((demo) => (
                        <button
                          key={demo.label}
                          type="button"
                          onClick={() => {
                            setInput(demo.address);
                            void executeCheck(demo.address, kwargs, 'verify');
                          }}
                          className="rounded-full border border-[#1E334D] bg-[#0F1B2B] px-3 py-1 text-[#A7C2DD] transition hover:border-[#52B2F2]/60 hover:text-white"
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
                            setContextPinned(Boolean(demo.kwargs?.situation || demo.kwargs?.claimed));
                            void executeCheck(demo.input, nextKwargs, 'scam');
                          }}
                          className="rounded-full border border-[#1E334D] bg-[#0F1B2B] px-3 py-1 text-[#A7C2DD] transition hover:border-[#52B2F2]/60 hover:text-white"
                        >
                          {demo.label}
                        </button>
                      ))}
                </div>
              )}
            </form>

            {error && (
              <div className="mx-auto mt-6 max-w-2xl rounded-xl border border-[#9B2C38] bg-[#45141B]/80 p-4 text-sm text-red-100">
                {error}
              </div>
            )}

            {loading && (
              <div className="mx-auto mt-8 max-w-2xl rounded-2xl border border-[#1E334D] bg-[#0F1B2B]/80 p-8 text-center">
                <Loader2 className="mx-auto mb-3 h-7 w-7 animate-spin text-[#52B2F2]" />
                <div className="text-sm font-semibold text-white">
                  Checking public ledgers, domain records &amp; scam scripts...
                </div>
                <div className="mt-1 text-xs text-[#7F9BB8]">Direct from your browser — nothing logged.</div>
              </div>
            )}

            {/* Results Section */}
            {!loading && hasAnyResult && (
              <div className="mt-8 space-y-5">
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

            {/* Iconic HIBP Stats Strip + Active Scams Grid (shown on idle homepage) */}
            {!loading && !hasAnyResult && (
              <>
                <section className="mx-auto mt-14 grid max-w-3xl grid-cols-3 divide-x divide-[#1E334D] rounded-2xl border border-[#1D314A] bg-[#0F1B2B]/70 py-5 text-center">
                  <div className="px-2">
                    <div className="text-2xl font-extrabold text-white sm:text-3xl">3</div>
                    <div className="mt-0.5 text-[11px] font-medium text-[#85A2C0] sm:text-xs">
                      Live Blockchains
                    </div>
                  </div>
                  <div className="px-2">
                    <div className="text-2xl font-extrabold text-white sm:text-3xl">{SCAM_PLAYBOOK.length}</div>
                    <div className="mt-0.5 text-[11px] font-medium text-[#85A2C0] sm:text-xs">
                      Scam Playbooks
                    </div>
                  </div>
                  <div className="px-2">
                    <div className="text-2xl font-extrabold text-[#52B2F2] sm:text-3xl">0</div>
                    <div className="mt-0.5 text-[11px] font-medium text-[#85A2C0] sm:text-xs">
                      Searches Logged
                    </div>
                  </div>
                </section>

                <section className="mx-auto mt-12 max-w-3xl">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-xs font-bold tracking-wider text-[#85A2C0] uppercase">
                      Most Active Scam Scripts
                    </h2>
                    <button
                      type="button"
                      onClick={() => switchTab('playbook')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#52B2F2] transition hover:text-white"
                    >
                      View all {SCAM_PLAYBOOK.length}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {SCAM_PLAYBOOK.slice(0, 6).map((scam) => (
                      <button
                        key={scam.id}
                        type="button"
                        onClick={() => {
                          setInput(scam.exampleText);
                          setActiveTab('scam');
                          void executeCheck(scam.exampleText, DEFAULT_KWARGS, 'scam');
                        }}
                        className="group rounded-xl border border-[#1D314A] bg-[#0F1B2B]/80 p-4 text-left transition hover:border-[#3A9BDC]/70 hover:bg-[#132236]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded bg-[#3A9BDC]/15 px-2 py-0.5 text-[10px] font-bold text-[#6BC1FA] uppercase">
                            {scam.categoryLabel}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#5D7B9B] transition group-hover:translate-x-0.5 group-hover:text-[#6BC1FA]" />
                        </div>
                        <div className="mt-2 text-sm font-bold text-white">{scam.title}</div>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#8CA6C2]">
                          {scam.proof}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-[#1A2D45] bg-[#091019] py-6 text-center text-xs text-[#6B87A5]">
        <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-2 px-4 sm:flex-row">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-[#52B2F2]">*_*</span>
            <span className="font-bold italic text-[#C7DDF4]">am i being pwned?</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span>Browser-only · Zero login · Zero tracking</span>
            <span className="text-[#263F5E]">·</span>
            <button
              type="button"
              onClick={() => setShowVerifyModal(true)}
              className="text-[#7FA6CC] underline-offset-2 transition hover:text-white hover:underline"
            >
              Verify a domain
            </button>
          </div>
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
