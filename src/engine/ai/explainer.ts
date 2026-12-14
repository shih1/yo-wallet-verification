import type { CheckResult } from '../types';

export type AIProviderKind = 'deterministic' | 'gemini' | 'openai' | 'custom_proxy';

export interface AIProviderConfig {
  provider: AIProviderKind;
  apiKey?: string;
  proxyUrl?: string;
}

export interface QAResponse {
  answer: string;
  providerUsed: AIProviderKind;
  fallbackNote?: string;
}

export const QUICK_QUESTIONS: Array<{ id: string; label: string }> = [
  { id: 'who_owns', label: 'Who owns this wallet?' },
  { id: 'is_burner', label: 'Does this look like a throwaway wallet?' },
  { id: 'why_zero_reports', label: 'No scam reports — does that mean it is safe?' },
  { id: 'what_to_do', label: 'What should I check before sending?' },
];

export function buildGroundedContext(result: CheckResult): string {
  return JSON.stringify(
    {
      address: result.detected.raw,
      chain: result.detected.chain,
      format: result.detected.formatLabel,
      verdict: result.verdict,
      headline: result.headline,
      entityMatch: result.entityMatch
        ? {
            entity: result.entityMatch.entity,
            label: result.entityMatch.label,
            category: result.entityMatch.category,
            source: result.entityMatch.source,
          }
        : null,
      liveEntityTag: result.liveEntityTag,
      threatMatch: result.threatMatch
        ? {
            name: result.threatMatch.name,
            category: result.threatMatch.category,
            source: result.threatMatch.source,
          }
        : null,
      onChain: {
        status: result.onChain.status,
        txCount: result.onChain.txCount,
        balanceNative: result.onChain.balanceNative,
        symbol: result.onChain.nativeSymbol,
        isBrandNew: result.onChain.isBrandNew,
        isContract: result.onChain.isContract,
        burnerScore: result.onChain.burnerScore,
        burnerSignals: result.onChain.burnerSignals,
        knownCounterparties: result.onChain.knownCounterparties.map((c) => ({
          entity: c.entity.entity,
          direction: c.direction,
        })),
      },
      scamTriggers: result.scamTriggers,
      userContext: result.kwargs,
    },
    null,
    2,
  );
}

export function answerDeterministically(result: CheckResult, question: string): string {
  const q = question.toLowerCase();
  const isCoinbase = result.entityMatch?.entitySlug === 'coinbase';

  if (q.includes('who owns') || q.includes('whose') || q.includes('owner')) {
    if (result.entityMatch) {
      return `Publicly verified as ${result.entityMatch.entity} (${result.entityMatch.label}) via ${result.entityMatch.source}.`;
    }
    if (result.liveEntityTag) {
      return `Publicly labeled on ${result.onChain.explorerName} as "${result.liveEntityTag}".`;
    }
    if (result.threatMatch) {
      return `Flagged on ${result.threatMatch.source} as: ${result.threatMatch.name}. Do not send funds here.`;
    }
    return 'Unknown owner — there is no public record linking this address to any exchange, company, or person. Only send if you personally verified the recipient.';
  }

  if (q.includes('3 words') || q.includes('three words') || q.includes('read back') || q.includes('email')) {
    return (
      'NO — that is a known compromised-email trick, NOT proof they work at Coinbase. ' +
      'Scammers break into your personal email account first so they can read your outgoing email to security@coinbase.com and repeat your verification words back to you verbatim. ' +
      'Hang up immediately, do NOT send funds, and lock down your personal email password and active sessions from a clean device.'
    );
  }

  if (q.includes('coinbase') || q.includes('vault')) {
    if (isCoinbase) {
      return (
        `This address IS publicly labeled as ${result.entityMatch!.label} (${result.entityMatch!.source}). ` +
        'HOWEVER, real Coinbase Vaults are internal to your Coinbase account — Coinbase Support will NEVER ask you to withdraw coins on-chain to an external address or hot wallet to "protect" them.'
      );
    }
    return (
      `NO — ${result.detected.raw} is NOT a verified Coinbase wallet or Vault. ` +
      'It is an unattributed external address. Even though exchanges generate private per-user deposit addresses, Coinbase Vaults are 100% internal and NEVER require an on-chain withdrawal to an external address. ' +
      'If someone claiming to be Coinbase Support gave you this address, hang up — it is a scam.'
    );
  }

  if (q.includes('burner') || q.includes('throwaway') || q.includes('history')) {
    if (result.onChain.status !== 'ok') {
      return `Live blockchain lookup was unavailable (${result.onChain.errorMessage ?? 'network error'}), so we cannot score its on-chain history right now. Treat unverified addresses with extreme caution.`;
    }
    if (result.onChain.isBrandNew) {
      return (
        `YES — this address is completely brand new (0 prior transactions, 0 ${result.onChain.nativeSymbol}). ` +
        'Scammers generate fresh throwaway addresses offline in 1 second for each victim. Never trust a brand-new address given to you by a caller or "support" agent.'
      );
    }
    if (result.onChain.burnerSignals.length > 0) {
      return (
        `Strong burner/pass-through signs (score ${result.onChain.burnerScore}/100): ${result.onChain.burnerSignals.join(' ')} ` +
        `Total activity: ${result.onChain.txCount} tx(s), current balance ${result.onChain.balanceNative.toFixed(6)} ${result.onChain.nativeSymbol}.`
      );
    }
    return (
      `This wallet has ${result.onChain.txCount.toLocaleString()} transaction(s) and a balance of ${result.onChain.balanceNative.toFixed(6)} ${result.onChain.nativeSymbol}. ` +
      'Having history does NOT automatically mean it is safe—still verify who controls it before sending.'
    );
  }

  if (q.includes('0 scam') || q.includes('zero') || q.includes('safe') || q.includes('blacklist')) {
    return (
      'NO — having 0 scam reports does NOT mean an address is safe. ' +
      'Scammers generate brand-new addresses for every single victim, so no blacklist knows about them on day zero. ' +
      'Only send if YOU created the wallet yourself or independently verified the recipient out-of-band.'
    );
  }

  if (q.includes('what should i do') || q.includes('next')) {
    return result.nextSteps.map((s, i) => `${i + 1}. ${s}`).join('\n');
  }

  // General fallback strictly grounded in verified facts
  const parts: string[] = [
    `Verdict: ${result.headline}.`,
    result.subheadline,
  ];
  if (result.scamTriggers.length > 0) {
    parts.push(`Detected risk triggers: ${result.scamTriggers.join(' ')}`);
  }
  if (result.onChain.status === 'ok') {
    parts.push(
      `Live ${result.detected.chain} ledger: ${result.onChain.txCount} tx(s), current balance ${result.onChain.balanceNative.toFixed(6)} ${result.onChain.nativeSymbol}.`,
    );
  }
  return parts.join(' ');
}

const SYSTEM_PROMPT = `You are a calm, concise crypto scam-prevention assistant.
STRICT RULES:
1. You may ONLY cite facts present in the VERIFIED_FACTS JSON below.
2. NEVER guess or claim who owns an unattributed wallet address.
3. NEVER tell a user an unverified address is "safe".
4. If the user mentions Coinbase/exchange support, moving to a "Vault", reading back 3 verification words emailed to security@coinbase.com, Google Meet, or urgent phone calls, unambiguously tell them to STOP and hang up.
5. Keep answers to 2-4 plain-English sentences with zero jargon.`;

export async function askGroundedAI(
  result: CheckResult,
  question: string,
  config: AIProviderConfig = { provider: 'deterministic' },
): Promise<QAResponse> {
  const trimmedQ = question.trim();
  if (!trimmedQ) {
    return { answer: 'Ask a question about this address or what someone is telling you.', providerUsed: 'deterministic' };
  }

  const factsJson = buildGroundedContext(result);

  if (config.provider === 'gemini' && config.apiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(config.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: [
              {
                role: 'user',
                parts: [{ text: `VERIFIED_FACTS:\n${factsJson}\n\nUSER QUESTION:\n${trimmedQ}` }],
              },
            ],
          }),
        },
      );
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) return { answer: text, providerUsed: 'gemini' };
    } catch (err) {
      return {
        answer: answerDeterministically(result, trimmedQ),
        providerUsed: 'deterministic',
        fallbackNote: `Gemini call failed (${err instanceof Error ? err.message : 'error'}); used deterministic facts explainer.`,
      };
    }
  }

  if (config.provider === 'openai' && config.apiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.2,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: `VERIFIED_FACTS:\n${factsJson}\n\nUSER QUESTION:\n${trimmedQ}` },
          ],
        }),
      });
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content?.trim();
      if (text) return { answer: text, providerUsed: 'openai' };
    } catch (err) {
      return {
        answer: answerDeterministically(result, trimmedQ),
        providerUsed: 'deterministic',
        fallbackNote: `OpenAI call failed (${err instanceof Error ? err.message : 'error'}); used deterministic facts explainer.`,
      };
    }
  }

  if (config.provider === 'custom_proxy' && config.proxyUrl) {
    try {
      const res = await fetch(config.proxyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ systemPrompt: SYSTEM_PROMPT, verifiedFacts: JSON.parse(factsJson), question: trimmedQ }),
      });
      if (!res.ok) throw new Error(`Proxy HTTP ${res.status}`);
      const data = (await res.json()) as { answer?: string };
      if (data.answer?.trim()) {
        return { answer: data.answer.trim(), providerUsed: 'custom_proxy' };
      }
    } catch (err) {
      return {
        answer: answerDeterministically(result, trimmedQ),
        providerUsed: 'deterministic',
        fallbackNote: `Custom model proxy failed (${err instanceof Error ? err.message : 'error'}); used deterministic explainer.`,
      };
    }
  }

  return {
    answer: answerDeterministically(result, trimmedQ),
    providerUsed: 'deterministic',
  };
}
