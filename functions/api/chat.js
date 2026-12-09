/**
 * functions/api/chat.js
 * Cloudflare Pages / Workers Function para el Curador IA del Museo Itinerante (CPU — UNSM).
 *
 * Variables de entorno en Cloudflare Workers (Settings -> Variables and Secrets -> Secret):
 *  - GROQ_API_KEY   -> Groq (gratuito, con rotación automática ante HTTP 429 entre modelos)
 *  - GEMINI_API_KEY -> Google Gemini (respaldo gratuito opcional)
 */

const CORS_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function jsonResp(status, data) {
  return new Response(JSON.stringify(data), { status, headers: CORS_HEADERS });
}

function sanitizeKey(raw) {
  return String(raw || '').trim().replace(/^["']|["']$/g, '');
}

/** Limpia cualquier rastro de LaTeX crudo si el modelo desobedece las reglas de formato */
function cleanLatex(text) {
  return String(text || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/\\\[([\s\S]*?)\\\]/g, '$1')
    .replace(/\\\(([\s\S]*?)\\\)/g, '$1')
    .replace(/\$\$([\s\S]*?)\$\$/g, '$1')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\mathrm\{([^}]*)\}/g, '$1')
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)')
    .replace(/\\cdot/g, '·')
    .replace(/\\times/g, '×')
    .replace(/\\approx/g, '≈')
    .replace(/\\theta/g, 'θ')
    .replace(/\\mu/g, 'μ')
    .replace(/\\tau/g, 'τ')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\sin/g, 'sen')
    .replace(/\\cos/g, 'cos')
    .replace(/\\_/g, '_')
    .replace(/[{}]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

let cachedGroqModels = null;
let cachedAt = 0;

async function getGroqCandidateModels(apiKey, env) {
  if (env?.GROQ_MODEL) return [env.GROQ_MODEL];

  const now = Date.now();
  if (cachedGroqModels && cachedGroqModels.length && now - cachedAt < 10 * 60 * 1000) {
    return cachedGroqModels;
  }

  const preferredOrder = [
    'llama-3.3-70b-versatile',
    'llama-3.1-8b-instant',
    'meta-llama/llama-4-scout-17b-16e-instruct',
    'meta-llama/llama-4-maverick-17b-128e-instruct',
    'gemma2-9b-it',
    'qwen/qwen3-32b',
    'openai/gpt-oss-120b',
    'openai/gpt-oss-20b'
  ];

  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` }
    });
    if (res.ok) {
      const data = await res.json();
      const available = (data?.data || [])
        .map((m) => m.id)
        .filter((id) => id && !/whisper|tts|guard|embed|moderation|audio|prompt-guard|safeguard|orpheus|playai|compound/i.test(id));

      const ordered = [];
      for (const p of preferredOrder) {
        if (available.includes(p)) ordered.push(p);
      }
      for (const id of available) {
        if (!ordered.includes(id) && /llama|qwen|gemma|mixtral|gpt|deepseek|kimi|mistral/i.test(id)) {
          ordered.push(id);
        }
      }
      if (ordered.length) {
        cachedGroqModels = ordered;
        cachedAt = now;
        return ordered;
      }
    }
  } catch (_) {}

  return ['llama-3.1-8b-instant', 'llama-3.3-70b-versatile'];
}

async function callGroq(apiKey, systemPrompt, messages, maxTokens, env) {
  const models = await getGroqCandidateModels(apiKey, env);
  let lastErr = 'Groq error';

  // Probar hasta 5 modelos distintos en rotación automática si alguno responde 429 (rate limit) o 503
  for (const model of models.slice(0, 5)) {
    const isReasoning = /gpt-oss|qwen3|deepseek|r1/i.test(model);
    const payload = {
      model,
      temperature: 0.45,
      max_tokens: isReasoning ? Math.max(maxTokens, 700) : maxTokens,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.slice(-8)
      ]
    };
    if (/gpt-oss/i.test(model)) {
      payload.reasoning_effort = 'low';
    }

    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      const data = await res.json();
      const raw = data?.choices?.[0]?.message?.content || '';
      const reply = cleanLatex(raw);
      if (reply) {
        return { reply, provider: 'Curador IA', model };
      }
      lastErr = `Groq (${model}) empty reply`;
      continue;
    }

    let detail = '';
    try { detail = (await res.json())?.error?.message || ''; } catch (_) {}
    lastErr = `Groq (${model}) HTTP ${res.status}${detail ? ': ' + detail.slice(0, 120) : ''}`;

    // Si es clave inválida (401/403), no tiene sentido rotar modelos
    if (res.status === 401 || res.status === 403) break;
    // Si es 429 (rate limit), 500, 502, 503 o 404, continuar automáticamente al siguiente modelo
  }

  throw new Error(lastErr);
}

function normalizeGeminiContents(messages) {
  const mapped = messages.slice(-8).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    text: String(m.content || '').trim()
  })).filter((m) => m.text);

  while (mapped.length > 1 && mapped[0].role === 'model') {
    mapped.shift();
  }
  if (!mapped.length || mapped[0].role === 'model') {
    return [{ role: 'user', parts: [{ text: mapped[0]?.text || 'Hola' }] }];
  }

  const alternating = [];
  for (const m of mapped) {
    const prev = alternating[alternating.length - 1];
    if (prev && prev.role === m.role) {
      prev.parts[0].text += '\n' + m.text;
    } else {
      alternating.push({ role: m.role, parts: [{ text: m.text }] });
    }
  }
  return alternating;
}

async function callGemini(apiKey, systemPrompt, messages, env) {
  const candidates = [
    env?.GEMINI_MODEL,
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-1.5-flash'
  ].filter(Boolean);

  const contents = normalizeGeminiContents(messages);
  let lastErr = 'Gemini error';

  for (const model of candidates) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.45, maxOutputTokens: 450 }
      })
    });

    if (res.ok) {
      const data = await res.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const reply = cleanLatex(raw);
      if (reply) return { reply, provider: 'Gemini', model };
      lastErr = `Gemini (${model}) empty reply`;
      continue;
    }

    let detail = '';
    try { detail = (await res.json())?.error?.message || ''; } catch (_) {}
    lastErr = `Gemini (${model}) HTTP ${res.status}${detail ? ': ' + detail.slice(0, 140) : ''}`;
    if (/API key|permission|unregistered/i.test(detail)) break;
  }

  throw new Error(lastErr);
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (request.method !== 'POST') {
    return jsonResp(405, { error: 'Method not allowed' });
  }

  let body;
  try {
    body = await reqJson(request);
  } catch {
    return jsonResp(400, { error: 'Invalid JSON body' });
  }

  const systemPrompt = String(body.systemPrompt || '').slice(0, 12000);
  const audienceLevel = String(body.audienceLevel || 'estandar');
  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const cleanMessages = rawMessages
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && m.content)
    .map((m) => ({ role: m.role, content: String(m.content).slice(0, 1200) }));

  if (!cleanMessages.length) {
    return jsonResp(400, { error: 'Missing messages' });
  }

  const formatGuard =
    '\nREGLAS DE ESTILO Y FORMATO (eres un guía humano cercano conversando con un visitante frente a la vitrina):' +
    '\n- Habla de forma natural, cálida y directa, como en una charla real en el museo. Evita encabezados robóticos tipo "Funcionamiento:" o "Dato curioso:" y no suenes a enciclopedia.' +
    '\n- Responde exactamente a lo que preguntó el visitante (si saluda, agradece o pregunta algo fuera del museo como comida, fútbol o código, contesta con naturalidad y redirige amablemente hacia la exhibición).' +
    '\n- Respeta estrictamente las restricciones de seguridad y rigor de la ficha (por ejemplo, si una vitrina está cerrada por conservación o conservación de energía P = τ·ω).' +
    '\n- NUNCA uses LaTeX ni barras invertidas (PROHIBIDO \\[, \\], \\(, \\), \\frac, \\sin, \\cos, \\theta, \\mu, \\approx, $$).' +
    '\n- Si escribes una fórmula, usa solo texto plano y símbolos Unicode simples: θ, μ, ω, τ, ≈, ·, ², m/s², i = D₁/D₂, P = τ·ω.' +
    '\n- Sé breve y ágil porque el visitante lee de pie desde su celular.';

  const levelInstruction =
    audienceLevel === 'simple'
      ? `${formatGuard}\n- Nivel SIMPLE (niños y familias): responde en 2 o 3 oraciones muy cortas (máximo 55 palabras), sin fórmulas ni tecnicismos, usando ejemplos cotidianos.`
      : audienceLevel === 'tecnico'
        ? `${formatGuard}\n- Nivel TÉCNICO (universitario): responde en máximo 2 párrafos cortos (máximo 110 palabras) con leyes y ecuaciones en texto plano limpio (sin LaTeX).`
        : `${formatGuard}\n- Nivel GUÍA (público general): responde en 1 solo párrafo claro y ameno (máximo 75 palabras, lectura de 10 segundos).`;

  const maxTokens = audienceLevel === 'simple' ? 280 : audienceLevel === 'tecnico' ? 420 : 340;
  const fullSystem = `${systemPrompt}${levelInstruction}`;

  const groqKey = sanitizeKey(env?.GROQ_API_KEY);
  const geminiKey = sanitizeKey(env?.GEMINI_API_KEY);

  if (!groqKey && !geminiKey) {
    return jsonResp(200, { fallback: true, reason: 'no_api_key_configured' });
  }

  try {
    if (groqKey) {
      const out = await callGroq(groqKey, fullSystem, cleanMessages, maxTokens, env);
      return jsonResp(200, out);
    }
    const out = await callGemini(geminiKey, fullSystem, cleanMessages, env);
    return jsonResp(200, out);
  } catch (err) {
    // Si Groq falló y también hay GEMINI_API_KEY configurada, usar Gemini como respaldo antes de caer a offline
    if (groqKey && geminiKey) {
      try {
        const out = await callGemini(geminiKey, fullSystem, cleanMessages, env);
        return jsonResp(200, out);
      } catch (_) {}
    }
    return jsonResp(200, { fallback: true, reason: err.message, hasGroq: Boolean(groqKey) });
  }
}

async function reqJson(request) {
  return await request.json();
}
