# Am I Being Pwned? — Ethos

> **Have I Been Pwned** is past tense — after your data is already leaked.
> **Am I Being Pwned?** is present tense — right now, mid-call, mid-text, or 10 seconds before you hit Send.

---

## Core Principles

### 1. One job, 3 seconds
Answer two clear questions and nothing else:
- **Verify:** What is publicly known about this wallet, link, or entity?
- **Am I being pwned?** Is this a scam script or a risky move right now?

No portfolio trackers, no price charts, no gas meters, no dashboards. People can get those elsewhere.

### 2. Search-only, forever
Zero login. Zero wallet-connect. Zero tracking. Everything runs directly in your browser.
If a "verification" tool ever asks you to connect a wallet, enter a seed phrase, or sign a transaction, *that tool is the scam.*

### 3. No false greens
A clean blacklist check never means "safe." Scammers spin up brand-new wallets, phone numbers, and domains for every victim. We never guess ownership, and we call an unknown address or sender **unknown** out loud.

### 4. Match the script, not just the IOC
Individual wallets, numbers, and links burn out in hours. **Scam scripts last for years.**
Real protection comes from logging and matching the *behavior* — fake "Vault" transfers, compromised-email readbacks, 2FA code theft, screen-sharing, upfront unlock fees, fake delivery/toll texts, and AI voice emergencies.

### 5. Plain English for panicking humans
Built for someone on a high-pressure phone call or double-checking a transfer — not for forensics analysts.
- Short sentences, zero jargon ("monkey pass").
- Every scam breakdown uses the same 4-part format:
  1. **The Hook** — How they reach you
  2. **The Trick** — How they look real
  3. **The 100% Proof** — The hard rule real companies never break
  4. **Do This Right Now** — 2–3 immediate steps

### 6. Useful for normal transactions, lethal to scams
Most transfers and messages are legitimate. The tool should calmly catch everyday mistakes (wrong chain, fake lookalike address, sending to a token contract, typosquatted domain) and slam the brakes when a situation matches a known scam.

### 7. Open truth, zero gatekeepers
100% open-source, backed only by public blockchains, public DNS/RDAP records, open threat lists, community-audited scam playbooks, and open self-verification (`/.well-known/wallets.json`). No paywalls, no opaque "trust scores."

---

## Scope Roadmap

- **Phase 1 (Live):** Crypto Wallet Verification (BTC, ETH, LTC) + Scam-Script Checker (`yo-wallet-verification`)
- **Phase 2:** Universal input — auto-detect **domains / URLs / emails** (live RDAP domain age, typosquatting, open phishing checks) alongside wallets
- **Phase 3:** **Comprehensive Scam Playbook** — open, searchable, monkey-pass database covering Crypto, Bank/Zelle/Wire, Tech Support, Gov/Delivery/Toll, Job/Marketplace, and Romance/AI Voice scams
- **Phase 4:** Normal-transaction guardrails — optional local `from` wallet for automatic address-poisoning & repeat-recipient checks
