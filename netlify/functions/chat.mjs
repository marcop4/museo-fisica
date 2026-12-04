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

async function callGroq(apiKey, systemPrompt, messages) {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
      temperature: 0.45,
      max_tokens: 450,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.slice(-8)
      ]
    })
  });
  if (!res.ok) {
    let detail = '';
    try { detail = (await res.json())?.error?.message || ''; } catch (_) {}
    throw new Error(`Groq HTTP ${res.status}${detail ? ': ' + detail.slice(0, 120) : ''}`);
  }
  const data = await res.json();
  const reply = data?.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error('Groq empty reply');
  return { reply, provider: 'Llama 3.3' };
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

  const systemPrompt = String(body.systemPrompt || '').slice(0, 8000);
  const audienceLevel = String(body.audienceLevel || 'estandar');
  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const cleanMessages = rawMessages
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && m.content)
    .map((m) => ({ role: m.role, content: String(m.content).slice(0, 1200) }));

  if (!cleanMessages.length) {
    return jsonResp(400, { error: 'Missing messages' });
  }

  const levelInstruction =
    audienceLevel === 'simple'
      ? '\nEstilo obligatorio: responde en español claro y amigable, ideal para escolares o público sin conocimientos previos, usando analogías cotidianas en máximo 2 párrafos cortos.'
      : audienceLevel === 'tecnico'
        ? '\nEstilo obligatorio: responde en español con rigor físico universitario, citando leyes, variables y ecuaciones clave en máximo 3 párrafos claros.'
        : '\nEstilo obligatorio: responde en español claro, cercano y didáctico como curador de museo en máximo 2 o 3 párrafos concisos.';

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
      const out = await callGroq(groqKey, fullSystem, cleanMessages);
      return jsonResp(200, out);
    }
    const out = await callGemini(geminiKey, fullSystem, cleanMessages);
    return jsonResp(200, out);
  } catch (err) {
    return jsonResp(200, { fallback: true, reason: err.message, hasGroq: Boolean(groqKey) });
  }
}
