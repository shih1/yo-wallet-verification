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
  { id: 'tech', label: 'Tech Support' },
  { id: 'gov', label: 'Gov & Texts' },
  { id: 'jobs', label: 'Jobs & Sales' },
  { id: 'ai_romance', label: 'AI & Romance' },
];

export const SCAM_PLAYBOOK: ScamPlaybookEntry[] = [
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
    id: 'tech-support-refund-anydesk',
    title: 'Fake Geek Squad / Norton / Apple Renewal + Screen Share',
    category: 'tech',
    categoryLabel: 'Tech Support',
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
    id: 'pig-butchering-wrong-number',
    title: '"Wrong Number" Text → Crypto Investing Trap',
    category: 'ai_romance',
    categoryLabel: 'AI & Romance',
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
    id: 'fake-check-remote-task',
    title: 'Fake Check / Remote "Clicking Tasks" Job Scam',
    category: 'jobs',
    categoryLabel: 'Jobs & Sales',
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
    id: 'ai-voice-grandparent',
    title: 'AI Voice Clone / Family Emergency Call',
    category: 'ai_romance',
    categoryLabel: 'AI & Romance',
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
