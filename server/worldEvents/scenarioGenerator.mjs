import crypto from 'node:crypto';
import { fetchLiveHeadlines } from './rssFetcher.mjs';
import { FALLBACK_SCENARIOS, synthesizeScenarioFromHeadline } from './fallbackScenarios.mjs';

let cachedScenarios = [...FALLBACK_SCENARIOS];
let lastRefreshedAt = 0;

function validateScenarioShape(candidate) {
  if (!candidate || typeof candidate !== 'object') return false;
  if (!candidate.codename || !candidate.targetOrg || !candidate.briefing) return false;
  if (!candidate.modifier || !candidate.modifier.type) return false;
  if (!Array.isArray(candidate.nodes) || candidate.nodes.length < 4) return false;
  const hasVault = candidate.nodes.some((n) => n.kind === 'VAULT');
  return hasVault;
}

/**
 * Optionally uses Gemini or OpenAI to rewrite a real headline into a rich Traditional Chinese
 * parallel-world hacker heist scenario. Falls back deterministically if no key is set or API fails.
 */
export async function generateScenarioWithOptionalLLM(headline, source = 'Custom News', publishedAt = new Date().toISOString()) {
  const geminiKey = process.env.GEMINI_API_KEY || '';
  const openAiKey = process.env.OPENAI_API_KEY || '';

  const baseFallback = synthesizeScenarioFromHeadline(headline, source, publishedAt);
  if (!geminiKey && !openAiKey) {
    return baseFallback;
  }

  const prompt = `你是一款多人黑客社交推理遊戲《ZERO-DAY SYNDICATE》的劇本引擎。請將以下真實世界新聞改編為「架空平行機構」的 6 節點滲透劫案劇本（繁體中文），嚴格回傳 JSON，格式完全符合：
{
  "codename": "OP: 英文代號",
  "targetOrg": "架空平行機構名稱",
  "briefing": "80字以內繁體中文任務簡報，連結現實事件與本次潛入風險",
  "modifierType": "ZERO_DAY_STORM | CABLE_LATENCY_DRIFT | DUAL_VAULT_LOCKDOWN | AI_FORENSIC_SURGE",
  "modifierLabel": "簡短規則名稱",
  "modifierDescription": "簡短規則效果說明",
  "nodeNames": ["閘道名", "中繼1名", "中繼2名", "資料庫1名", "資料庫2或金庫A名", "核心金庫名"],
  "nodeIntels": ["情報1", "情報2", "情報3", "情報4", "情報5", "情報6"]
}
真實新聞標題：${headline}
來源：${source}`;

  try {
    let rawJsonText = '';

    if (geminiKey) {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
          signal: AbortSignal.timeout(7000),
        }
      );
      if (resp.ok) {
        const data = await resp.json();
        rawJsonText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      }
    } else if (openAiKey) {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
        }),
        signal: AbortSignal.timeout(7000),
      });
      if (resp.ok) {
        const data = await resp.json();
        rawJsonText = data?.choices?.[0]?.message?.content || '';
      }
    }

    if (!rawJsonText) return baseFallback;
    const parsed = JSON.parse(rawJsonText);
    const validModifiers = new Set([
      'ZERO_DAY_STORM',
      'CABLE_LATENCY_DRIFT',
      'DUAL_VAULT_LOCKDOWN',
      'AI_FORENSIC_SURGE',
    ]);
    const modType = validModifiers.has(parsed.modifierType)
      ? parsed.modifierType
      : baseFallback.modifier.type;

    const mergedNodes = baseFallback.nodes.map((node, idx) => ({
      ...node,
      name: Array.isArray(parsed.nodeNames) && parsed.nodeNames[idx] ? String(parsed.nodeNames[idx]) : node.name,
      classifiedIntel:
        Array.isArray(parsed.nodeIntels) && parsed.nodeIntels[idx]
          ? String(parsed.nodeIntels[idx])
          : node.classifiedIntel,
      kind: modType === 'DUAL_VAULT_LOCKDOWN' && idx >= 4 ? 'VAULT' : node.kind,
    }));

    const llmScenario = {
      ...baseFallback,
      id: `llm-${crypto.createHash('sha1').update(headline).digest('hex').slice(0, 8)}`,
      isLlmGenerated: true,
      codename: String(parsed.codename || baseFallback.codename),
      targetOrg: String(parsed.targetOrg || baseFallback.targetOrg),
      briefing: String(parsed.briefing || baseFallback.briefing),
      modifier: {
        type: modType,
        label: String(parsed.modifierLabel || baseFallback.modifier.label),
        description: String(parsed.modifierDescription || baseFallback.modifier.description),
      },
      nodes: mergedNodes,
    };

    return validateScenarioShape(llmScenario) ? llmScenario : baseFallback;
  } catch {
    return baseFallback;
  }
}

export async function getWorldScenarios(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && now - lastRefreshedAt < 1000 * 60 * 5 && cachedScenarios.length > 0) {
    return cachedScenarios;
  }

  lastRefreshedAt = now;
  const headlines = await fetchLiveHeadlines();
  if (headlines.length === 0) {
    cachedScenarios = [...FALLBACK_SCENARIOS];
    return cachedScenarios;
  }

  const liveScenarios = [];
  for (let i = 0; i < Math.min(4, headlines.length); i++) {
    const item = headlines[i];
    // Use LLM on the top headline if key is configured, rule-synth on the rest for speed
    if (i === 0 && (process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY)) {
      liveScenarios.push(await generateScenarioWithOptionalLLM(item.headline, item.source, item.publishedAt));
    } else {
      liveScenarios.push(synthesizeScenarioFromHeadline(item.headline, item.source, item.publishedAt));
    }
  }

  cachedScenarios = [...liveScenarios, ...FALLBACK_SCENARIOS];
  return cachedScenarios;
}
