import { EXCHANGE_POLICIES } from './registry/entities';
import type {
  CheckKwargs,
  CheckResult,
  ClaimedEntity,
  DetectedAddress,
  KnownEntity,
  OnChainFacts,
  PoisoningCheck,
  ThreatEntry,
  VerdictBullet,
  VerdictTier,
} from './types';

interface ScamPattern {
  regex: RegExp;
  message: string;
}

const SITUATION_SCAM_PATTERNS: ScamPattern[] = [
  {
    regex: /\b(vault|safe\s*wallet|secure\s*wallet|holding\s*period|24[- ]?hour|protective\s*transfer)\b/i,
    message: 'Mentions moving funds into a "Vault" or "Safe Wallet" — exchanges never move assets into a Vault via external on-chain withdrawals.',
  },
  {
    regex: /\b(read\s*back|three\s*words|3\s*words|verification\s*words|security@coinbase|security\s*memo)\b/i,
    message: 'Mentions email verification words or a "security memo" — scammers compromise your personal email to read outgoing messages back to you.',
  },
  {
    regex: /\b(coinbase\s*support|google\s*support|concierge\s*support|binance\s*support|kraken\s*support)\b/i,
    message: 'Claims to be exchange or tech support asking for a crypto transfer — real support teams never ask you to send funds to an external address.',
  },
  {
    regex: /\b(seed\s*phrase|recovery\s*phrase|12\s*words|24\s*words|private\s*key)\b/i,
    message: 'Mentions seed/recovery phrases — never share these with anyone for any reason.',
  },
  {
    regex: /\b(anydesk|teamviewer|screen\s*share|remote\s*desktop|google\s*meet|zoom)\b/i,
    message: 'Involves screen-sharing or a live video call during a crypto transfer — classic high-pressure social engineering tactic.',
  },
  {
    regex: /\b(irs|fbi|police|warrant|arrest|tax\s*fee|unlock\s*fee|recovery\s*fee|release\s*fee)\b/i,
    message: 'Mentions government/law-enforcement threats or upfront "recovery/tax/unlock" fees — 100% scam pattern.',
  },
];

const CLAIMED_LABELS: Record<ClaimedEntity, string> = {
  any: 'Any Entity',
  coinbase: 'Coinbase',
  binance: 'Binance',
  kraken: 'Kraken',
  gemini: 'Gemini',
  support: 'Support / Security Team',
  irs_gov: 'Government / IRS / Police',
  friend: 'Friend / Family',
};

function formatDate(unix?: number): string {
  if (!unix) return 'Never seen on-chain';
  return new Date(unix * 1000).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function buildVerdict(params: {
  detected: DetectedAddress;
  kwargs: CheckKwargs;
  entityMatch: KnownEntity | null;
  threatMatch: ThreatEntry | null;
  onChain: OnChainFacts;
  poisoning: PoisoningCheck;
}): CheckResult {
  const { detected, kwargs, entityMatch, threatMatch, onChain, poisoning } = params;

  const liveEntityTag =
    onChain.publicTags[0] ?? onChain.ensName ?? (onChain.isContract && onChain.contractName ? onChain.contractName : null);

  const scamTriggers: string[] = [];

  if (threatMatch) {
    scamTriggers.push(`Flagged on ${threatMatch.source}: ${threatMatch.name}.`);
  }

  if (poisoning.isSuspiciousLookalike && poisoning.message) {
    scamTriggers.push(poisoning.message);
  }

  if (kwargs.reason === 'support_vault') {
    scamTriggers.push(
      'You indicated this transfer is for "Support / Vault / Protect my account." Legitimate exchanges NEVER ask you to withdraw crypto to an external address to protect it.',
    );
  }

  if (kwargs.reason === 'recovery_fee') {
    scamTriggers.push(
      'Upfront "recovery", "tax", or "unlock" fees paid in crypto are virtually always a secondary advance-fee scam.',
    );
  }

  if (kwargs.claimed === 'irs_gov') {
    scamTriggers.push(
      'Government agencies (IRS, FBI, police) NEVER request cryptocurrency transfers. Hang up immediately.',
    );
  }

  if (kwargs.contactChannel === 'phone_call' || kwargs.contactChannel === 'google_meet') {
    const channelName = kwargs.contactChannel === 'phone_call' ? 'an unsolicited phone call' : 'a Google Meet / video call';
    if (!entityMatch || kwargs.claimed !== 'any' || kwargs.reason !== 'self_transfer') {
      scamTriggers.push(
        `This address was provided over ${channelName}. Real exchanges and support teams never walk you through external crypto withdrawals over a call.`,
      );
    }
  }

  if (kwargs.situation?.trim()) {
    for (const pattern of SITUATION_SCAM_PATTERNS) {
      if (pattern.regex.test(kwargs.situation)) {
        scamTriggers.push(pattern.message);
      }
    }
  }

  // Check if user claimed one entity (e.g., Coinbase) but address belongs to a different known entity
  if (
    entityMatch &&
    kwargs.claimed !== 'any' &&
    kwargs.claimed !== 'support' &&
    kwargs.claimed !== 'friend' &&
    kwargs.claimed !== 'irs_gov' &&
    entityMatch.entitySlug !== kwargs.claimed
  ) {
    scamTriggers.push(
      `Entity mismatch: You checked if this is ${CLAIMED_LABELS[kwargs.claimed]}, but this address actually belongs to ${entityMatch.entity} (${entityMatch.label}).`,
    );
  }

  // Check if token contract (people accidentally lose funds sending directly to USDC/USDT contract)
  if (entityMatch?.category === 'stablecoin_contract') {
    scamTriggers.push(
      `This is the ${entityMatch.label} smart contract — NOT a personal or exchange wallet. Sending crypto directly here can permanently destroy your funds.`,
    );
  }

  const policy = EXCHANGE_POLICIES[kwargs.claimed];
  const policyCallout = policy ? `${policy.title}: ${policy.rule}` : null;

  // Determine Verdict Tier
  let verdict: VerdictTier;
  let headline: string;
  let subheadline: string;

  const claimedName = CLAIMED_LABELS[kwargs.claimed];

  if (scamTriggers.length > 0) {
    verdict = 'DO_NOT_SEND';
    if (threatMatch) {
      headline = 'DO NOT SEND — FLAGGED HIGH-RISK ADDRESS';
      subheadline = `${threatMatch.name}. ${threatMatch.details}`;
    } else if (poisoning.isSuspiciousLookalike) {
      headline = 'DO NOT SEND — POSSIBLE ADDRESS POISONING';
      subheadline =
        'This address mimics the start and end of your reference address but differs in the middle. Do not transfer funds.';
    } else if (kwargs.claimed !== 'any' && !entityMatch) {
      headline = `DO NOT SEND — NOT A VERIFIED ${claimedName.toUpperCase()} ADDRESS`;
      subheadline = `High-confidence scam indicators detected. This ${detected.chain} address is NOT a verified ${claimedName} wallet or Vault. Stop immediately and hang up.`;
    } else {
      headline = 'DO NOT SEND — HIGH SCAM RISK DETECTED';
      subheadline =
        'Your situation matches known crypto impersonation / social engineering patterns. Pause all transfers and verify independently.';
    }
  } else if (entityMatch || liveEntityTag) {
    verdict = 'VERIFIED_ENTITY';
    const label = entityMatch ? `${entityMatch.entity} — ${entityMatch.label}` : liveEntityTag!;
    headline = `VERIFIED PUBLIC ENTITY: ${label}`;
    subheadline = entityMatch
      ? entityMatch.explanation
      : `Publicly tagged on ${onChain.explorerName} as "${liveEntityTag}". Confirm you actually intend to interact with this service.`;
  } else {
    verdict = 'UNVERIFIED_CAUTION';
    if (kwargs.claimed === 'coinbase' || kwargs.claimed === 'binance' || kwargs.claimed === 'kraken' || kwargs.claimed === 'gemini') {
      headline = `NOT A VERIFIED ${claimedName.toUpperCase()} ADDRESS`;
      subheadline = `We have no public record linking this ${detected.chain} address to ${claimedName}. While exchanges generate private per-user deposit addresses, ${claimedName} will NEVER ask you to withdraw to an external address or "Vault."`;
    } else if (kwargs.claimed === 'support') {
      headline = 'NOT A VERIFIED SUPPORT OR EXCHANGE WALLET';
      subheadline =
        'This is an unverified external wallet. No legitimate support team will ever ask you to send crypto here.';
    } else {
      headline = 'UNVERIFIED EXTERNAL WALLET — PROCEED ONLY IF YOU TRUST THE OWNER';
      subheadline =
        'Not on public scam lists, and not a verified exchange hot wallet. Zero scam reports does NOT mean safe—scammers generate brand-new addresses for every victim.';
    }
  }

  // Build plain-English evidence bullets
  const bullets: VerdictBullet[] = [];

  bullets.push({
    label: 'Chain & Format',
    value: detected.formatLabel + (detected.isLegacyFormat ? ' (Older legacy format)' : ''),
    severity: detected.isLegacyFormat && kwargs.claimed === 'coinbase' ? 'warn' : 'info',
  });

  if (entityMatch) {
    bullets.push({
      label: 'Entity Registry',
      value: `${entityMatch.entity} (${entityMatch.label}) — via ${entityMatch.source}`,
      severity: verdict === 'DO_NOT_SEND' ? 'warn' : 'safe',
    });
  } else if (liveEntityTag) {
    bullets.push({
      label: 'Live Explorer Label',
      value: `${liveEntityTag} (from ${onChain.explorerName})`,
      severity: 'safe',
    });
  } else {
    bullets.push({
      label: 'Entity Registry',
      value:
        kwargs.claimed !== 'any'
          ? `NOT confirmed as ${claimedName} (unattributed external wallet)`
          : 'Unattributed external wallet (not a known Coinbase, Binance, Kraken, or public exchange hot wallet)',
      severity: kwargs.claimed !== 'any' ? 'danger' : 'warn',
    });
  }

  bullets.push({
    label: 'Sanctions & Scam Lists',
    value: threatMatch
      ? `MATCH: ${threatMatch.name} (${threatMatch.source})`
      : 'No public blacklist hit (note: brand-new burner wallets never appear on blacklists on day zero)',
    severity: threatMatch ? 'danger' : 'info',
  });

  if (onChain.status === 'ok') {
    const balanceFormatted = `${onChain.balanceNative.toFixed(6)} ${onChain.nativeSymbol}`;
    const activitySummary = onChain.isBrandNew
      ? `Brand-new wallet — 0 prior transactions · Balance: 0 ${onChain.nativeSymbol}`
      : `${onChain.txCount.toLocaleString()} total tx${onChain.txCount === 1 ? '' : 's'} · First seen ${formatDate(onChain.firstSeenUnix)} · Balance: ${balanceFormatted}`;

    bullets.push({
      label: 'Live On-Chain History',
      value: activitySummary,
      severity: onChain.isBrandNew ? 'warn' : 'info',
    });

    if (onChain.burnerSignals.length > 0) {
      bullets.push({
        label: 'Behavioral Signals',
        value: onChain.burnerSignals.join(' '),
        severity: onChain.burnerScore >= 50 ? 'warn' : 'info',
      });
    }

    if (onChain.isContract) {
      bullets.push({
        label: 'Wallet Type',
        value: `Smart Contract (${onChain.contractVerified ? 'Verified source' : 'Unverified source'}${onChain.contractName ? ` · ${onChain.contractName}` : ''})`,
        severity: onChain.contractVerified ? 'info' : 'warn',
      });
    } else {
      bullets.push({
        label: 'Wallet Type',
        value: 'Personal / External Wallet (EOA / standard address)',
        severity: 'info',
      });
    }

    if (onChain.knownCounterparties.length > 0) {
      const names = Array.from(
        new Set(onChain.knownCounterparties.map((c) => `${c.entity.entity} (${c.direction})`)),
      ).join(', ');
      bullets.push({
        label: '1-Hop Known Counterparties',
        value: `Interacted directly with: ${names}`,
        severity: 'info',
      });
    }
  } else {
    bullets.push({
      label: 'Live On-Chain History',
      value: `Could not reach ${onChain.explorerName} (${onChain.errorMessage ?? 'network error'}). Registry & scam-script checks still ran.`,
      severity: 'warn',
    });
  }

  if (poisoning.checked && poisoning.message) {
    bullets.push({
      label: 'Address Comparison',
      value: poisoning.message,
      severity: poisoning.isSuspiciousLookalike ? 'danger' : poisoning.isExactMatch ? 'safe' : 'warn',
    });
  }

  if (detected.checksumWarning) {
    bullets.push({
      label: 'Checksum Note',
      value: detected.checksumWarning,
      severity: 'info',
    });
  }

  // Actionable next steps
  const nextSteps: string[] = [];
  if (verdict === 'DO_NOT_SEND') {
    nextSteps.push('STOP immediately — do not approve any withdrawals or send a "test" amount.');
    nextSteps.push('Hang up any active phone call or Google Meet. Do not click links they sent you.');
    nextSteps.push(
      'If they read back an email or knew private account details, assume your personal email is compromised: change your email password and revoke active sessions from a clean device.',
    );
    nextSteps.push('Log into your exchange ONLY by typing the official URL (e.g., coinbase.com) yourself.');
  } else if (verdict === 'UNVERIFIED_CAUTION') {
    nextSteps.push('Only send if YOU personally generated this address on your own wallet or verified the recipient in person / on a trusted phone number.');
    if (kwargs.amountUsd && kwargs.amountUsd >= 500) {
      nextSteps.push(
        `High-value transfer ($${kwargs.amountUsd.toLocaleString()}): send a small $5–$10 test first and confirm arrival before sending the full amount.`,
      );
    }
    nextSteps.push('Never send crypto here if someone claiming to be Support, Security, or a Government agency asked you to.');
  } else {
    nextSteps.push('Even for a verified public exchange hot wallet, never send funds there manually unless you specifically intend to interact with that address.');
    nextSteps.push('To deposit to your own exchange account, always copy your deposit address directly from inside your logged-in exchange app.');
  }

  return {
    detected,
    kwargs,
    entityMatch,
    liveEntityTag,
    threatMatch,
    onChain,
    poisoning,
    verdict,
    headline,
    subheadline,
    policyCallout,
    scamTriggers,
    bullets,
    nextSteps,
  };
}
