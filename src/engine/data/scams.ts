export type ScamCategory = 'crypto' | 'bank' | 'tech' | 'gov' | 'jobs' | 'ai_romance';

export interface ScamPlaybookEntry {
  id: string;
  title: string;
  category: ScamCategory;
  categoryLabel: string;
  severity: 'critical' | 'high';
  hook: string;
  trick: string;
  proof: string;
  actions: string[];
  exampleText: string;
  patterns: RegExp[];
}

export const SCAM_CATEGORIES: Array<{ id: 'all' | ScamCategory; label: string }> = [
  { id: 'all', label: 'All Scams' },
  { id: 'crypto', label: 'Crypto' },
  { id: 'bank', label: 'Bank & Zelle' },
  { id: 'tech', label: 'Tech & Accounts' },
  { id: 'gov', label: 'Gov & Texts' },
  { id: 'jobs', label: 'Jobs, Sales & Rent' },
  { id: 'ai_romance', label: 'AI, Romance & Extortion' },
];

export const SCAM_PLAYBOOK: ScamPlaybookEntry[] = [
  // ── CRYPTO ────────────────────────────────────────────────────────────────
  {
    id: 'coinbase-vault-impersonation',
    title: 'Fake "Coinbase Vault" / Support Call',
    category: 'crypto',
    categoryLabel: 'Crypto',
    severity: 'critical',
    hook: 'A caller or Google Meet says your exchange account is being hacked right now.',
    trick: 'They spoof caller ID, know your info, or read back an email you sent (because they hacked your email).',
    proof: 'Coinbase, Binance, and Kraken NEVER ask you to move crypto to an external wallet or "Vault" to protect it.',
    actions: [
      'Hang up immediately. Do not send even a $1 test.',
      'If they read back an email, change your email password on a clean device.',
      'Only log in by typing the official website yourself.',
    ],
    exampleText: 'Coinbase support called and asked me to move my BTC into a safe Vault wallet for 24 hours.',
    patterns: [
      /\b(coinbase|binance|kraken|gemini).{0,50}(vault|safe\s*wallet|secure\s*wallet|protect|holding\s*period|support\s*call)\b/i,
      /\b(read\s*back|3\s*words|three\s*words|security@coinbase)\b/i,
      /\b(move|transfer|withdraw).{0,40}(vault|safe\s*wallet|protective\s*wallet)\b/i,
    ],
  },
  {
    id: 'recovery-scam',
    title: 'Fake "Crypto Recovery" / Hacker Service',
    category: 'crypto',
    categoryLabel: 'Crypto',
    severity: 'critical',
    hook: 'After you lose money, someone in DMs, comments, or Google ads promises they can hack or trace your funds back.',
    trick: 'They show fake "recovered balance" screenshots and ask for an upfront fee for "software" or "gas."',
    proof: 'Nobody on Instagram, Telegram, or Google can reverse a blockchain transaction for a fee — it is a second scam targeting victims.',
    actions: [
      'Block them immediately. Never pay upfront to recover lost money.',
      'Only report theft to real law enforcement (IC3.gov / local police).',
    ],
    exampleText: 'Someone on Telegram said they can recover my stolen Bitcoin if I pay $400 for tracing software.',
    patterns: [
      /\b(recover|recovery|hack\s*back|get\s*back|trace).{0,40}(stolen|lost|scammed|crypto|bitcoin|funds)\b/i,
    ],
  },
  {
    id: 'crypto-airdrop-drainer',
    title: 'Fake Airdrop / "Claim Tokens" Wallet Drainer',
    category: 'crypto',
    categoryLabel: 'Crypto',
    severity: 'critical',
    hook: 'A reply on X/Twitter, Discord DM, or random NFT in your wallet says you won a free airdrop — "connect wallet to claim."',
    trick: 'The site looks identical to a real project and pops up a harmless-looking "Sign" or "Approve" request.',
    proof: 'Signing an unknown "Permit" or "SetApprovalForAll" gives the site permission to empty your entire wallet instantly.',
    actions: [
      'Close the site immediately and do NOT sign anything.',
      'If you already connected/signed, revoke approvals at revoke.cash and move remaining funds to a brand-new wallet.',
    ],
    exampleText: 'Got a DM saying I am eligible for a $2,500 token airdrop — just connect my MetaMask and sign to claim.',
    patterns: [
      /\b(airdrop|claim\s*(?:your\s*)?(?:free\s*)?tokens?|eligible\s*for.{0,30}airdrop)\b/i,
      /\b(connect\s*(?:your\s*)?(?:wallet|metamask|phantom).{0,35}(?:claim|airdrop|mint|verify))\b/i,
    ],
  },
  {
    id: 'seed-phrase-validation',
    title: 'Fake "Validate / Sync Your Wallet" Seed Phrase Trap',
    category: 'crypto',
    categoryLabel: 'Crypto',
    severity: 'critical',
    hook: 'You post a help question in Discord, Reddit, or X, and "Official Support" DMs you a link to "sync" or "validate" your wallet.',
    trick: 'The form asks for your 12-word or 24-word recovery phrase to "reset your node" or "unlock your transaction."',
    proof: 'NO real support agent, website, or app EVER needs your 12/24-word seed phrase. Entering it hands over 100% of your funds.',
    actions: [
      'Never type your seed phrase into any website or chat.',
      'Block anyone who DMs you first offering crypto support.',
      'If you already entered it, move all funds to a brand-new wallet immediately.',
    ],
    exampleText: 'MetaMask support DMd me a link to validate my wallet by entering my 12-word recovery phrase.',
    patterns: [
      /\b(12[- ]?word|24[- ]?word|seed\s*phrase|recovery\s*phrase|secret\s*phrase|private\s*key)\b/i,
      /\b(validate|synchronize|sync|rectify|dapps?\s*node).{0,30}wallet\b/i,
    ],
  },
  {
    id: 'address-poisoning',
    title: 'Address Poisoning (Fake Lookalike in History)',
    category: 'crypto',
    categoryLabel: 'Crypto',
    severity: 'high',
    hook: 'You copy an address from your recent wallet transaction history to send a repeat payment.',
    trick: 'A scammer sent you a tiny $0 / dust transfer from a fake address with the exact same first 4 and last 4 characters.',
    proof: 'Never copy a recipient address from your transaction history — always check the middle characters too.',
    actions: [
      'Copy the address directly from the recipient or your saved address book, never from tx history.',
      'Check the first 6, middle, and last 6 characters before hitting Send.',
    ],
    exampleText: 'Saw a tiny $0 transfer in my wallet history with almost the exact same address I sent to yesterday.',
    patterns: [
      /\b(address\s*poisoning|dust\s*transfer|zero[- ]?value\s*transfer|same\s*(?:first|last).{0,25}characters?)\b/i,
      /\$0\s*transfer.{0,50}(?:exact\s*)?same\s*address/i,
    ],
  },

  // ── BANK & ZELLE ──────────────────────────────────────────────────────────
  {
    id: 'bank-fraud-2fa-theft',
    title: 'Fake Bank Fraud Dept + 2FA Code Theft',
    category: 'bank',
    categoryLabel: 'Bank & Zelle',
    severity: 'critical',
    hook: 'A text or call says "Did you spend $1,400 at Best Buy? Reply NO," then "Bank Fraud" calls you.',
    trick: 'Caller ID shows your real bank number, and they send a real 6-digit code to your phone.',
    proof: 'Your bank will NEVER ask you to read back a 6-digit passcode or Zelle money "to yourself" to cancel fraud.',
    actions: [
      'Hang up. Never read a 2FA code to anyone who called you.',
      'Call the number printed on the back of your physical bank card.',
      'Lock your card inside the official bank app.',
    ],
    exampleText: 'Chase fraud department called and asked me to read back the 6-digit code to cancel a $1,200 charge.',
    patterns: [
      /\b(bank|chase|bofa|wells\s*fargo|citi|capital\s*one|fraud\s*dep).{0,50}(code|2fa|otp|6[- ]?digit|passcode|zelle)\b/i,
      /\b(read\s*back|tell\s*me|verify).{0,30}(6[- ]?digit|one[- ]?time|verification\s*code|2fa\s*code)\b/i,
      /\bzelle.{0,40}(yourself|cancel|refund|fraud)\b/i,
    ],
  },
  {
    id: 'zelle-business-upgrade',
    title: 'Zelle / Venmo "Business Account Upgrade"',
    category: 'bank',
    categoryLabel: 'Bank & Zelle',
    severity: 'high',
    hook: 'A buyer on Facebook Marketplace or Craigslist says they sent money, then you get an email saying you must "upgrade to a business account."',
    trick: 'The email looks like Zelle/Venmo and says the buyer will pay extra if you refund them to "unlock" the payment.',
    proof: 'Zelle and Venmo have NO paid "business account upgrade" fee — that email is 100% fake.',
    actions: [
      'Block the buyer and ignore the email.',
      'Check your real bank app — no money was ever sent.',
      'Never pay money to receive money.',
    ],
    exampleText: 'Buyer sent Zelle for my couch and I got an email saying I need to pay $300 to upgrade to a business account.',
    patterns: [
      /\b(zelle|venmo|cash\s*app|paypal).{0,50}(business\s*account|upgrade|expand\s*limit|unlock\s*funds)\b/i,
      /\b(upgrade\s*to\s*a?\s*business\s*account)\b/i,
    ],
  },
  {
    id: 'gift-card-demand',
    title: '"Pay Me in Gift Cards" (Boss / Support / Gov)',
    category: 'bank',
    categoryLabel: 'Bank & Zelle',
    severity: 'critical',
    hook: 'Your "boss" texts from a new number asking you to buy Apple/Target gift cards for clients — or a caller demands gift cards for a bill or fine.',
    trick: 'They claim they are "in a meeting, can\'t talk, text only" and ask for photos of the scratched-off codes on the back.',
    proof: 'NO real boss, company, utility, or government agency EVER asks to be paid in Apple, Target, Steam, or Visa gift cards.',
    actions: [
      'Do not buy gift cards or send photos of card codes.',
      'Call your boss or the company on a known number to confirm.',
    ],
    exampleText: 'My CEO texted from a new number saying he is in a meeting and needs me to buy $500 in Apple gift cards right now.',
    patterns: [
      /\b(apple|target|steam|google\s*play|razer\s*gold|sephora|amazon)\s*gift\s*cards?\b/i,
      /\b(buy.{0,30}gift\s*cards?|pay.{0,25}gift\s*cards?|scratch\s*off.{0,25}codes?)\b/i,
    ],
  },
  {
    id: 'accidental-payment-refund',
    title: '"Oops, I Sent You $500 by Mistake — Send It Back"',
    category: 'bank',
    categoryLabel: 'Bank & Zelle',
    severity: 'high',
    hook: 'A stranger sends you money on Venmo, Cash App, or Zelle and begs you to send it back because it was a typo.',
    trick: 'The payment was funded with a stolen credit card or hacked bank account. When the bank reverses it, YOUR refund stays gone.',
    proof: 'Never send a new payment back to a stranger — tell them to contact Venmo/Zelle support to reverse the original transaction.',
    actions: [
      'Do NOT send the money back yourself.',
      'Contact Venmo / Zelle / Cash App support and ask them to reverse the payment.',
      'Leave the money untouched in your account until it is reversed.',
    ],
    exampleText: 'A stranger accidentally sent me $400 on Venmo and is begging me to send it back to another account.',
    patterns: [
      /\b(accidentally\s*sent|sent.{0,25}by\s*mistake|wrong\s*person).{0,45}(venmo|zelle|cash\s*app|paypal|send\s*it\s*back)\b/i,
    ],
  },

  // ── TECH & ACCOUNTS ───────────────────────────────────────────────────────
  {
    id: 'tech-support-refund-anydesk',
    title: 'Fake Geek Squad / Norton / Apple Renewal + Screen Share',
    category: 'tech',
    categoryLabel: 'Tech & Accounts',
    severity: 'critical',
    hook: 'An email or loud browser pop-up says you were charged $499 for Geek Squad, Norton, or McAfee — call to cancel.',
    trick: 'They ask you to install AnyDesk or TeamViewer to "process a refund," then fake a $5,000 overpayment on your bank screen.',
    proof: 'Real companies NEVER ask you to install screen-sharing software or buy gift cards / crypto to return a "refund."',
    actions: [
      'Close the tab (force-quit browser) and hang up.',
      'Uninstall AnyDesk / TeamViewer / UltraViewer if you installed it.',
      'Check your real bank statement — no charge was ever made.',
    ],
    exampleText: 'Got an invoice for $499 Geek Squad renewal and the rep asked me to install AnyDesk to get a refund.',
    patterns: [
      /\b(geek\s*squad|norton|mcafee|microsoft\s*support|apple\s*support|amazon\s*refund).{0,50}(renew|charge|refund|call|anydesk|teamviewer)\b/i,
      /\b(anydesk|teamviewer|ultraviewer|screen\s*share|remote\s*access|remote\s*desktop)\b/i,
    ],
  },
  {
    id: 'accidental-report-account',
    title: 'Discord / Instagram "I Accidentally Reported Your Account"',
    category: 'tech',
    categoryLabel: 'Tech & Accounts',
    severity: 'high',
    hook: 'A friend (whose account was hacked) DMs you saying they accidentally reported your Discord, Steam, or Instagram account for fraud.',
    trick: 'They tell you to message a fake "Admin" or change your email address to a temporary one to avoid a permanent ban.',
    proof: 'Real Discord, Steam, and Instagram moderators NEVER contact you via DM or ask you to change your email or pay a "verification fee."',
    actions: [
      'Do NOT change your email or message the "admin."',
      'Tell your friend via text/phone that their account was hacked.',
      'Turn on 2FA on your account.',
    ],
    exampleText: 'My friend on Discord said he accidentally reported my account for illegal purchases and I need to message a Steam admin.',
    patterns: [
      /\b(accidentally\s*reported|mistakenly\s*reported).{0,45}(account|discord|steam|instagram|banned)\b/i,
      /\b(message\s*a?\s*(?:discord|steam|instagram)\s*(?:admin|mod|staff))\b/i,
    ],
  },
  {
    id: 'google-voice-code-scam',
    title: 'Google Voice / Craigslist 6-Digit Code Hijack',
    category: 'tech',
    categoryLabel: 'Tech & Accounts',
    severity: 'high',
    hook: 'You post an item for sale (or a lost pet), and someone says "I want to make sure you\'re real — send me the 6-digit Google code I just sent you."',
    trick: 'They are actually registering a Google Voice scam phone number using YOUR real phone number.',
    proof: 'Never share a Google / SMS verification code with a stranger to "prove you are real."',
    actions: [
      'Ignore and block them immediately.',
      'If you already shared it, reclaim your number at voice.google.com.',
    ],
    exampleText: 'Craigslist buyer wants to make sure I am real and asked me to send the 6-digit Google Voice code texted to my phone.',
    patterns: [
      /\b(google\s*voice).{0,45}(code|6[- ]?digit|verify|real)\b/i,
      /\b(make\s*sure\s*(?:you(?:'|’)?re|i\s*am)\s*real).{0,45}(code|6[- ]?digit)\b/i,
    ],
  },
  {
    id: 'sim-swap-port-out',
    title: 'SIM-Swap / Unauthorized Carrier Port-Out Alert',
    category: 'tech',
    categoryLabel: 'Tech & Accounts',
    severity: 'critical',
    hook: 'Your phone suddenly drops to "SOS / No Service" OR you get a text saying a SIM change / number transfer was requested.',
    trick: 'A scammer social-engineered your carrier to move your phone number to their SIM so they can steal all your SMS 2FA codes.',
    proof: 'Sudden "No Service" when everyone around you has signal (or an unexpected port-out notice) is an active account takeover.',
    actions: [
      'Call your carrier (AT&T / Verizon / T-Mobile) immediately from another phone and freeze the SIM/port-out.',
      'Log into your email, bank, and crypto exchanges on Wi-Fi and switch 2FA from SMS to an authenticator app.',
    ],
    exampleText: 'My phone suddenly went to SOS No Service after I got a text about an unauthorized SIM swap port-out request.',
    patterns: [
      /\b(sim\s*swap|port[- ]?out\s*request|unauthorized\s*sim|number\s*transfer\s*request|sos\s*no\s*service)\b/i,
    ],
  },

  // ── GOV, POLICE & DELIVERY ────────────────────────────────────────────────
  {
    id: 'usps-toll-smishing',
    title: 'Fake USPS / UPS / Unpaid Toll Text',
    category: 'gov',
    categoryLabel: 'Gov & Texts',
    severity: 'high',
    hook: 'A text says your package is held at the warehouse or you owe an unpaid road toll (E-ZPass / FasTrak / SunPass).',
    trick: 'It creates fake urgency ("pay $3.20 within 12 hours or lose your license / package returned").',
    proof: 'USPS and toll agencies never text you random links from weird domains or iMessage emails to collect card info.',
    actions: [
      'Do not click the link. Delete and report junk.',
      'If you entered your card, lock/replace that card immediately.',
      'Check deliveries or tolls only by typing the official site yourself.',
    ],
    exampleText: 'USPS: Your package cannot be delivered due to incomplete address. Click usps-track-redelivery.top to update.',
    patterns: [
      /\b(usps|ups|fedex|dhl).{0,50}(incomplete\s*address|held|customs\s*fee|redelivery|warehouse)\b/i,
      /\b(unpaid\s*toll|e-?zpass|fastrak|sunpass|txtag|toll\s*bill|license\s*suspend)\b/i,
    ],
  },
  {
    id: 'gov-police-warrant',
    title: 'Fake IRS / Police / Jury Duty Warrant Call',
    category: 'gov',
    categoryLabel: 'Gov & Texts',
    severity: 'critical',
    hook: 'Someone claiming to be a sheriff, federal agent, or IRS officer says there is a warrant for your arrest (missed jury duty or unpaid taxes).',
    trick: 'They use real local officer names, threaten immediate arrest if you hang up, and demand bail via Bitcoin ATM or gift cards.',
    proof: 'Police, courts, and the IRS NEVER accept gift cards, wire transfers, or crypto ATMs to clear a warrant.',
    actions: [
      'Hang up immediately — there is no warrant.',
      'Never go to a Bitcoin ATM or buy gift cards for anyone on a phone call.',
      'If still worried, look up your local courthouse number yourself and call them.',
    ],
    exampleText: 'Sheriff called saying I missed jury duty and need to pay a $2,000 bond at a Bitcoin ATM or be arrested.',
    patterns: [
      /\b(irs|fbi|sheriff|police|dea|social\s*security|jury\s*duty|federal\s*agent).{0,50}(warrant|arrest|bond|fine|gift\s*card|bitcoin\s*atm|crypto)\b/i,
      /\b(missed\s*jury\s*duty|arrest\s*warrant|bitcoin\s*atm)\b/i,
    ],
  },
  {
    id: 'utility-shutoff-threat',
    title: 'Fake Utility Shutoff ("Power Cut in 30 Minutes")',
    category: 'gov',
    categoryLabel: 'Gov & Texts',
    severity: 'high',
    hook: 'A caller says your electricity, gas, or water is being shut off in 30 minutes unless you pay a past-due balance right now.',
    trick: 'They spoof your utility company caller ID and demand Zelle, Venmo, or a prepaid card immediately.',
    proof: 'Utility companies send written disconnect notices by mail and NEVER demand instant Zelle or prepaid cards over the phone.',
    actions: [
      'Hang up immediately.',
      'Log into your real utility website or call the number printed on your paper bill.',
    ],
    exampleText: 'Someone from PG&E called saying my electricity will be shut off in 30 minutes unless I pay via Zelle right now.',
    patterns: [
      /\b(power|electric(?:ity)?|water|gas|pg&e|con\s*ed|utility).{0,45}(shut\s*off|disconnect|cut\s*off).{0,35}(minutes?|today|now|zelle|prepaid)\b/i,
    ],
  },
  {
    id: 'ssn-medicare-suspended',
    title: 'Fake "Social Security / Medicare Suspended" Call',
    category: 'gov',
    categoryLabel: 'Gov & Texts',
    severity: 'high',
    hook: 'A robocall or agent says your Social Security number was suspended due to suspicious activity, or you need a "new plastic Medicare card."',
    trick: 'They ask you to "confirm" your SSN, Medicare number, or bank routing number to protect your benefits.',
    proof: 'Your Social Security number can NEVER be "suspended," and Medicare will never call you out of the blue asking for your number.',
    actions: [
      'Hang up immediately — do not confirm any digits.',
      'If you shared your SSN, freeze your credit for free at Equifax, Experian, and TransUnion.',
    ],
    exampleText: 'Got a call saying my Social Security number has been suspended due to fraud and I need to confirm my SSN.',
    patterns: [
      /\b(social\s*security\s*number|ssn).{0,40}(suspend(?:ed)?|frozen|compromised|linked\s*to\s*crime)\b/i,
      /\b(new\s*(?:plastic|chip)\s*medicare\s*card)\b/i,
    ],
  },

  // ── JOBS, SALES & RENT ────────────────────────────────────────────────────
  {
    id: 'fake-check-remote-task',
    title: 'Fake Check / Remote "Clicking Tasks" Job Scam',
    category: 'jobs',
    categoryLabel: 'Jobs, Sales & Rent',
    severity: 'high',
    hook: 'A remote job texts you on WhatsApp/Telegram to "like videos" or "optimize products," OR sends a check to buy home-office gear.',
    trick: 'Your bank shows the check funds available in 24 hours, or the job pays $30 the first day before asking you to deposit crypto to unlock "combo tasks."',
    proof: 'Real jobs NEVER ask you to deposit your own money or send part of a check to a "vendor." That check will bounce in 1–2 weeks.',
    actions: [
      'Never send money to a job or "equipment vendor."',
      'If you deposited a suspicious check, tell your bank immediately — do not spend it.',
      'Block the recruiter.',
    ],
    exampleText: 'Got a remote job on WhatsApp optimizing apps, and now I need to deposit $500 USDT to finish a negative combo task.',
    patterns: [
      /\b(remote\s*job|whatsapp\s*job|combo\s*task|optimize\s*products|like\s*videos|deposit.{0,25}task)\b/i,
      /\b(mobile\s*deposit|check.{0,35}(equipment|vendor|overpaid|send\s*back))\b/i,
    ],
  },
  {
    id: 'marketplace-cousin-courier',
    title: 'Marketplace "My Cousin / Courier Will Pick It Up"',
    category: 'jobs',
    categoryLabel: 'Jobs, Sales & Rent',
    severity: 'high',
    hook: 'Within 2 minutes of listing an item on Facebook Marketplace, a buyer says "I\'m out of town, my cousin/brother/FedEx courier will pick it up — I\'ll pay Zelle now."',
    trick: 'They follow up with a fake Zelle/PayPal receipt or ask you to pay a "refundable courier insurance fee."',
    proof: 'Real local buyers don\'t send couriers or ask sellers to pay insurance fees. Cash in person beats every scam.',
    actions: [
      'Reply "Cash in person only" — scammers will vanish instantly.',
      'Never pay a "courier" or "shipping insurance" fee to sell your own item.',
    ],
    exampleText: 'Facebook Marketplace buyer says he is out of town and his brother will pick up the sofa after he pays via Zelle.',
    patterns: [
      /\b(facebook\s*marketplace|craigslist|offerup).{0,55}(cousin|brother|movers?|courier|out\s*of\s*town).{0,45}(pick\s*up|zelle|venmo|paypal)\b/i,
      /\b(courier\s*(?:insurance|fee)|fedex\s*courier\s*will\s*bring\s*cash)\b/i,
    ],
  },
  {
    id: 'fake-rental-deposit',
    title: 'Fake Apartment / Rental Deposit Scam',
    category: 'jobs',
    categoryLabel: 'Jobs, Sales & Rent',
    severity: 'critical',
    hook: 'An apartment or house rental is priced way below market, and the "landlord" says they are out of state / doing missionary work.',
    trick: 'They say you can drive by and look through the windows, then wire or Zelle a deposit and they\'ll mail you the keys.',
    proof: 'NEVER pay a rental deposit or "application fee" before touring the inside of the unit in person with the real landlord/agent.',
    actions: [
      'Walk away — they copied photos from a real Zillow listing.',
      'Reverse-image search the listing photos or look up the property owner on county records.',
    ],
    exampleText: 'Landlord is out of state and says I can look through the windows and Zelle a $1,200 deposit so he can mail the keys.',
    patterns: [
      /\b(landlord|rental|apartment).{0,55}(out\s*of\s*state|missionary|mail\s*(?:you\s*)?the\s*keys|look\s*through\s*the\s*windows)\b/i,
      /\b(deposit.{0,35}(?:before\s*tour|mail\s*the\s*keys|zelle))\b/i,
    ],
  },
  {
    id: 'fake-concert-tickets',
    title: 'Fake Concert / Sports Ticket Transfer',
    category: 'jobs',
    categoryLabel: 'Jobs, Sales & Rent',
    severity: 'high',
    hook: 'Someone on X, Reddit, Facebook, or Craigslist offers sold-out concert or game tickets at face value and asks for Zelle / Apple Cash / Venmo Friends & Family.',
    trick: 'They send a photoshopped Ticketmaster screenshot or a stolen ID photo to look trustworthy, then block you after payment.',
    proof: 'Zelle, Apple Cash, and Venmo "Friends & Family" have ZERO buyer protection — scammers love them for fake tickets.',
    actions: [
      'Only buy resale tickets through verified platforms (Ticketmaster, StubHub, SeatGeek) or PayPal Goods & Services.',
      'Never pay a stranger for tickets via Zelle or Cash App.',
    ],
    exampleText: 'Someone on Twitter is selling Taylor Swift tickets at face value and wants Zelle before transferring on Ticketmaster.',
    patterns: [
      /\b(tickets?).{0,50}(zelle|apple\s*cash|cash\s*app|friends\s*and\s*family|ticketmaster\s*screenshot)\b/i,
    ],
  },

  // ── AI, ROMANCE & EXTORTION ───────────────────────────────────────────────
  {
    id: 'pig-butchering-wrong-number',
    title: '"Wrong Number" Text → Crypto Investing Trap',
    category: 'ai_romance',
    categoryLabel: 'AI, Romance & Extortion',
    severity: 'critical',
    hook: 'A friendly "wrong number" text ("Hi, are we still on for dinner?") turns into a weeks-long chat or dating-app match.',
    trick: 'They casually show fake profits on a slick trading app and let you withdraw $50 once to build trust.',
    proof: 'Real trading platforms NEVER require you to deposit extra "tax" or "verification" money to withdraw your own balance.',
    actions: [
      'Stop sending money immediately — the profits on the app are fake numbers.',
      'Do not pay any "withdrawal tax" or "unlock fee" (that is the second scam).',
      'Block them and report the domain/wallets to IC3.gov.',
    ],
    exampleText: 'Met someone on WhatsApp from a wrong number text, invested on a crypto trading site, and now they want 20% tax to withdraw.',
    patterns: [
      /\b(wrong\s*number|whatsapp|telegram).{0,50}(invest|trading|crypto|profit|withdraw)\b/i,
      /\b(tax\s*fee|unlock\s*fee|withdrawal\s*fee|release\s*fee|frozen\s*account|pig\s*butchering)\b/i,
    ],
  },
  {
    id: 'ai-voice-grandparent',
    title: 'AI Voice Clone / Family Emergency Call',
    category: 'ai_romance',
    categoryLabel: 'AI, Romance & Extortion',
    severity: 'critical',
    hook: 'A panicked caller sounds just like your child, parent, or grandchild saying they were in a crash, arrested, or kidnapped.',
    trick: 'They use a few seconds of social-media audio to clone a voice and scream "Don\'t tell Mom!" to stop you from checking.',
    proof: 'Real emergencies can always be verified by hanging up and calling your family member directly.',
    actions: [
      'Hang up immediately — do not panic or wire money.',
      'Call your family member on their normal phone number (or text the family group chat).',
      'Set up a simple family code word for real emergencies.',
    ],
    exampleText: 'Got a frantic call sounding like my son saying he crashed his car and needs $3,000 wired right now.',
    patterns: [
      /\b(grandson|granddaughter|son|daughter|mom|dad|family).{0,50}(arrested|jail|bail|crash(?:ed)?|accident|kidnap(?:ped)?|wir(?:e|ed)|cash)\b/i,
      /\b(voice\s*clone|ai\s*voice|sound(?:ed|ing)\s*like\s*my)\b/i,
    ],
  },
  {
    id: 'sextortion-pegasus-email',
    title: 'Fake "I Hacked Your Webcam / Installed Pegasus" Email',
    category: 'ai_romance',
    categoryLabel: 'AI, Romance & Extortion',
    severity: 'high',
    hook: 'An email claims they installed "Pegasus" spyware on your device, recorded you on your webcam, and will send it to your contacts unless you pay Bitcoin in 48 hours.',
    trick: 'They include your real home address, phone number, a Google Street View photo, or an old leaked password to terrify you.',
    proof: 'It is a mass spam blast sent to millions of people using old public data breaches — they do NOT have any video of you.',
    actions: [
      'Delete the email and do NOT pay or reply.',
      'If they showed an old password you still use anywhere, change it.',
    ],
    exampleText: 'Got an email saying they installed Pegasus on my phone, recorded my webcam, and want $1,500 in Bitcoin within 48 hours.',
    patterns: [
      /\b(pegasus|webcam|recorded\s*you|send\s*(?:it|video)\s*to\s*(?:all\s*)?your\s*contacts).{0,55}(bitcoin|btc|48\s*hours|24\s*hours|pay)\b/i,
      /\b(sextortion|hacked\s*your\s*(?:webcam|camera|device).{0,40}bitcoin)\b/i,
    ],
  },
];

export function matchScamPlaybook(text: string): ScamPlaybookEntry[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const matched: ScamPlaybookEntry[] = [];
  for (const entry of SCAM_PLAYBOOK) {
    if (entry.patterns.some((rx) => rx.test(trimmed))) {
      matched.push(entry);
    }
  }
  return matched;
}
