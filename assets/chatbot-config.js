/**
 * chatbot-config.js
 * Punto único de configuración opcional para conectar un endpoint LLM externo
 * (por ejemplo Ollama local o un proxy serverless del equipo) SIN exponer claves en el repo.
 *
 * Por defecto (endpoint = null) opera el motor RAG semántico local (TF-IDF + contexto dinámico)
 * 100% autónomo en el navegador, sin API keys ni dependencias de terceros.
 */
export const CHATBOT_CONFIG = {
  /**
   * URL opcional de un endpoint compatible con POST JSON:
   *   Request:  { systemPrompt, messages, objectId }
   *   Response: { reply: "..." }  (o formato OpenAI choices[0].message.content)
   * Ejemplo Ollama local: "http://localhost:11434/v1/chat/completions"
   */
  endpoint: null,
  model: 'llama3.2',
  timeoutMs: 12000
};
