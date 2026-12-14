import { useState } from 'react';
import { Bot, Send, Settings2 } from 'lucide-react';
import {
  askGroundedAI,
  QUICK_QUESTIONS,
  type AIProviderConfig,
  type AIProviderKind,
} from '../engine/ai/explainer';
import type { CheckResult } from '../engine/types';

interface Props {
  result: CheckResult;
}

interface QAEntry {
  question: string;
  answer: string;
  providerUsed: AIProviderKind;
  fallbackNote?: string;
}

export function AskPanel({ result }: Props) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<QAEntry[]>([]);
  const [showConfig, setShowConfig] = useState(false);

  const [provider, setProvider] = useState<AIProviderKind>(
    () => (sessionStorage.getItem('wc_ai_provider') as AIProviderKind) || 'deterministic',
  );
  const [apiKey, setApiKey] = useState(() => sessionStorage.getItem('wc_ai_key') || '');
  const [proxyUrl, setProxyUrl] = useState(() => sessionStorage.getItem('wc_ai_proxy') || '');

  const saveConfig = (nextProvider: AIProviderKind, nextKey: string, nextProxy: string) => {
    setProvider(nextProvider);
    setApiKey(nextKey);
    setProxyUrl(nextProxy);
    sessionStorage.setItem('wc_ai_provider', nextProvider);
    sessionStorage.setItem('wc_ai_key', nextKey);
    sessionStorage.setItem('wc_ai_proxy', nextProxy);
  };

  const handleAsk = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setQuestion('');
    const config: AIProviderConfig = {
      provider,
      apiKey: apiKey.trim() || undefined,
      proxyUrl: proxyUrl.trim() || undefined,
    };
    const res = await askGroundedAI(result, trimmed, config);
    setHistory((prev) => [{ question: trimmed, ...res }, ...prev]);
    setLoading(false);
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-sky-400" />
          <h3 className="text-sm font-bold tracking-wider text-slate-300 uppercase">
            Ask about this address or situation
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setShowConfig((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-300 transition hover:border-slate-500"
        >
          <Settings2 className="h-3.5 w-3.5" />
          Model: {provider === 'deterministic' ? 'Built-in Facts Engine' : provider}
        </button>
      </div>

      <p className="mb-4 text-xs text-slate-400">
        Strictly grounded in the verified facts above — never guesses wallet ownership. Tap a question or describe what someone is telling you.
      </p>

      {showConfig && (
        <div className="mb-4 space-y-3 rounded-xl border border-slate-700 bg-slate-950/70 p-4 text-xs">
          <div className="font-semibold text-slate-200">AI Explainer Provider (session-only, never stored on disk)</div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['deterministic', 'Built-in Deterministic (Free, Default)'],
                ['gemini', 'Gemini 2.5 Flash (BYOK)'],
                ['openai', 'OpenAI GPT-4o-mini (BYOK)'],
                ['custom_proxy', 'Custom Model / s1 Proxy URL'],
              ] as Array<[AIProviderKind, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => saveConfig(id, apiKey, proxyUrl)}
                className={`rounded-lg border px-2.5 py-1.5 transition ${
                  provider === id
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {(provider === 'gemini' || provider === 'openai') && (
            <input
              type="password"
              value={apiKey}
              onChange={(e) => saveConfig(provider, e.target.value, proxyUrl)}
              placeholder={`Paste ${provider === 'gemini' ? 'Gemini' : 'OpenAI'} API key (kept in sessionStorage only)`}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          )}
          {provider === 'custom_proxy' && (
            <input
              type="url"
              value={proxyUrl}
              onChange={(e) => saveConfig(provider, apiKey, e.target.value)}
              placeholder="https://your-worker.workers.dev/explain (POST { systemPrompt, verifiedFacts, question })"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          )}
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q.id}
            type="button"
            disabled={loading}
            onClick={() => handleAsk(q.label)}
            className="rounded-full border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs text-slate-200 transition hover:border-sky-500/60 hover:bg-slate-800 disabled:opacity-50"
          >
            {q.label}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAsk(question);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder='e.g. "They called from Coinbase support and asked me to move BTC to a Vault..."'
          className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          Ask
        </button>
      </form>

      {history.length > 0 && (
        <div className="mt-4 space-y-3">
          {history.map((item, idx) => (
            <div key={idx} className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-sm">
              <div className="mb-1.5 text-xs font-semibold text-sky-300">Q: {item.question}</div>
              <p className="whitespace-pre-line leading-relaxed text-slate-100">{item.answer}</p>
              {item.fallbackNote && <p className="mt-2 text-xs text-amber-400">{item.fallbackNote}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
