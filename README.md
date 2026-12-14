# WalletCheck (`yo-wallet-verification`)

**Is this wallet safe to send to?**

A search-only, zero-login, Have-I-Been-Pwned–inspired wallet sanity checker for **Bitcoin (BTC)**, **Ethereum (ETH)**, and **Litecoin (LTC)**.

- **100% client-side & private:** Runs directly in your browser on GitHub Pages. No backend, no wallet-connect, no login, no logging of searched addresses.
- **Facts first, plain English second:** Queries live public blockchains (`mempool.space`, `eth.blockscout.com`, `litecoinspace.org`), matches public exchange/service registries and OFAC/open threat lists, and detects burner/pass-through behavior.
- **Scam-script breakers:** Pairs live on-chain facts with optional context (`claimed`, `reason`, `contactChannel`, `amountUsd`, `situation`, `compareTo`) to catch support/vault impersonation scams immediately—even on brand-new zero-day burner wallets.
- **Grounded AI Q&A:** Strictly consumes verified facts + your situation (deterministic by default; optional session-only BYOK Gemini/OpenAI key, or plug in a custom model/proxy later).
- **Open Domain Self-Verification:** Organizations and creators can verify their own official public wallets via `https://<domain>/.well-known/wallets.json`.

## Shareable URL Parameters

You can link directly to a pre-filled check:

```
https://shih1.github.io/yo-wallet-verification/?address=<addr>&claimed=coinbase&reason=support_vault&contactChannel=phone_call
```

Supported query parameters:
- `address` — BTC, ETH, or LTC address
- `claimed` — `any` | `coinbase` | `binance` | `kraken` | `gemini` | `support` | `irs_gov` | `friend`
- `reason` — `unspecified` | `support_vault` | `self_transfer` | `payment` | `investing` | `recovery_fee`
- `contactChannel` — `unspecified` | `phone_call` | `google_meet` | `sms_whatsapp` | `email` | `website` | `in_person`
- `amountUsd` — Approximate transfer amount in USD
- `situation` — Free-text description of what the caller/sender told you
- `compareTo` — Optional previous address to detect clipboard/address-poisoning lookalikes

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
