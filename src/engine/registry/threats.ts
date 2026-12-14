import threatsRaw from '../data/threats.json';
import type { Chain, ThreatEntry } from '../types';

const THREATS: ThreatEntry[] = (threatsRaw as ThreatEntry[]).filter(
  (t) => t.name !== 'Placeholder',
);

const BY_KEY = new Map<string, ThreatEntry>();
for (const entry of THREATS) {
  BY_KEY.set(`${entry.chain}:${entry.address}`, entry);
  BY_KEY.set(`${entry.chain}:${entry.address.toLowerCase()}`, entry);
}

export function lookupThreat(chain: Chain, address: string): ThreatEntry | null {
  return (
    BY_KEY.get(`${chain}:${address}`) ??
    BY_KEY.get(`${chain}:${address.toLowerCase()}`) ??
    null
  );
}
