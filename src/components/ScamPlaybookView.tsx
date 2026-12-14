import { useState } from 'react';
import { BookOpen, Search, ShieldAlert } from 'lucide-react';
import { SCAM_CATEGORIES, SCAM_PLAYBOOK, type ScamCategory } from '../engine/data/scams';

interface Props {
  onTestExample: (exampleText: string) => void;
}

export function ScamPlaybookView({ onTestExample }: Props) {
  const [category, setCategory] = useState<'all' | ScamCategory>('all');
  const [query, setQuery] = useState('');

  const filtered = SCAM_PLAYBOOK.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.hook.toLowerCase().includes(q) ||
      item.trick.toLowerCase().includes(q) ||
      item.proof.toLowerCase().includes(q) ||
      item.categoryLabel.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Search & Filter Bar */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-xl">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search scams (e.g. Coinbase, Zelle, USPS, AnyDesk, 2FA, jury duty, WhatsApp...)"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pr-4 pl-10 text-sm text-slate-100 placeholder-slate-500 focus:border-rose-400 focus:outline-none"
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {SCAM_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                category === cat.id
                  ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Playbook Cards */}
      <div className="grid grid-cols-1 gap-4">
        {filtered.map((scam) => (
          <article
            key={scam.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 transition hover:border-slate-700"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-200">
                    {scam.categoryLabel}
                  </span>
                  {scam.severity === 'critical' && (
                    <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-300 uppercase">
                      High Loss Risk
                    </span>
                  )}
                </div>
                <h3 className="mt-1.5 text-base font-bold text-white">{scam.title}</h3>
              </div>

              <button
                type="button"
                onClick={() => onTestExample(scam.exampleText)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-amber-400/50 hover:text-amber-200"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Test script
              </button>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <div>
                  <span className="font-bold text-slate-400 uppercase">The Hook: </span>
                  <span className="text-slate-200">{scam.hook}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-400 uppercase">The Trick: </span>
                  <span className="text-slate-200">{scam.trick}</span>
                </div>
                <div>
                  <span className="font-bold text-rose-300 uppercase">100% Proof: </span>
                  <span className="font-medium text-rose-100">{scam.proof}</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <div className="mb-1.5 font-bold text-emerald-300 uppercase">Do this right now</div>
                <ul className="space-y-1 text-slate-200">
                  {scam.actions.map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        ))}

        {filtered.length === 0 && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
            <BookOpen className="mx-auto mb-2 h-6 w-6 text-slate-600" />
            No scam scripts matched &ldquo;{query}&rdquo;. Try searching &ldquo;bank&rdquo;, &ldquo;USPS&rdquo;, &ldquo;Zelle&rdquo;, or &ldquo;Coinbase&rdquo;.
          </div>
        )}
      </div>
    </div>
  );
}
