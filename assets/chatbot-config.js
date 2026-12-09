/**
 * chatbot-config.js
 * Configuración híbrida sin API keys en el repositorio:
 *  - En Cloudflare Workers / Pages (*.workers.dev, *.pages.dev o dominio propio): consulta /api/chat
 *  - En Netlify (*.netlify.app): consulta /.netlify/functions/chat
 *  - En local (127.0.0.1 / localhost) o GitHub Pages: consulta el endpoint Groq de Workers
 *    (y si no hay internet o falla, cae automáticamente al motor RAG local).
 */
const hostname = typeof window !== 'undefined' ? window.location.hostname : '';

const isStaticOnlyHost =
  !hostname ||
  hostname === '127.0.0.1' ||
  hostname === 'localhost' ||
  hostname.endsWith('.github.io');

const isNetlifyHost = hostname.endsWith('.netlify.app');

const defaultEndpoint = isStaticOnlyHost
  ? 'https://museo-fisica.mapachecoa.workers.dev/api/chat'
  : isNetlifyHost
    ? '/.netlify/functions/chat'
    : '/api/chat';

export const CHATBOT_CONFIG = {
  endpoint: (typeof window !== 'undefined' && window.MUSEO_CHAT_ENDPOINT) || defaultEndpoint,
  timeoutMs: 12000
};
