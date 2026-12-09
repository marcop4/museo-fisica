/**
 * chatbot-config.js
 * Configuración híbrida sin API keys en el repositorio:
 *  - En Cloudflare Workers (*.workers.dev o dominio propio): consulta automáticamente /api/chat
 *    (usa GROQ_API_KEY o GEMINI_API_KEY guardada en Secrets de Cloudflare Workers).
 *  - En Netlify (*.netlify.app): consulta /.netlify/functions/chat.
 *  - En local (127.0.0.1 / localhost) o GitHub Pages: cae automáticamente al motor RAG local.
 */
const host = typeof window !== 'undefined' ? window.location.hostname : '';

const isStaticOnlyHost =
  host === '127.0.0.1' ||
  host === 'localhost' ||
  host.endsWith('.github.io');

const isNetlifyHost = host.endsWith('.netlify.app');

const defaultEndpoint = isStaticOnlyHost
  ? null
  : isNetlifyHost
    ? '/.netlify/functions/chat'
    : '/api/chat';

export const CHATBOT_CONFIG = {
  endpoint: (typeof window !== 'undefined' && window.MUSEO_CHAT_ENDPOINT) || defaultEndpoint,
  timeoutMs: 12000
};
