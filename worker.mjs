/**
 * worker.mjs
 * Cloudflare Worker con Static Assets (_site) + endpoint /api/chat con Groq (y respaldo Gemini)
 * para el Curador IA del Museo Itinerante de Física (CPU — UNSM).
 *
 * Variables secretas en Cloudflare Workers (Settings -> Variables and Secrets):
 *  - GROQ_API_KEY   (recomendada: Llama 3.3 70B Versatile, rápida y gratuita)
 *  - GEMINI_API_KEY (opcional: respaldo automático si Groq no está configurado o falla)
 */

const ALLOWED_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$|^https:\/\/[a-z0-9-]+\.(workers\.dev|netlify\.app|github\.io)$/i;

function corsHeaders(req) {
  const origin = req.headers.get('Origin') || '';
  const allowOrigin = ALLOWED_ORIGIN_RE.test(origin) ? origin : new URL(req.url).origin;
  return {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin'
  };
}

function jsonResp(req, status, data) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders(req) });
}

function sanitizeKey(raw) {
  return String(raw || '').trim().replace(/^["']|["']$/g, '');
}

let cachedGroqModel = null;

async function pickGroqModel(apiKey, env) {
  if (env?.GROQ_MODEL) return env.GROQ_MODEL;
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
      'qwen/qwen3-32b'
    ];
    for (const p of preferred) {
      if (ids.includes(p)) {
        cachedGroqModel = p;
        return p;
      }
    }
    const anyChat = ids.find((id) => /llama|qwen|gemma|mixtral|gpt|deepseek/i.test(id)) || ids[0];
    if (anyChat) {
      cachedGroqModel = anyChat;
      return anyChat;
    }
  }
  return 'llama-3.3-70b-versatile';
}

async function callGroq(apiKey, env, systemPrompt, messages, maxTokens = 420) {
  const model = await pickGroqModel(apiKey, env);
  const isReasoning = /gpt-oss|qwen3|deepseek|r1/i.test(model);
  const payload = {
    model,
    temperature: 0.52,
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
  return { reply, provider: 'Groq', model };
}

function normalizeGeminiContents(messages) {
  const mapped = messages
    .slice(-8)
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      text: String(m.content || '').trim()
    }))
    .filter((m) => m.text);

  while (mapped.length > 1 && mapped[0].role === 'model') mapped.shift();
  if (!mapped.length || mapped[0].role === 'model') {
    return [{ role: 'user', parts: [{ text: mapped[0]?.text || 'Hola' }] }];
  }

  const alternating = [];
  for (const m of mapped) {
    const prev = alternating[alternating.length - 1];
    if (prev && prev.role === m.role) prev.parts[0].text += '\n' + m.text;
    else alternating.push({ role: m.role, parts: [{ text: m.text }] });
  }
  return alternating;
}

async function callGemini(apiKey, env, systemPrompt, messages) {
  const candidates = [env?.GEMINI_MODEL, 'gemini-2.5-flash', 'gemini-2.0-flash'].filter(Boolean);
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
        generationConfig: { temperature: 0.5, maxOutputTokens: 450 }
      })
    });
    if (res.ok) {
      const data = await res.json();
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (reply) return { reply, provider: 'Gemini', model };
    }
    lastErr = `Gemini (${model}) HTTP ${res.status}`;
  }
  throw new Error(lastErr);
}

async function handleChat(req, env) {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(req) });
  }
  if (req.method !== 'POST') {
    return jsonResp(req, 405, { error: 'Method not allowed' });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResp(req, 400, { error: 'Invalid JSON body' });
  }

  const systemPrompt = String(body.systemPrompt || '').slice(0, 12000);
  const audienceLevel = String(body.audienceLevel || 'estandar');
  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const cleanMessages = rawMessages
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && m.content)
    .map((m) => ({ role: m.role, content: String(m.content).slice(0, 1200) }));

  if (!cleanMessages.length) {
    return jsonResp(req, 400, { error: 'Missing messages' });
  }

  const formatGuard =
    '\nREGLAS DE ESTILO Y FORMATO (eres un guía humano cercano conversando con un visitante frente a la vitrina):' +
    '\n- Habla de forma natural, cálida y directa, como en una charla real en el museo. Evita encabezados robóticos tipo "Funcionamiento:" o "Dato curioso:" y no suenes a enciclopedia.' +
    '\n- Responde exactamente a lo que preguntó el visitante (si saluda, agradece o pregunta algo fuera del museo como comida, fútbol o código, contesta con naturalidad y redirige amablemente hacia la exhibición).' +
    '\n- Respeta estrictamente las restricciones de seguridad y rigor de la ficha (por ejemplo, vitrina cerrada por conservación o conservación de energía P = τ·ω).' +
    '\n- NUNCA uses LaTeX ni barras invertidas (PROHIBIDO \\[, \\], \\(, \\), \\frac, \\sin, \\cos, \\theta, \\mu, \\approx, $$).' +
    '\n- Si escribes una fórmula, usa solo texto plano y símbolos Unicode simples: θ, μ, ω, τ, ≈, ·, ², m/s², i = D₁/D₂, P = τ·ω.' +
    '\n- Sé breve y ágil porque el visitante lee de pie desde su celular.';

  const levelInstruction =
    audienceLevel === 'simple'
      ? `${formatGuard}\n- Nivel SIMPLE (niños y familias): responde en 2 o 3 oraciones muy cortas (máximo 55 palabras), sin fórmulas ni tecnicismos, usando analogías cotidianas.`
      : audienceLevel === 'tecnico'
        ? `${formatGuard}\n- Nivel TÉCNICO (universitario): responde en máximo 2 párrafos cortos (máximo 110 palabras) con leyes y ecuaciones en texto plano limpio (sin LaTeX).`
        : `${formatGuard}\n- Nivel GUÍA (público general): responde en 1 solo párrafo claro y ameno (máximo 80 palabras, lectura rápida).`;

  const maxTokens = audienceLevel === 'simple' ? 280 : audienceLevel === 'tecnico' ? 440 : 350;
  const fullSystem = `${systemPrompt}${levelInstruction}`;

  const groqKey = sanitizeKey(env?.GROQ_API_KEY);
  const geminiKey = sanitizeKey(env?.GEMINI_API_KEY);

  if (!groqKey && !geminiKey) {
    return jsonResp(req, 200, { fallback: true, reason: 'no_api_key_configured' });
  }

  try {
    if (groqKey) {
      try {
        const out = await callGroq(groqKey, env, fullSystem, cleanMessages, maxTokens);
        return jsonResp(req, 200, out);
      } catch (groqErr) {
        if (!geminiKey) throw groqErr;
      }
    }
    const out = await callGemini(geminiKey, env, fullSystem, cleanMessages);
    return jsonResp(req, 200, out);
  } catch (err) {
    return jsonResp(req, 200, { fallback: true, reason: err.message });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Endpoint de IA (compatible con /api/chat y /.netlify/functions/chat)
    if (path === '/api/chat' || path === '/.netlify/functions/chat') {
      return handleChat(request, env);
    }

    // Rutas limpias para códigos QR: /objeto/movimiento-cuerpos -> /objeto/index.html
    if (/^\/objeto\/[^/]+\/?$/i.test(path) && !path.toLowerCase().endsWith('/index.html')) {
      const targetUrl = new URL('/objeto/index.html', url.origin);
      return env.ASSETS.fetch(new Request(targetUrl, request));
    }

    return env.ASSETS.fetch(request);
  }
};
