export type Chain = 'BTC' | 'ETH' | 'SOL' | 'TRX' | 'XRP' | 'LTC' | 'DOGE';

export type AddressFormat =
  | 'BTC_P2PKH_LEGACY'
  | 'BTC_P2SH'
  | 'BTC_BECH32_SEGWIT'
  | 'BTC_BECH32M_TAPROOT'
  | 'ETH_EVM'
  | 'SOL_BASE58'
  | 'TRX_BASE58'
  | 'XRP_CLASSIC'
  | 'LTC_LEGACY'
  | 'LTC_P2SH'
  | 'LTC_BECH32_SEGWIT'
  | 'DOGE_BASE58';

export interface DetectedAddress {
  raw: string;
  normalized: string;
  chain: Chain;
  format: AddressFormat;
  formatLabel: string;
  formatNote: string;
  isLegacyFormat: boolean;
  checksumWarning?: string;
}

export type ClaimedEntity =
  | 'any'
  | 'coinbase'
  | 'binance'
  | 'kraken'
  | 'gemini'
  | 'support'
  | 'irs_gov'
  | 'friend';

export type SendReason =
  | 'unspecified'
  | 'support_vault'
  | 'self_transfer'
  | 'payment'
  | 'investing'
  | 'recovery_fee';

export type ContactChannel =
  | 'unspecified'
  | 'phone_call'
  | 'google_meet'
  | 'sms_whatsapp'
  | 'email'
  | 'website'
  | 'in_person';

export interface CheckKwargs {
  claimed: ClaimedEntity;
  reason: SendReason;
  contactChannel: ContactChannel;
  amountUsd?: number;
  situation?: string;
  compareTo?: string;
}

export type EntityCategory =
  | 'exchange_hot_wallet'
  | 'exchange_cold_wallet'
  | 'defi_protocol'
  | 'stablecoin_contract'
  | 'instant_swap'
  | 'gambling'
  | 'domain_verified';

export interface KnownEntity {
  address: string;
  chain: Chain;
  entity: string;
  entitySlug: string;
  label: string;
  category: EntityCategory;
  source: string;
  explanation: string;
}

export interface ThreatEntry {
  address: string;
  chain: Chain;
  name: string;
  category: 'ofac_sanctioned' | 'known_exploit' | 'known_phishing';
  source: string;
  details: string;
}

export interface CounterpartyHit {
  address: string;
  direction: 'in' | 'out' | 'both';
  entity: KnownEntity;
}

export interface RecentTx {
  hash: string;
  explorerUrl: string;
  timestampUnix?: number;
  confirmed: boolean;
  direction: 'in' | 'out' | 'self';
  amountNative: number;
  symbol: string;
  feeNative?: number;
  counterparty?: string;
  counterpartyLabel?: string;
  method?: string;
  status?: 'ok' | 'error';
}

export interface TokenHolding {
  symbol: string;
  name: string;
  balanceFormatted: string;
  usdValue?: number;
  contractAddress: string;
}

export interface OnChainFacts {
  chain: Chain;
  status: 'ok' | 'partial' | 'error';
  errorMessage?: string;
  explorerUrl: string;
  explorerName: string;
  txCount: number;
  fundedCount?: number;
  spentCount?: number;
  utxoCount?: number;
  mempoolTxCount?: number;
  mempoolBalanceNative?: number;
  balanceNative: number;
  nativeSymbol: string;
  usdPrice?: number;
  balanceUsd?: number;
  totalReceivedNative?: number;
  totalSentNative?: number;
  totalReceivedUsd?: number;
  totalSentUsd?: number;
  tokenTransferCount?: number;
  gasUsedTotal?: string;
  creatorAddress?: string;
  creationTxHash?: string;
  tokenHoldings?: TokenHolding[];
  recentTxs?: RecentTx[];
  firstSeenUnix?: number;
  lastSeenUnix?: number;
  isBrandNew: boolean;
  isContract: boolean;
  contractVerified?: boolean;
  contractName?: string;
  ensName?: string;
  publicTags: string[];
  burnerSignals: string[];
  burnerScore: number; // 0-100
  knownCounterparties: CounterpartyHit[];
  fetchedAtIso: string;
}

export interface PoisoningCheck {
  checked: boolean;
  isSuspiciousLookalike: boolean;
  isExactMatch: boolean;
  message?: string;
}

export type VerdictTier = 'DO_NOT_SEND' | 'UNVERIFIED_CAUTION' | 'VERIFIED_ENTITY';

export interface VerdictBullet {
  label: string;
  value: string;
  severity: 'safe' | 'info' | 'warn' | 'danger';
}

export interface CheckResult {
  detected: DetectedAddress;
  kwargs: CheckKwargs;
  entityMatch: KnownEntity | null;
  liveEntityTag: string | null;
  threatMatch: ThreatEntry | null;
  onChain: OnChainFacts;
  poisoning: PoisoningCheck;
  verdict: VerdictTier;
  headline: string;
  subheadline: string;
  policyCallout: string | null;
  scamTriggers: string[];
  bullets: VerdictBullet[];
  nextSteps: string[];
}

export interface DomainVerifyResult {
  domain: string;
  address: string;
  url: string;
  verified: boolean;
  matchedLabel?: string;
  entityName?: string;
  error?: string;
  corsHint?: boolean;
}
