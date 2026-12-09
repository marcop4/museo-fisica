/**
 * netlify/functions/chat.mjs
 * Función serverless segura para el Curador IA del Museo Itinerante (CPU — UNSM).
 *
 * Soporta automáticamente cualquiera de estas dos variables en Netlify (Keys and Secrets):
 *  - GROQ_API_KEY   -> Llama 3.3 70B Versatile (gratuito, sin tarjeta, ultrarrápido)
 *  - GEMINI_API_KEY -> Google Gemini (gratuito, sin tarjeta)
 *
 * Si aún no se configuró ninguna clave o falla el proveedor, responde { fallback: true }
 * para que el frontend use automáticamente el motor RAG local sin errores.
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

let cachedGroqModel = null;

async function pickGroqModel(apiKey) {
  if (process.env.GROQ_MODEL) return process.env.GROQ_MODEL;
  if (cachedGroqModel) return cachedGroqModel;

  const res = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${apiKey}` }
  });
  if (res.ok) {
    const data = await res.json();
    const ids = (data?.data || [])
      .map((m) => m.id)
      .filter((id) => id && !/whisper|tts|guard|embed|moderation|audio|prompt-guard|safeguard/i.test(id));

    const preferred = [
      'llama-3.3-70b-versatile',
      'meta-llama/llama-4-maverick-17b-128e-instruct',
      'meta-llama/llama-4-scout-17b-16e-instruct',
      'llama-3.1-8b-instant',
      'openai/gpt-oss-20b',
      'openai/gpt-oss-120b',
      'qwen/qwen3-32b'
    ];
    for (const p of preferred) {
      if (ids.includes(p)) {
        cachedGroqModel = p;
        return p;
      }
    }
    const anyChat = ids.find((id) => /llama|qwen|gemma|mixtral|gpt|deepseek|kimi/i.test(id)) || ids[0];
    if (anyChat) {
      cachedGroqModel = anyChat;
      return anyChat;
    }
  }
  return 'llama-3.1-8b-instant';
}

async function callGroq(apiKey, systemPrompt, messages, maxTokens = 450) {
  const model = await pickGroqModel(apiKey);
  const isReasoning = /gpt-oss|qwen3|deepseek|r1/i.test(model);
  const payload = {
    model,
    temperature: 0.45,
    // Los modelos de razonamiento consumen tokens pensando antes de responder;
    // dar margen amplio para no cortar frases ni devolver respuesta vacía.
    max_tokens: isReasoning ? Math.max(maxTokens, 900) : maxTokens,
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
  if (!res.ok) {
    cachedGroqModel = null;
    let detail = '';
    try { detail = (await res.json())?.error?.message || ''; } catch (_) {}
    throw new Error(`Groq (${model}) HTTP ${res.status}${detail ? ': ' + detail.slice(0, 120) : ''}`);
  }
  const data = await res.json();
  const raw = data?.choices?.[0]?.message?.content || '';
  const reply = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (!reply) throw new Error(`Groq (${model}) empty reply`);
  return { reply, provider: 'Curador IA' };
}

function normalizeGeminiContents(messages) {
  // Gemini requiere iniciar con role 'user' y alternar 'user'/'model'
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

async function callGemini(apiKey, systemPrompt, messages) {
  const candidates = [
    process.env.GEMINI_MODEL,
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
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (reply) return { reply, provider: 'Gemini' };
      lastErr = `Gemini (${model}) empty reply`;
      continue;
    }

    let detail = '';
    try { detail = (await res.json())?.error?.message || ''; } catch (_) {}
    lastErr = `Gemini (${model}) HTTP ${res.status}${detail ? ': ' + detail.slice(0, 140) : ''}`;
    // Si la clave misma es inválida (400 API key not valid / 403), no seguir probando otros modelos
    if (/API key|permission|unregistered/i.test(detail)) break;
  }

  throw new Error(lastErr);
}

export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResp(405, { error: 'Method not allowed' });
  }

  let body;
  try {
    body = await req.json();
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
    '\n- Responde exactamente a lo que preguntó el visitante (si saluda o agradece, responde con naturalidad; si hace una pregunta específica, ve al grano sin repetir toda la ficha).' +
    '\n- Respeta estrictamente las restricciones de seguridad y rigor de la ficha (por ejemplo, si una vitrina está cerrada, acláralo con amabilidad y ofrece describir el efecto).' +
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

  const readEnv = (k) => {
    try {
      if (typeof Netlify !== 'undefined' && Netlify.env && typeof Netlify.env.get === 'function') {
        const v = Netlify.env.get(k);
        if (v) return v;
      }
    } catch (_) {}
    return process.env[k] || '';
  };

  const groqKey = sanitizeKey(readEnv('GROQ_API_KEY'));
  const geminiKey = sanitizeKey(readEnv('GEMINI_API_KEY'));

  if (!groqKey && !geminiKey) {
    return jsonResp(200, { fallback: true, reason: 'no_api_key_configured' });
  }

  try {
    if (groqKey) {
      const out = await callGroq(groqKey, fullSystem, cleanMessages, maxTokens);
      return jsonResp(200, out);
    }
    const out = await callGemini(geminiKey, fullSystem, cleanMessages);
    return jsonResp(200, out);
  } catch (err) {
    return jsonResp(200, { fallback: true, reason: err.message, hasGroq: Boolean(groqKey) });
  }
}
