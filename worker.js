/**
 * worker.js
 * Entrypoint de Cloudflare Workers con Static Assets para el Museo Itinerante (CPU — UNSM).
 *  - POST /api/chat -> Curador IA (Groq / Gemini) leyendo GROQ_API_KEY desde env.
 *  - GET /objeto/:id -> Sirve /objeto/ con HTTP 200 preservando el slug en la URL para los QR.
 *  - Resto de rutas -> Assets estáticos compilados en _site/.
 */

import { onRequest as handleChat } from './functions/api/chat.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/api/chat' || url.pathname === '/.netlify/functions/chat') {
      return handleChat({ request, env, ctx });
    }

    // Reescritura limpia HTTP 200 sin 307: /objeto/plano-inclinado -> sirve /objeto/
    if (/^\/objeto\/[^/.]+\/?$/.test(url.pathname)) {
      const targetUrl = new URL('/objeto/', url.origin);
      return env.ASSETS.fetch(new Request(targetUrl, request));
    }

    return env.ASSETS.fetch(request);
  }
};
