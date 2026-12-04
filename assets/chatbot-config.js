/**
 * chatbot-config.js
 * Configuración híbrida sin API keys en el repositorio:
 *  - En Netlify (*.netlify.app o dominio propio): consulta automáticamente /.netlify/functions/chat
 *    (usa GROQ_API_KEY o GEMINI_API_KEY guardada en Keys & Secrets de Netlify).
 *  - En local o si aún no hay clave configurada: cae automáticamente al motor RAG TF-IDF local.
 */
const isStaticOnlyHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === '127.0.0.1' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname.endsWith('.github.io'));

export const CHATBOT_CONFIG = {
  endpoint: isStaticOnlyHost ? null : '/.netlify/functions/chat',
  timeoutMs: 12000
};
