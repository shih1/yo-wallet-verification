# Am I Being Pwned? — Next Steps & Data Roadmap

The MVP is live and working 100% client-side. To make it genuinely robust — both for **catching scams** and **verifying normal transactions** — here are the highest-leverage next steps.

---

## 1. Automated Open Scam & Threat Feeds *(Biggest Impact, $0 Cost)*

Right now `src/engine/data/entities.json` and `src/engine/data/threats.json` are small starter lists. Because this site deploys via GitHub Actions, we can run a **nightly GitHub Action** that pulls real public feeds, deduplicates them into compact static JSON/bloom-filter files, and redeploys automatically — still 100% free and zero-backend:

- **Sanctioned & Exploit Wallets:**
  - **US Treasury OFAC SDN List** (official public XML/CSV — all sanctioned BTC, ETH, LTC, and Tron addresses)
  - **ScamSniffer / CryptoScamDB / MetaMask Eth-Phishing-Detect** (open-source GitHub lists of active wallet drainers & phishing contracts)
- **Phishing Domains & Links:**
  - **OpenPhish** (free community feed)
  - **URLHaus (abuse.ch)** & **Phishing.Database** (open GitHub feeds of live phishing/smishing domains)
- **Verified Public Exchange Wallets:**
  - Exchange Proof-of-Reserves disclosures (Binance, OKX, Bitfinex, Kraken, Crypto.com) + public Coinbase/Gemini hot & cold wallet sets

---

## 2. Grow the Scam Playbook (Community-Friendly)

Individual scam wallets and URLs burn out in hours, but **scam scripts last for years**.

- Move `src/engine/data/scams.ts` into clean JSON/YAML entries so anyone can submit a new scam via a 1-file PR (with CI automatically testing that every entry matches its own example text).
- Add missing high-volume real-world scripts:
  - **Marketplace / Craigslist:** "My cousin/courier will pick it up" + fake Zelle/PayPal receipt
  - **Account Takeover:** Discord / Instagram "I accidentally reported your account"
  - **Housing & Rentals:** Fake apartment listing asking for a deposit before a tour
  - **Telecom:** SIM-swap / carrier port-out phishing texts
  - **Web3 Drainers:** Fake airdrop / "claim token" / malicious `approve` signature traps
- Add a lightweight **"Report a new scam script"** GitHub Issue template (no personal info/PII, just the hook + trick + proof).

---

## 3. Better Support for Normal Everyday Transactions

- **Optional `from` wallet (saved in `localStorage`):**
  - Automatically answers *"Have I sent to this address before?"*
  - Automatically scans your recent history for **address-poisoning lookalikes** (no manual copy-paste).
- **More chains:**
  - **Solana (SOL)** support (huge share of modern consumer crypto scams)
  - **Base / Arbitrum / Polygon** (same `0x...` address format — fan out balance/tx checks across L2s)

---

## 4. Distribution & Trust Polish

- **Custom domain** pointed at GitHub Pages + clean OpenGraph share card (`*_* am i being pwned?`) so links shared in iMessage, WhatsApp, or Slack look trustworthy.
- **Offline / PWA installable** so someone can pull it up instantly from their phone home screen during a suspicious call.
