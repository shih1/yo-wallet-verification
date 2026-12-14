import { fetchOnChainFacts } from './chains';
import { detectAddress, detectAddressPoisoning } from './detect';
import { lookupKnownEntity } from './registry/entities';
import { lookupThreat } from './registry/threats';
import type { CheckKwargs, CheckResult } from './types';
import { buildVerdict } from './verdict';

export const DEFAULT_KWARGS: CheckKwargs = {
  claimed: 'any',
  reason: 'unspecified',
  contactChannel: 'unspecified',
};

export async function runWalletCheck(
  rawAddress: string,
  partialKwargs: Partial<CheckKwargs> = {},
): Promise<{ result?: CheckResult; error?: string }> {
  const detected = detectAddress(rawAddress);
  if (!detected) {
    return {
      error:
        'Unrecognized wallet address format. Supported chains: Bitcoin (1..., 3..., bc1q..., bc1p...), Ethereum/EVM (0x...), and Litecoin (L..., M..., ltc1...).',
    };
  }

  const kwargs: CheckKwargs = {
    ...DEFAULT_KWARGS,
    ...partialKwargs,
  };

  const entityMatch = lookupKnownEntity(detected.chain, detected.raw);
  const threatMatch = lookupThreat(detected.chain, detected.raw);
  const poisoning = detectAddressPoisoning(detected.raw, kwargs.compareTo);
  const onChain = await fetchOnChainFacts(detected.chain, detected.raw);

  const result = buildVerdict({
    detected,
    kwargs,
    entityMatch,
    threatMatch,
    onChain,
    poisoning,
  });

  return { result };
}
