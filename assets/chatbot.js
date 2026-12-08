/**
 * chatbot.js
 * Componente único y reutilizable de Chatbot IA con contexto dinámico para el Museo Itinerante (CPU — UNSM).
 *
 * Modos de operación:
 *  - mode = "general": Guía general del museo (conoce todos los objetos de objetos.json).
 *  - mode = "object" : Guía enfocado en /objeto/:id (inyecta automáticamente objeto + contexto_ia en el system prompt).
 *
 * Motor híbrido sin API keys personales:
 *  1) Si CHATBOT_CONFIG.endpoint está configurado, envía { systemPrompt, messages } al LLM externo.
 *  2) Por defecto (o como respaldo automático), ejecuta un motor RAG semántico local (TF-IDF + similitud coseno
 *     + clasificación de intención + comparador multi-maqueta + guardrails de dominio).
 */

import { CHATBOT_CONFIG } from './chatbot-config.js';

const STOPWORDS = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'al', 'a', 'en', 'con', 'por',
  'para', 'que', 'es', 'son', 'se', 'su', 'sus', 'como', 'mas', 'pero', 'si', 'no', 'o', 'y', 'e',
  'este', 'esta', 'esto', 'estos', 'estas', 'ese', 'esa', 'eso', 'que', 'cual', 'cuales', 'quien',
  'donde', 'cuando', 'muy', 'ya', 'hay', 'ser', 'tiene', 'tienen', 'hace', 'hacen', 'puede', 'pueden',
  'sobre', 'entre', 'desde', 'hasta', 'hacia', 'sin', 'me', 'te', 'le', 'nos', 'mi', 'tu', 'lo', 'les'
]);

const SECTION_LABELS = {
  resumen_sencillo: 'Explicación sencilla',
  funcionamiento: 'Funcionamiento físico',
  partes: 'Componentes y piezas',
  formulas: 'Fórmulas y leyes',
  historia: 'Historia científica',
  experimento: 'Qué observar / Experimento',
  curiosidades: 'Dato curioso',
  invertir_corriente: 'Inversión de la corriente',
  distancia_alambre: 'Efecto de la distancia',
  apagar_corriente: 'Circuito abierto',
  regla_mano_derecha: 'Regla de la mano derecha'
};

const CIRCUIT_QUESTIONS = [
  ['invertir_corriente', /\b(?:inviert\w*|invert\w*|sentido contrario|cambi\w* (?:el sentido|la direccion))\b/],
  ['distancia_alambre', /\b(?:acerc\w*|alej\w*|distancia|mas (?:cerca|lejos))\b/],
  ['apagar_corriente', /\b(?:apag\w*|desconect\w*|sin corriente|circuito abierto|abr\w* el circuito)\b/]
];

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(str) {
  return normalizeText(str)
    .split(' ')
    .filter((w) => w.length > 2 && !STOPWORDS.has(w))
    .map((w) => (w.length > 5 ? w.slice(0, -1) : w));
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanLatexToReadable(str) {
  return String(str || '')
    .replace(/\\\[|\\\]|\\\(|\\\)|\$\$/g, '')
    .replace(/\\bigl|\\bigr|\\left|\\right|\\;|\\,|\\!/g, '')
    .replace(/\{\\rm\s*([^}]+)\}/g, '$1')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)')
    .replace(/\\sin/g, 'sen')
    .replace(/\\cos/g, 'cos')
    .replace(/\\theta/g, 'θ')
    .replace(/\\mu/g, 'μ')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\Phi/g, 'Φ')
    .replace(/\\approx/g, '≈')
    .replace(/\\times|\\cdot/g, '·')
    .replace(/\\propto/g, '∝')
    .replace(/\^\{2\}|\^2/g, '²')
    .replace(/_\{([^}]+)\}/g, '$1');
}

function formatMessageHtml(text) {
  return escapeHtml(cleanLatexToReadable(text))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br />');
}

/**
 * Construye el prompt del sistema dinámicamente según el modo y el objeto actual.
 */
export function buildSystemPrompt({ mode, object, allObjects, museo }) {
  const museoNombre = museo?.nombre || 'Museo Itinerante de Ciencia y Tecnología (CPU — UNSM)';
  const sede = museo?.sede || 'CPU — Universidad Nacional de San Martín, Tarapoto';

  if (mode === 'object' && object) {
    const ctx = object.contexto_ia || {};
    const ctxText = typeof ctx === 'string'
      ? ctx
      : Object.entries(ctx)
          .filter(([k]) => k !== 'preguntas_sugeridas')
          .map(([k, v]) => `- ${SECTION_LABELS[k] || k}: ${v}`)
          .join('\n');

    return [
      `Eres el Curador Virtual con IA del ${museoNombre} (${sede}).`,
      `El visitante acaba de escanear el código QR frente a la maqueta "${object.nombre}" (${object.codigo || object.id}, Sala: ${object.sala}).`,
      `Descripción general: ${object.descripcion}`,
      object.formula ? `Fórmula clave: ${object.formula}` : '',
      `--- CONTEXTO OFICIAL INYECTADO (contexto_ia) ---`,
      ctxText,
      `--- REGLAS ---`,
      `1. Responde enfocado en "${object.nombre}" usando prioritariamente el contexto oficial.`,
      `2. Adapta el nivel de lenguaje si el visitante pide una explicación sencilla o técnica.`,
      `3. Si el visitante pregunta por otra maqueta del museo o pide comparaciones, puedes cruzar información del catálogo general.`,
      `4. Interpreta «este proyecto» o «esta maqueta» como la exhibición actual y responde con una explicación breve. En las preguntas de seguimiento, usa el contexto de la conversación.`,
      `5. Si pregunta temas ajenos al museo o la física, redirige cordialmente hacia la exhibición.`
    ].filter(Boolean).join('\n');
  }

  const listado = (allObjects || [])
    .map((o) => `• ${o.nombre} (${o.sala}): ${o.descripcion}`)
    .join('\n');

  return [
    `Eres el Guía General con IA del ${museoNombre} (${sede}).`,
    `Tu función es orientar a visitantes sobre las salas temáticas y responder consultas sobre cualquiera de las ${(allObjects || []).length} maquetas del museo:`,
    listado,
    `--- REGLAS ---`,
    `1. Identifica a qué maqueta o sala se refiere la consulta y responde con claridad científica.`,
    `2. Sugiere recorridos entre salas (Mecánica, Termodinámica, Electricidad y Electromagnetismo).`,
    `3. Mantén el enfoque exclusivamente en la divulgación científica y el museo.`
  ].join('\n');
}

/**
 * Índice TF-IDF ligero sobre todos los bloques de contexto_ia para recuperación RAG en cliente.
 */
class LocalRagEngine {
  constructor(allObjects) {
    this.objects = allObjects || [];
    this.chunks = [];
    this.df = new Map();

    for (const obj of this.objects) {
      const ctx = obj.contexto_ia || {};
      const entries = typeof ctx === 'string'
        ? [['funcionamiento', ctx]]
        : Object.entries(ctx).filter(([k]) => k !== 'preguntas_sugeridas');

      // También indexar la descripción principal
      entries.unshift(['descripcion', obj.descripcion]);

      for (const [field, text] of entries) {
        if (!text) continue;
        const fullText = `${obj.nombre} ${obj.sala} ${text}`;
        const tokens = tokenize(fullText);
        const tf = new Map();
        for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
        for (const t of tf.keys()) this.df.set(t, (this.df.get(t) || 0) + 1);

        this.chunks.push({
          objectId: obj.id,
          objectName: obj.nombre,
          sala: obj.sala,
          field,
          text: String(text),
          tf,
          len: Math.max(1, tokens.length)
        });
      }
    }
  }

  scoreChunk(queryTokens, chunk, focusObjectId) {
    if (!queryTokens.length) return 0;
    const N = Math.max(1, this.chunks.length);
    let score = 0;
    for (const qt of queryTokens) {
      const freq = chunk.tf.get(qt) || 0;
      if (freq > 0) {
        const idf = Math.log(1 + N / (1 + (this.df.get(qt) || 1)));
        score += (freq / Math.sqrt(chunk.len)) * idf;
      }
    }
    if (focusObjectId && chunk.objectId === focusObjectId) {
      score *= 1.55;
    }
    return score;
  }

  findMentionedObjects(query) {
    const nq = normalizeText(query);
    return this.objects.filter((obj) => {
      const words = normalizeText(obj.nombre)
        .split(' ')
        .filter((w) => w.length > 3 && !['maquina', 'mundo', 'cuerpos', 'potencia', 'electrico'].includes(w));
      return words.some((w) => nq.includes(w));
    });
  }

  answer(query, { mode, object, audienceLevel }) {
    const nq = normalizeText(query);
    const mentioned = this.findMentionedObjects(query);
    const targetObj = mentioned.length === 1 ? mentioned[0] : (mode === 'object' ? object : mentioned[0] || null);

    // 1. Saludos cortos
    if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal)\b/.test(nq) && nq.split(' ').length <= 4) {
      if (mode === 'object' && object) {
        return {
          reply: `¡Hola! Estás frente a **${object.nombre}** (${object.sala}). Pregúntame cómo funciona, qué piezas tiene, cuál es su fórmula o pídeme que te lo explique de forma sencilla.`,
          source: object.nombre
        };
      }
      return {
        reply: `¡Bienvenido al Museo Itinerante de Física (CPU — UNSM)! Tenemos **${this.objects.length} maquetas** en 3 salas (Mecánica, Termodinámica y Electricidad). ¿Sobre cuál deseas preguntar?`,
        source: 'Guía General del Museo'
      };
    }

    // 2. Comparación entre dos maquetas
    if ((nq.includes('compar') || nq.includes('diferenc') || nq.includes('versus') || nq.includes(' vs ')) && mentioned.length >= 2) {
      const [a, b] = mentioned;
      const fa = a.contexto_ia?.resumen_sencillo || a.descripcion;
      const fb = b.contexto_ia?.resumen_sencillo || b.descripcion;
      return {
        reply: `Comparación directa en el Museo:\n\n• **${a.nombre}** (${a.sala} · \`${a.formula || ''}\`): ${fa}\n\n• **${b.nombre}** (${b.sala} · \`${b.formula || ''}\`): ${fb}`,
        source: `${a.nombre} + ${b.nombre}`
      };
    }

    // 3. Listado de maquetas / salas / ubicación
    if (nq.includes('que maquetas') || nq.includes('cuantas maquetas') || nq.includes('lista') || nq.includes('salas')) {
      const grouped = {};
      for (const o of this.objects) {
        grouped[o.sala] = grouped[o.sala] || [];
        grouped[o.sala].push(o.nombre);
      }
      const lines = Object.entries(grouped).map(([s, list]) => `• **${s}:** ${list.join(', ')}`).join('\n');
      return {
        reply: `El Museo Itinerante reúne **${this.objects.length} maquetas experimentales**:\n\n${lines}\n\nPuedes preguntarme por cualquiera de ellas.`,
        source: 'Catálogo General'
      };
    }

    const asksLocation = /\b(?:donde queda|(?:ubicacion|direccion) (?:del museo|de la sede)|cpu|unsm)\b/.test(nq)
      || /^(?:cual es la )?(?:ubicacion|direccion)$/.test(nq);
    if (asksLocation) {
      return {
        reply: `El **Museo Itinerante de Ciencia y Tecnología** (convenio **UNSM – CONCYTEC**) se encuentra en el **Complejo Universitario CPU de la Universidad Nacional de San Martín**, en **Jr. Orellana N.° 575, Tarapoto, San Martín**.`,
        source: 'Información de Sede CPU — UNSM'
      };
    }

    // 4. Intenciones directas sobre un objeto específico (sencillo, fórmula, historia, piezas, experimento, curiosidad)
    if (targetObj && targetObj.contexto_ia && typeof targetObj.contexto_ia === 'object') {
      const ctx = targetObj.contexto_ia;
      const question = nq.replace(/^por favor | por favor$/g, '');
      const inCurrentExhibit = mode === 'object' && targetObj.id === object?.id;

      if (inCurrentExhibit) {
        const asksOverview = /^(?:(?:dime|cuentame|explicame|me puedes (?:decir|contar|explicar)) )?de que (?:se )?trata(?: (?:este proyecto|esta maqueta|este experimento))?$/.test(question)
          || /^(?:dime|cuentame|hablame|explicame)(?: (?:todo|algo))? (?:sobre |de |acerca de )?(?:este (?:proyecto|experimento|montaje)|esta (?:maqueta|experiencia)|esto|eso)$/.test(question)
          || /^(?:cuentame|explicamelo)$/.test(question);

        if (asksOverview) {
          const paragraphs = [ctx.resumen_sencillo || targetObj.descripcion];
          if (audienceLevel !== 'simple') paragraphs.push(ctx.historia, ctx.experimento);
          if (audienceLevel === 'tecnico') paragraphs.push(ctx.formulas);
          return {
            reply: paragraphs.filter(Boolean).join('\n\n'),
            source: targetObj.nombre
          };
        }

        if (/^(?:dime|cuentame|hablame) mas(?: (?:sobre|de) (?:este proyecto|esta maqueta|este experimento|esto))?$/.test(question)) {
          return {
            reply: audienceLevel === 'simple'
              ? ctx.curiosidades || ctx.resumen_sencillo || targetObj.descripcion
              : [ctx.funcionamiento || targetObj.descripcion, ctx.curiosidades].filter(Boolean).join('\n\n'),
            source: targetObj.nombre
          };
        }

        if (targetObj.ruta_simulador && /\b(?:simulador|simulacion|3d)\b/.test(question)
            && (/\b(?:abrir|abro|entrar|ver|veo|encuentro|acceder|accedo|quiero ir|donde esta)\b/.test(question)
              || /^(?:simulador|simulacion|3d)$/.test(question))) {
          return {
            reply: ['Pulsa **Abrir Simulador 3D** en la ficha.', ctx.experimento].filter(Boolean).join(' '),
            source: targetObj.nombre
          };
        }

        if (ctx.regla_mano_derecha && /\bmano derecha\b/.test(question)) {
          return { reply: ctx.regla_mano_derecha, source: targetObj.nombre };
        }

        const hasCircuitTopic = /\b(?:corriente|alambre|conductor|circuito|brujula|aguja)\b/.test(question);
        const isShortFollowUp = /^(?:(?:y )?si|que (?:pasa|ocurre|cambia) si) (?:(?:lo|la|le) )?(?:invierto|acerco|alejo|apago|desconecto)$/.test(question);
        if (hasCircuitTopic || isShortFollowUp) {
          const match = CIRCUIT_QUESTIONS.find(([field, pattern]) => ctx[field] && pattern.test(question));
          if (match) return { reply: ctx[match[0]], source: targetObj.nombre };
        }
      }

      if (/sencill|facil|nino|simple|resum|en pocas palabras/.test(nq)) {
        return {
          reply: `**${targetObj.nombre}:**\n${ctx.resumen_sencillo || targetObj.descripcion}`,
          source: targetObj.nombre
        };
      }
      if (/formul|ecuacion|matem|calcul|ley|leyes|cuantos volt|velocidad|aceleracion/.test(nq) && ctx.formulas) {
        return {
          reply: `**Fórmulas y leyes de ${targetObj.nombre}:**\n${ctx.formulas}`,
          source: `${targetObj.nombre} · Fórmulas`
        };
      }
      if (/histori|invent|\bano\b|origen|quien (?:lo |la )?(?:descub|cre|constru|disen)|galileo|newton|crookes|faraday|thomson|wimshurst|heron/.test(nq) && ctx.historia) {
        return {
          reply: `**Historia de ${targetObj.nombre}:**\n${ctx.historia}`,
          source: `${targetObj.nombre} · Historia`
        };
      }
      if (/parte|pieza|component|hecho|material|vidrio|cristal|liquido|disco|bobina/.test(nq) && ctx.partes) {
        return {
          reply: `**Componentes de ${targetObj.nombre}:**\n${ctx.partes}`,
          source: `${targetObj.nombre} · Componentes`
        };
      }
      if (/experim|probar|observar|hacer (?:la prueba|la demostracion)|tocar|girar|mover/.test(nq) && ctx.experimento) {
        return {
          reply: `**Qué observar en ${targetObj.nombre}:**\n${ctx.experimento}`,
          source: `${targetObj.nombre} · Experimento`
        };
      }
      if (/curios|dato|perpetu|verdad|vacio|globo|cohete|hogar|casa/.test(nq) && ctx.curiosidades) {
        return {
          reply: `**Dato curioso sobre ${targetObj.nombre}:**\n${ctx.curiosidades}`,
          source: `${targetObj.nombre} · Curiosidad`
        };
      }
      if (/como funciona|funciona|por que|explica|sirve|que es|que demuestra/.test(nq) && ctx.funcionamiento) {
        const explanation = audienceLevel === 'simple' && ctx.resumen_sencillo
          ? ctx.resumen_sencillo
          : ctx.funcionamiento;
        const prefix = audienceLevel === 'tecnico' && ctx.formulas
          ? `${explanation}\n\n**Base matemática:** ${ctx.formulas}`
          : explanation;
        return {
          reply: `**${targetObj.nombre}:**\n${prefix}`,
          source: `${targetObj.nombre} · Funcionamiento`
        };
      }
    }

    // 5. Recuperación RAG TF-IDF sobre todos los chunks
    const qTokens = tokenize(query);
    const focusId = targetObj ? targetObj.id : null;
    const ranked = this.chunks
      .map((c) => ({ chunk: c, score: this.scoreChunk(qTokens, c, focusId) }))
      .filter((x) => x.score > 0.18)
      .sort((a, b) => b.score - a.score);

    if (ranked.length > 0) {
      const top = ranked[0].chunk;
      const second = ranked.find((r) => r.chunk.objectId === top.objectId && r.chunk.field !== top.field && r.score > ranked[0].score * 0.45);
      let reply = `**${top.objectName}** (${SECTION_LABELS[top.field] || top.sala}):\n${top.text}`;
      if (second && audienceLevel !== 'simple') {
        reply += `\n\n${second.chunk.text}`;
      }
      return {
        reply,
        source: top.objectName
      };
    }

    // 6. Guardrail de dominio (evita responder cosas fuera del museo)
    if (mode === 'object' && object) {
      return {
        reply: `Soy el Curador Virtual enfocado en **${object.nombre}** y las maquetas del Museo Itinerante (CPU — UNSM). Esa consulta parece estar fuera de mi guía, pero puedo explicarte cómo funciona **${object.nombre}**, sus piezas, su historia o sus fórmulas físicas.`,
        source: object.nombre
      };
    }
    return {
      reply: `Mi especialidad son las **${this.objects.length} maquetas del Museo Itinerante de Física (CPU — UNSM)**. Pregúntame por ejemplo sobre *El Plano Inclinado*, *El Pájaro Bebedor*, el *Inductor de Thomson* o el *Radiómetro de Crookes*.`,
      source: 'Museo Itinerante'
    };
  }
}

export class MuseumChatbot {
  /**
   * @param {Object} opts
   * @param {HTMLElement} opts.container - Elemento donde se monta el chatbot
   * @param {'general'|'object'} opts.mode - Modo guía general o enfocado en un objeto QR
   * @param {Object|null} opts.object - Objeto actual (cuando mode === 'object')
   * @param {Array} opts.allObjects - Catálogo completo de objetos.json
   * @param {Object} opts.museo - Metadatos institucionales del museo
   * @param {boolean} opts.compact - Estilo compacto para drawer flotante
   */
  constructor({ container, mode = 'general', object = null, allObjects = [], museo = {}, compact = false, thumbUrl = null }) {
    this.container = container;
    this.mode = mode;
    this.object = object;
    this.allObjects = allObjects;
    this.museo = museo;
    this.compact = compact;
    this.thumbUrl = thumbUrl;
    this.audienceLevel = 'estandar';
    this.messages = [];
    this.rag = new LocalRagEngine(allObjects);
    this.systemPrompt = buildSystemPrompt({ mode, object, allObjects, museo });
    window.__museumChatbot = this;

    this.initWelcome();
    this.renderShell();
    this.renderMessages();
    this.bindEvents();
  }

  initWelcome() {
    if (this.mode === 'object' && this.object) {
      this.messages.push({
        role: 'assistant',
        text: `¡Hola! Estás frente a **${this.object.nombre}**. Pregúntame cómo funciona, qué fórmula la rige, su historia o qué observar en la vitrina.`,
        source: '',
        time: this.now()
      });
    } else {
      this.messages.push({
        role: 'assistant',
        text: `¡Bienvenido al **Museo Itinerante de Física**! Puedo responder dudas sobre cualquiera de las **${this.allObjects.length} maquetas** o sugerirte qué sala explorar.`,
        source: '',
        time: this.now()
      });
    }
  }

  now() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  getSuggestions() {
    if (this.mode === 'object' && this.object?.contexto_ia?.preguntas_sugeridas?.length) {
      return this.object.contexto_ia.preguntas_sugeridas;
    }
    return [
      '¿Qué maquetas tiene el museo?',
      '¿Cómo funciona El Pájaro Bebedor?',
      'Compara el Transformador y el Inductor de Thomson',
      '¿Dónde queda el museo?'
    ];
  }

  renderShell() {
    const title = this.mode === 'object' && this.object
      ? this.object.nombre
      : 'Guía del Museo';
    const subtitle = this.mode === 'object' && this.object
      ? `${this.object.codigo || ''} · ${this.object.sala}`.replace(/^ · /, '')
      : 'Museo Itinerante · UNSM';
    const avatarHtml = this.thumbUrl
      ? `<img src="${escapeHtml(this.thumbUrl)}" alt="${escapeHtml(title)}" />`
      : 'IA';

    const hasSpeech = 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;

    this.container.innerHTML = `
      <div class="mchat-shell ${this.compact ? 'is-compact' : ''}">
        <div class="mchat-header">
          <div class="mchat-id">
            <span class="mchat-avatar" aria-hidden="true">${avatarHtml}</span>
            <div>
              <div class="mchat-title">${escapeHtml(title)}</div>
              <div class="mchat-sub"><span class="mchat-dot"></span>${escapeHtml(subtitle)}</div>
            </div>
          </div>
          <div class="mchat-level" role="group" aria-label="Nivel de explicación">
            <button type="button" class="mchat-lvl" data-lvl="simple" title="Explicación sencilla">Simple</button>
            <button type="button" class="mchat-lvl active" data-lvl="estandar" title="Explicación equilibrada">Guía</button>
            <button type="button" class="mchat-lvl" data-lvl="tecnico" title="Enfoque técnico con fórmulas">Técnico</button>
          </div>
        </div>

        <div class="mchat-chips" id="mchat-chips">
          ${this.getSuggestions().map((q) => `<button type="button" class="mchat-chip" data-q="${escapeHtml(q)}">${escapeHtml(q)}</button>`).join('')}
        </div>

        <div class="mchat-messages" id="mchat-messages" aria-live="polite"></div>

        <form class="mchat-form" id="mchat-form">
          <input type="text" class="mchat-input" id="mchat-input" placeholder="Pregunta sobre ${this.mode === 'object' && this.object ? escapeHtml(this.object.nombre) : 'cualquier maqueta'}..." autocomplete="off" />
          ${hasSpeech ? `<button type="button" class="mchat-mic" id="mchat-mic" title="Preguntar por voz" aria-label="Preguntar por voz">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
          </button>` : ''}
          <button type="submit" class="mchat-send" aria-label="Enviar pregunta">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
          </button>
        </form>
      </div>
    `;
  }

  renderMessages() {
    const box = this.container.querySelector('#mchat-messages');
    box.innerHTML = this.messages.map((m) => `
      <div class="mchat-msg ${m.role}">
        <div class="mchat-bubble">${formatMessageHtml(m.text)}</div>
        <div class="mchat-meta">
          ${m.source ? `<span class="mchat-src">${escapeHtml(m.source)}</span>` : ''}
          <span>${m.time}</span>
        </div>
      </div>
    `).join('');
    box.scrollTop = box.scrollHeight;
  }

  async askRemoteEndpoint() {
    if (!CHATBOT_CONFIG.endpoint) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CHATBOT_CONFIG.timeoutMs);
    try {
      // this.messages ya incluye el último mensaje del usuario recién agregado
      const history = this.messages.slice(-8).map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.text
      }));
      const res = await fetch(CHATBOT_CONFIG.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          objectId: this.object?.id || null,
          audienceLevel: this.audienceLevel,
          systemPrompt: this.systemPrompt,
          messages: history
        })
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data.fallback) return null;
      const text = data.reply || data.choices?.[0]?.message?.content;
      return text ? { reply: text.trim(), source: this.object?.nombre || 'Museo Itinerante' } : null;
    } catch (_) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async handleUserQuery(rawText) {
    const text = rawText.trim();
    if (!text) return;

    this.messages.push({ role: 'user', text, time: this.now() });
    this.renderMessages();

    // Indicador de pensamiento
    const box = this.container.querySelector('#mchat-messages');
    const typing = document.createElement('div');
    typing.className = 'mchat-msg assistant';
    typing.innerHTML = '<div class="mchat-bubble mchat-typing"><span></span><span></span><span></span></div>';
    box.appendChild(typing);
    box.scrollTop = box.scrollHeight;

    let result = await this.askRemoteEndpoint();
    if (!result) {
      await new Promise((r) => setTimeout(r, 260));
      result = this.rag.answer(text, {
        mode: this.mode,
        object: this.object,
        audienceLevel: this.audienceLevel
      });
    }

    typing.remove();
    this.messages.push({
      role: 'assistant',
      text: result.reply,
      source: result.source,
      time: this.now()
    });
    this.renderMessages();
  }

  bindEvents() {
    const form = this.container.querySelector('#mchat-form');
    const input = this.container.querySelector('#mchat-input');

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const val = input.value;
      input.value = '';
      this.handleUserQuery(val);
    });

    this.container.querySelectorAll('.mchat-chip').forEach((btn) => {
      btn.addEventListener('click', () => this.handleUserQuery(btn.dataset.q));
    });

    this.container.querySelectorAll('.mchat-lvl').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audienceLevel = btn.dataset.lvl;
        this.container.querySelectorAll('.mchat-lvl').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    const micBtn = this.container.querySelector('#mchat-mic');
    if (micBtn) {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      micBtn.addEventListener('click', () => {
        const rec = new SR();
        rec.lang = 'es-PE';
        rec.interimResults = false;
        micBtn.classList.add('listening');
        rec.onresult = (e) => {
          const transcript = e.results[0]?.[0]?.transcript || '';
          if (transcript) this.handleUserQuery(transcript);
        };
        rec.onend = () => micBtn.classList.remove('listening');
        rec.onerror = () => micBtn.classList.remove('listening');
        rec.start();
      });
    }
  }
}
