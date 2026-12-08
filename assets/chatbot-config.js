/**
 * chatbot-config.js
 * Configuración híbrida sin API keys en el repositorio:
 *  - En Cloudflare Pages (*.pages.dev o dominio propio): consulta /api/chat
 *  - En Netlify (*.netlify.app): consulta /.netlify/functions/chat
 *  - En local o GitHub Pages: cae automáticamente al motor RAG TF-IDF local.
 */
const hostname = typeof window !== 'undefined' ? window.location.hostname : '';

const isStaticOnlyHost =
  !hostname ||
  hostname === '127.0.0.1' ||
  hostname === 'localhost' ||
  hostname.endsWith('.github.io');

const isNetlifyHost = hostname.endsWith('.netlify.app');

export const CHATBOT_CONFIG = {
  endpoint: isStaticOnlyHost
    ? null
    : isNetlifyHost
      ? '/.netlify/functions/chat'
      : '/api/chat',
  timeoutMs: 12000
};
