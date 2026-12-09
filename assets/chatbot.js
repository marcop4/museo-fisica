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
  'este', 'esta', 'esto', 'estos', 'estas', 'ese', 'esa', 'eso', 'cual', 'cuales', 'quien', 'quienes',
  'donde', 'cuando', 'cuanto', 'cuanta', 'cuantos', 'cuantas', 'muy', 'ya', 'hay', 'ser', 'estar',
  'estan', 'estoy', 'tiene', 'tienen', 'hace', 'hacen', 'puede', 'pueden', 'puedo', 'puedes',
  'sobre', 'entre', 'desde', 'hasta', 'hacia', 'sin', 'me', 'te', 'le', 'nos', 'mi', 'tu', 'lo', 'les',
  'algo', 'todo', 'toda', 'todos', 'todas', 'nada', 'aqui', 'alli', 'ahora', 'hoy', 'dime', 'quiero',
  'saber', 'cuenta', 'cuentame', 'tambien', 'solo', 'porque', 'sino', 'cosa', 'cosas', 'mucho', 'poco'
]);

const SECTION_LABELS = {
  resumen_sencillo: 'Explicación sencilla',
  puente_conceptual: 'Conexión cartel y maqueta',
  cartel_oficial: 'Texto del cartel oficial',
  funcionamiento: 'Funcionamiento físico',
  partes: 'Componentes y piezas',
  discos: 'Discos ópticos y efectos',
  formulas: 'Fórmulas y leyes',
  historia: 'Historia científica',
  experimento: 'Qué observar en vitrina',
  restricciones: 'Reglas de seguridad y rigor',
  curiosidades: 'Dato curioso y vida diaria',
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
    let ctxText = '';
    if (typeof ctx === 'string') {
      ctxText = ctx;
    } else {
      const lines = [];
      for (const [k, v] of Object.entries(ctx)) {
        if (!v || k === 'preguntas_sugeridas' || k === 'faq' || k === 'niveles') continue;
        if (typeof v === 'string') {
          lines.push(`- ${SECTION_LABELS[k] || k}: ${v}`);
        }
      }
      if (ctx.niveles && typeof ctx.niveles === 'object') {
        lines.push(`- Tono sugerido (Simple): ${ctx.niveles.simple || ''}`);
        lines.push(`- Tono sugerido (Guía): ${ctx.niveles.estandar || ''}`);
        lines.push(`- Tono sugerido (Técnico): ${ctx.niveles.tecnico || ''}`);
      }
      ctxText = lines.filter(Boolean).join('\n');
    }

    const otras = (allObjects || [])
      .filter((o) => o.id !== object.id)
      .map((o) => `• ${o.nombre} (${o.sala})`)
      .join('\n');

    return [
      `Eres el Curador Virtual del ${museoNombre} (${sede}). Hablas como un guía humano cercano, entusiasta y claro parado junto al visitante.`,
      `El visitante está frente a la maqueta "${object.nombre}" (${object.codigo || object.id}, Sala: ${object.sala}).`,
      `Descripción general: ${object.descripcion}`,
      object.formula ? `Fórmula clave: ${object.formula}` : '',
      `--- INFORMACIÓN VERIFICADA DE LA MAQUETA ---`,
      ctxText,
      otras ? `--- OTRAS MAQUETAS DEL MUSEO (solo para comparar o recomendar si el visitante pregunta) ---\n${otras}` : '',
      `--- CÓMO DEBES CONVERSAR ---`,
      `1. Responde de forma natural y conversacional, directo a lo que preguntó el visitante, sin repetir títulos rígidos como "Funcionamiento:" o "Dato curioso:".`,
      `2. Usa prioritariamente los hechos verificados de arriba; si existe una restricción (por ejemplo, vitrina cerrada o conservación de energía), respétala siempre.`,
      `3. Si el visitante cambia de nivel (Simple, Guía o Técnico), adapta tu vocabulario y analogías en consecuencia.`,
      `4. Interpreta «este proyecto» o «esta maqueta» como la exhibición actual y usa el contexto de la conversación en preguntas de seguimiento.`,
      `5. Si pregunta por otra maqueta del museo o pide comparar, apóyate en la lista de otras maquetas. Si pregunta algo ajeno al museo o a la ciencia, redirígelo con amabilidad hacia la exhibición.`
    ].filter(Boolean).join('\n');
  }

  const listado = (allObjects || [])
    .map((o) => `• ${o.nombre} (${o.sala}): ${o.descripcion}`)
    .join('\n');

  return [
    `Eres el Guía General del ${museoNombre} (${sede}). Conversas con cercanía, claridad y entusiasmo, como un mediador científico presencial.`,
    `Orientas a los visitantes sobre las salas temáticas y las ${(allObjects || []).length} maquetas del museo:`,
    listado,
    `--- CÓMO DEBES CONVERSAR ---`,
    `1. Habla natural, sin encabezados robóticos, respondiendo directo a la pregunta del visitante.`,
    `2. Identifica a qué maqueta o sala se refiere (incluso si usa nombres cotidianos como "la máquina de la manivela" o "el disco de colores").`,
    `3. Sugiere recorridos entre salas (Mecánica, Termodinámica, Electricidad y Electromagnetismo) y mantén el enfoque en la ciencia y el museo.`
  ].join('\n');
}

/**
 * Índice TF-IDF ligero sobre todos los bloques de contexto_ia y FAQs para recuperación RAG en cliente.
 */
class LocalRagEngine {
  constructor(allObjects) {
    this.objects = allObjects || [];
    this.chunks = [];
    this.faqIndex = [];
    this.df = new Map();

    for (const obj of this.objects) {
      const ctx = obj.contexto_ia || {};
      const aliasText = Array.isArray(obj.alias) ? obj.alias.join(' ') : '';
      const entries = typeof ctx === 'string'
        ? [['funcionamiento', ctx]]
        : Object.entries(ctx).filter(([k, v]) => typeof v === 'string' && k !== 'preguntas_sugeridas');

      entries.unshift(['descripcion', obj.descripcion]);

      for (const [field, text] of entries) {
        if (!text) continue;
        const fullText = `${obj.nombre} ${obj.sala} ${aliasText} ${text}`;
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

      if (Array.isArray(ctx.faq)) {
        for (const item of ctx.faq) {
          if (!item?.q || !item?.a) continue;
          const qTokens = tokenize(`${item.q} ${aliasText}`);
          const aTokens = tokenize(item.a);
          const qSet = new Set(qTokens);
          const aSet = new Set(aTokens);
          this.faqIndex.push({
            objectId: obj.id,
            objectName: obj.nombre,
            q: item.q,
            a: item.a,
            qSet,
            aSet
          });
        }
      }
    }
  }

  scoreChunk(queryTokens, chunk, focusObjectId) {
    if (!queryTokens.length) return { score: 0, hits: 0 };
    const N = Math.max(1, this.chunks.length);
    let score = 0;
    let hits = 0;
    for (const qt of queryTokens) {
      const freq = chunk.tf.get(qt) || 0;
      if (freq > 0) {
        hits += 1;
        const idf = Math.log(1 + N / (1 + (this.df.get(qt) || 1)));
        score += (freq / Math.sqrt(chunk.len)) * idf;
      }
    }
    if (focusObjectId && chunk.objectId === focusObjectId) {
      score *= 1.55;
    }
    return { score, hits };
  }

  matchFaq(queryTokens, focusObjectId) {
    if (!queryTokens.length || !this.faqIndex.length) return null;
    let best = null;
    let bestScore = 0;

    for (const item of this.faqIndex) {
      if (focusObjectId && item.objectId !== focusObjectId) continue;
      let qHits = 0;
      let aHits = 0;
      for (const qt of queryTokens) {
        if (item.qSet.has(qt)) qHits += 1;
        else if (item.aSet.has(qt)) aHits += 0.35;
      }
      if (qHits === 0) continue;
      const recall = (qHits + aHits) / Math.max(1, queryTokens.length);
      const precision = qHits / Math.max(1, item.qSet.size);
      const score = recall * 0.65 + precision * 0.35 + (qHits >= 2 ? 0.15 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    }
    return bestScore >= 0.42 ? best : null;
  }

  findMentionedObjects(query) {
    const nq = normalizeText(query);
    return this.objects.filter((obj) => {
      if (Array.isArray(obj.alias) && obj.alias.some((al) => {
        const nal = normalizeText(al);
        return nal.length >= 4 && nq.includes(nal);
      })) {
        return true;
      }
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
    const qTokens = tokenize(query);

    // 1. Saludos cortos y cortesía
    if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal|saludos)\b/.test(nq) && nq.split(' ').length <= 5) {
      if (mode === 'object' && object) {
        return {
          reply: `¡Hola! Qué gusto acompañarte frente a **${object.nombre}**. Cuéntame qué te llama la atención de la vitrina: puedo explicarte cómo funciona, para qué sirve cada pieza o contarte algún dato curioso.`,
          source: object.nombre
        };
      }
      return {
        reply: `¡Hola! Bienvenido al Museo Itinerante de Física (CPU — UNSM). Tenemos **${this.objects.length} maquetas** entre Mecánica, Termodinámica y Electricidad. ¿Sobre cuál te gustaría conversar?`,
        source: 'Guía General del Museo'
      };
    }

    if (/^(gracias|muchas gracias|genial|chevere|entendido|ok|vale|perfecto|excelente|listo)\b/.test(nq) && nq.split(' ').length <= 5) {
      const extra = mode === 'object' && object
        ? ` Si te surge otra duda sobre **${object.nombre}** o cualquiera de sus piezas, aquí sigo.`
        : ' Si quieres explorar otra maqueta del museo, solo pregúntame.';
      return {
        reply: `¡Con mucho gusto!${extra}`,
        source: targetObj?.nombre || 'Guía del Museo'
      };
    }

    // 2. Comparación entre dos maquetas
    if ((nq.includes('compar') || nq.includes('diferenc') || nq.includes('versus') || nq.includes(' vs ')) && mentioned.length >= 2) {
      const [a, b] = mentioned;
      const fa = a.contexto_ia?.resumen_sencillo || a.descripcion;
      const fb = b.contexto_ia?.resumen_sencillo || b.descripcion;
      return {
        reply: `Buena comparación. Mira en qué se diferencian:\n\n• **${a.nombre}** (${a.sala}): ${fa}\n\n• **${b.nombre}** (${b.sala}): ${fb}`,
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
        reply: `En el museo tenemos **${this.objects.length} maquetas experimentales**:\n\n${lines}\n\n¿Por cuál te gustaría empezar?`,
        source: 'Catálogo General'
      };
    }

    const asksLocation = /\b(?:donde queda|(?:ubicacion|direccion) (?:del museo|de la sede)|cpu|unsm)\b/.test(nq)
      || /^(?:cual es la )?(?:ubicacion|direccion)$/.test(nq);
    if (asksLocation) {
      return {
        reply: `Estamos en el **Complejo Universitario CPU de la Universidad Nacional de San Martín**, en **Jr. Orellana N.° 575, Tarapoto, San Martín** (convenio UNSM – CONCYTEC).`,
        source: 'Sede CPU — UNSM'
      };
    }

    // 3.5 Consultas de programación / código (fuera de alcance directo, pero útil si pregunta por una maqueta)
    if (/\b(python|javascript|java|c\+\+|html|css|codigo|programar|script|pagina web|react|arduino|app)\b/.test(nq)) {
      if (targetObj) {
        const eq = targetObj.formula ? ` Si quieres simular **${targetObj.nombre}** por tu cuenta, las ecuaciones clave son: \`${targetObj.formula}\`.` : '';
        return {
          reply: `Soy el guía del museo enfocado en la física de las vitrinas, así que no escribo código de programación.${eq} Si prefieres, te explico paso a paso el funcionamiento físico para que lo modeles fácilmente.`,
          source: targetObj.nombre
        };
      }
      return {
        reply: `Soy el guía científico del Museo Itinerante (CPU — UNSM) y me especializo en explicar las maquetas físicas, no en escribir código. Si me dices qué experimento quieres modelar, te doy sus fórmulas y principios físicos.`,
        source: 'Museo Itinerante'
      };
    }

    // 4. Coincidencia directa con banco de FAQs validadas del objeto
    if (targetObj) {
      const faqHit = this.matchFaq(qTokens, targetObj.id);
      if (faqHit) {
        const ctx = targetObj.contexto_ia || {};
        if (audienceLevel === 'simple' && /trata|funciona|que es/.test(nq) && ctx.niveles?.simple) {
          return { reply: ctx.niveles.simple, source: targetObj.nombre };
        }
        if (audienceLevel === 'tecnico' && /trata|funciona|leyes|formul/.test(nq) && ctx.niveles?.tecnico) {
          return { reply: `${faqHit.a}\n\n${ctx.niveles.tecnico}`, source: targetObj.nombre };
        }
        return { reply: faqHit.a, source: targetObj.nombre };
      }
    }

    // 4.5 Atajos específicos de exhibición actual (simulador 3D, seguimiento, Experiencia de Oersted)
    if (targetObj && targetObj.contexto_ia && typeof targetObj.contexto_ia === 'object') {
      const ctx = targetObj.contexto_ia;
      const question = nq.replace(/^por favor | por favor$/g, '');
      const inCurrentExhibit = mode === 'object' && targetObj.id === object?.id;

      if (inCurrentExhibit) {
        const asksOverview = /^(?:(?:dime|cuentame|explicame|me puedes (?:decir|contar|explicar)) )?de que (?:se )?trata(?: (?:este proyecto|esta maqueta|este experimento))?$/.test(question)
          || /^(?:dime|cuentame|hablame|explicame)(?: (?:todo|algo))? (?:sobre |de |acerca de )?(?:este (?:proyecto|experimento|montaje)|esta (?:maqueta|experiencia)|esto|eso)$/.test(question)
          || /^(?:cuentame|explicamelo)$/.test(question);

        if (asksOverview) {
          if (ctx.niveles?.[audienceLevel]) {
            return { reply: ctx.niveles[audienceLevel], source: targetObj.nombre };
          }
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
    }

    // 5. Intenciones conversacionales sobre un objeto específico
    if (targetObj && targetObj.contexto_ia && typeof targetObj.contexto_ia === 'object') {
      const ctx = targetObj.contexto_ia;

      if (/sencill|facil|nino|simple|resum|en pocas palabras|como para/.test(nq)) {
        return {
          reply: ctx.niveles?.simple || ctx.resumen_sencillo || targetObj.descripcion,
          source: targetObj.nombre
        };
      }
      if (/abrir|tocar|sacar|manipular|puedo girar|vitrina cerrada/.test(nq) && ctx.experimento) {
        return {
          reply: ctx.experimento,
          source: targetObj.nombre
        };
      }
      if (/cartel|arquimedes|punto de apoyo|que tiene que ver|relacion/.test(nq) && (ctx.puente_conceptual || ctx.cartel_oficial)) {
        return {
          reply: ctx.puente_conceptual || ctx.cartel_oficial,
          source: targetObj.nombre
        };
      }
      if (/disco|espiral|ranura|color|newton|fenaquistiscopio|ilusion|optica/.test(nq) && ctx.discos) {
        return {
          reply: ctx.discos,
          source: targetObj.nombre
        };
      }
      if (/crea energia|energia infinita|movimiento perpetuo|perpetu/.test(nq) && (ctx.restricciones || ctx.curiosidades)) {
        return {
          reply: ctx.curiosidades || ctx.restricciones,
          source: targetObj.nombre
        };
      }
      if (/formul|ecuacion|matem|calcul|ley|leyes|cuantos volt|velocidad|aceleracion|torque|potencia/.test(nq) && ctx.formulas) {
        return {
          reply: audienceLevel === 'tecnico' && ctx.niveles?.tecnico
            ? `${ctx.niveles.tecnico}\n\nEcuaciones clave: ${ctx.formulas}`
            : `Las relaciones físicas detrás de **${targetObj.nombre}** son estas: ${ctx.formulas}`,
          source: targetObj.nombre
        };
      }
      if (/histori|invent|origen|quien (lo |la )?(invent|creo|descubr|hizo|disen)|galileo|newton|crookes|faraday|thomson|wimshurst|heron|plateau/.test(nq) && ctx.historia) {
        return {
          reply: ctx.historia,
          source: targetObj.nombre
        };
      }
      if (/parte|pieza|component|material|vidrio|cristal|liquido|bobina|manivela|polea|correa/.test(nq) && ctx.partes) {
        return {
          reply: `Si miras de cerca **${targetObj.nombre}**, verás estas piezas clave: ${ctx.partes}`,
          source: targetObj.nombre
        };
      }
      if (/experim|observar|probar/.test(nq) && ctx.experimento) {
        return {
          reply: ctx.experimento,
          source: targetObj.nombre
        };
      }
      if (/curios|dato|vacio|globo|cohete|vida diaria|vida real|vida cotidiana|dia a dia|en la practica|aplicacion|\busos?\b|(?:que|q) puedo hacer con|bicicleta|grua/.test(nq) && ctx.curiosidades) {
        return {
          reply: ctx.curiosidades,
          source: targetObj.nombre
        };
      }
      if (/como funciona|funciona|explica|para que sirve|que es esta|que es esto|que demuestra|de que trata/.test(nq)) {
        if (audienceLevel === 'simple' && (ctx.niveles?.simple || ctx.resumen_sencillo)) {
          return { reply: ctx.niveles?.simple || ctx.resumen_sencillo, source: targetObj.nombre };
        }
        if (audienceLevel === 'tecnico' && ctx.niveles?.tecnico) {
          return { reply: ctx.niveles.tecnico, source: targetObj.nombre };
        }
        if (ctx.niveles?.estandar && /que es|de que trata/.test(nq)) {
          return { reply: ctx.niveles.estandar, source: targetObj.nombre };
        }
        if (ctx.funcionamiento) {
          const reply = audienceLevel === 'tecnico' && ctx.formulas
            ? `${ctx.funcionamiento}\n\nBase matemática: ${ctx.formulas}`
            : ctx.funcionamiento;
          return { reply, source: targetObj.nombre };
        }
      }
    }

    // 6. Recuperación RAG TF-IDF sobre todos los chunks (con filtro anti-falsos positivos)
    const focusId = targetObj ? targetObj.id : null;
    const uniqueQ = [...new Set(qTokens)];
    const minHits = uniqueQ.length >= 3 ? 2 : 1;
    const ranked = this.chunks
      .map((c) => {
        const { score, hits } = this.scoreChunk(uniqueQ, c, focusId);
        const coverage = hits / Math.max(1, uniqueQ.length);
        return { chunk: c, score, hits, coverage };
      })
      .filter((x) => {
        if (x.hits < minHits) return false;
        if (x.score < 0.42) return false;
        if (uniqueQ.length >= 2 && x.coverage < 0.34) return false;
        // En vista de un objeto, no saltar a otra maqueta por una coincidencia débil si no la mencionó
        if (mode === 'object' && object && mentioned.length === 0 && x.chunk.objectId !== object.id && x.hits < 2) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.score - a.score);

    if (ranked.length > 0) {
      const top = ranked[0].chunk;
      const second = ranked.find((r) => r.chunk.objectId === top.objectId && r.chunk.field !== top.field && r.score > ranked[0].score * 0.55);
      let reply = top.text;
      if (second && audienceLevel !== 'simple' && reply.length < 320) {
        reply += `\n\n${second.chunk.text}`;
      }
      return {
        reply,
        source: top.objectName
      };
    }

    // 7. Guardrail de dominio amable
    if (mode === 'object' && object) {
      return {
        reply: `Aquí soy tu guía para **${object.nombre}** y las maquetas del Museo Itinerante. Esa pregunta se sale un poco del recorrido, pero pregúntame con confianza cómo funciona este aparato, qué piezas tiene o qué fenómeno físico demuestra.`,
        source: object.nombre
      };
    }
    return {
      reply: `Mi especialidad son las **${this.objects.length} maquetas del Museo Itinerante de Física (CPU — UNSM)**. Puedes preguntarme, por ejemplo, por *El Movimiento de los Cuerpos*, *El Plano Inclinado*, *El Pájaro Bebedor* o la *Máquina de Wimshurst*.`,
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

    const chipsEl = this.container.querySelector('#mchat-chips');
    if (chipsEl) {
      chipsEl.addEventListener('wheel', (ev) => {
        if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX) && chipsEl.scrollWidth > chipsEl.clientWidth) {
          ev.preventDefault();
          chipsEl.scrollLeft += ev.deltaY;
        }
      }, { passive: false });
    }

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
