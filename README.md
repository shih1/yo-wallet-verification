# WalletCheck — *Am I Being Pwned?*

> **Have I Been Pwned** is past tense. **Am I Being Pwned?** is present tense — right now, before you send money or hand over your account.

**Live:** https://shih1.github.io/yo-wallet-verification/
**Philosophy:** [ETHOS.md](./ETHOS.md) · **Next Steps & Data Plan:** [ROADMAP.md](./ROADMAP.md)

## Two Modes

1. **Wallet Verification** — Paste any **Bitcoin (BTC)**, **Ethereum (ETH)**, or **Litecoin (LTC)** address to pull live public facts directly in your browser: balance + USD value, transaction history, UTXO/flow stats, ERC-20 tokens, ENS/public tags, burner score, and 1-hop known counterparties.
2. **Is this a scam?** — Paste the wallet plus who's asking and why. Get a 3-second plain-English verdict that catches impersonation scripts (fake "Coinbase Vaults," compromised-email readbacks, advance-fee traps, address-poisoning lookalikes) even on brand-new zero-day wallets.

## Why It's Safe

- **100% client-side:** Runs on GitHub Pages with zero backend, zero login, zero wallet-connect, and zero logging.
- **Open registries & self-verification:** Uses live public explorers (`mempool.space`, `eth.blockscout.com`, `litecoinspace.org`), public exchange/OFAC lists, and open domain verification (`https://<domain>/.well-known/wallets.json`).
- **Expanding beyond crypto:** Growing into a comprehensive, plain-English **Am I Being Pwned?** checker and open scam playbook covering domains, emails, bank/Zelle, tech support, gov/delivery, and AI voice scams.

## Shareable URL Parameters

Link directly to a pre-filled check:

```
https://shih1.github.io/yo-wallet-verification/?tab=scam&address=<addr>&claimed=coinbase&reason=support_vault&contactChannel=phone_call
```

Supported query parameters:
- `tab` — `verify` (default) | `scam`
- `address` — BTC, ETH, or LTC address
- `claimed` — `any` | `coinbase` | `binance` | `kraken` | `gemini` | `support` | `irs_gov` | `friend`
- `reason` — `unspecified` | `support_vault` | `self_transfer` | `payment` | `investing` | `recovery_fee`
- `contactChannel` — `unspecified` | `phone_call` | `google_meet` | `sms_whatsapp` | `email` | `website` | `in_person`
- `amountUsd` — Approximate transfer amount in USD
- `situation` — What the caller/sender is telling you
- `compareTo` — Optional previous address to detect lookalikes

## Local Development

```bash
npm install
npm run dev
```

## Tests & Build

```bash
npm test
npm run typecheck
npm run build
```
