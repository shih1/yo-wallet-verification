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
      <div className="rounded-2xl border border-[#1D314A] bg-[#0F1B2B]/85 p-4 shadow-xl">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6884A3]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search scams (e.g. Coinbase, Zelle, USPS, AnyDesk, 2FA, jury duty, WhatsApp...)"
            className="w-full rounded-xl border border-[#223955] bg-[#0B131E] py-2.5 pr-4 pl-10 text-sm text-white placeholder-[#6884A3] focus:border-[#52B2F2] focus:outline-none"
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
                  ? 'border-[#52B2F2] bg-[#3A9BDC]/20 text-white'
                  : 'border-[#223955] bg-[#0B131E] text-[#9BB4CE] hover:border-[#3A9BDC]/60 hover:text-white'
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
            className="rounded-2xl border border-[#1D314A] bg-[#0F1B2B]/85 p-5 transition hover:border-[#3A9BDC]/60"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-[#3A9BDC]/40 bg-[#3A9BDC]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#6BC1FA]">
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
                className="inline-flex items-center gap-1 rounded-lg border border-[#243C5A] bg-[#132236] px-2.5 py-1 text-xs font-medium text-[#C7DDF4] transition hover:border-[#52B2F2] hover:text-white"
              >
                <ShieldAlert className="h-3.5 w-3.5 text-[#52B2F2]" />
                Test script
              </button>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-[#1A2D45] bg-[#0B131E]/80 p-3">
                <div>
                  <span className="font-bold text-[#7F9BB8] uppercase">The Hook: </span>
                  <span className="text-[#DDEAF7]">{scam.hook}</span>
                </div>
                <div>
                  <span className="font-bold text-[#7F9BB8] uppercase">The Trick: </span>
                  <span className="text-[#DDEAF7]">{scam.trick}</span>
                </div>
                <div>
                  <span className="font-bold text-red-300 uppercase">100% Proof: </span>
                  <span className="font-medium text-red-100">{scam.proof}</span>
                </div>
              </div>

              <div className="rounded-xl border border-[#1A2D45] bg-[#0B131E]/80 p-3">
                <div className="mb-1.5 font-bold text-emerald-300 uppercase">Do this right now</div>
                <ul className="space-y-1 text-[#DDEAF7]">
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
          <div className="rounded-2xl border border-[#1D314A] bg-[#0F1B2B]/70 p-8 text-center text-sm text-[#85A2C0]">
            <BookOpen className="mx-auto mb-2 h-6 w-6 text-[#52B2F2]" />
            No scam scripts matched &ldquo;{query}&rdquo;. Try searching &ldquo;bank&rdquo;, &ldquo;USPS&rdquo;, &ldquo;Zelle&rdquo;, or &ldquo;Coinbase&rdquo;.
          </div>
        )}
      </div>
    </div>
  );
}
