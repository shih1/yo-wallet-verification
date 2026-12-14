import { useState } from 'react';
import { CheckCircle2, Globe, X, XCircle } from 'lucide-react';
import { verifyDomainWallet } from '../engine/verifyDomain';
import type { DomainVerifyResult } from '../engine/types';

interface Props {
  initialAddress?: string;
  onClose: () => void;
}

const SAMPLE_JSON = `{
  "entity": "Example Exchange",
  "wallets": [
    {
      "chain": "BTC",
      "address": "bc1q...",
      "label": "Official Public Hot Wallet"
    }
  ]
}`;

export function VerifyDomainModal({ initialAddress = '', onClose }: Props) {
  const [domain, setDomain] = useState('');
  const [address, setAddress] = useState(initialAddress);
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState<DomainVerifyResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domain.trim() || !address.trim()) return;
    setLoading(true);
    const out = await verifyDomainWallet(domain, address);
    setRes(out);
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-emerald-400" />
            <h2 className="text-lg font-bold text-slate-100">Open Domain Wallet Verification</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 text-xs leading-relaxed text-slate-300">
          Any exchange, business, or creator can cryptographically prove official public wallets by hosting{' '}
          <code className="rounded bg-slate-800 px-1.5 py-0.5 text-emerald-300">
            https://&lt;domain&gt;/.well-known/wallets.json
          </code>{' '}
          with <code className="rounded bg-slate-800 px-1 py-0.5 text-slate-200">Access-Control-Allow-Origin: *</code>.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Organization Domain</label>
            <input
              type="text"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="coinbase.com"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Wallet Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="0x... / bc1q... / 1..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 font-mono text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !domain.trim() || !address.trim()}
            className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {loading ? 'Checking /.well-known/wallets.json...' : 'Verify Against Domain'}
          </button>
        </form>

        {res && (
          <div
            className={`mt-4 rounded-xl border p-3.5 text-xs ${
              res.verified
                ? 'border-emerald-500/50 bg-emerald-950/60 text-emerald-100'
                : 'border-amber-500/40 bg-amber-950/40 text-amber-100'
            }`}
          >
            <div className="flex items-start gap-2">
              {res.verified ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              )}
              <div>
                {res.verified ? (
                  <>
                    <div className="font-bold">Domain-Verified by {res.entityName}</div>
                    <div>
                      Matched label: {res.matchedLabel} via {res.url}
                    </div>
                  </>
                ) : (
                  <div>{res.error}</div>
                )}
              </div>
            </div>
          </div>
        )}

        <details className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-400">
          <summary className="cursor-pointer font-medium text-slate-300">
            How organizations publish /.well-known/wallets.json
          </summary>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-black/50 p-2.5 font-mono text-[11px] text-emerald-300">
            {SAMPLE_JSON}
          </pre>
        </details>
      </div>
    </div>
  );
}
