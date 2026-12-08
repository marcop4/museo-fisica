/**
 * MuseumChat.js
 * Mini Chat Inteligente del Curador Virtual del Museo de Física.
 * Responde preguntas sobre la maqueta, historia, fórmulas y estado actual del aparato.
 */

export class MuseumChat {
  constructor(chatContainerEl, getPhysicsState) {
    this.container = chatContainerEl;
    this.getPhysicsState = getPhysicsState;
    this.messages = [
      {
        sender: 'docent',
        text: '¡Hola! Soy el Curador Virtual de la Sala de Física. Estoy aquí para resolver cualquier duda sobre esta maqueta de plano inclinado. ¿En qué puedo orientarte hoy?',
        time: this.currentTime()
      }
    ];

    this.quickQuestions = [
      "¿Por qué el carrito baja al inclinar?",
      "¿Cómo funciona la ventaja mecánica?",
      "¿Por qué la rampa es de vidrio?",
      "¿Qué demuestran las 10 pesas?",
      "¿Qué fuerzas actúan ahora mismo?"
    ];

    this.render();
    this.bindEvents();
  }

  currentTime() {
    const d = new Date();
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  }

  render() {
    this.container.innerHTML = `
      <div class="chat-card">
        <div class="chat-header">
          <div class="chat-docent-avatar">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a4 4 0 0 0-4 4v2a4 4 0 0 0 8 0V6a4 4 0 0 0-4-4z"/><path d="M16 14v6a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-6"/><path d="M18 10h1a3 3 0 0 1 3 3v2a3 3 0 0 1-3 3h-1"/><path d="M6 10H5a3 3 0 0 0-3 3v2a3 3 0 0 0 3 3h1"/></svg>
          </div>
          <div class="chat-docent-info">
            <div class="chat-docent-name">Curador Virtual del Museo</div>
            <div class="chat-docent-status">
              <span class="status-pulse"></span>
              <span>En vivo · Analizando maqueta</span>
            </div>
          </div>
        </div>

        <div class="chat-quick-chips" id="chat-chips">
          ${this.quickQuestions.map(q => `
            <button class="chat-chip" data-question="${q}">${q}</button>
          `).join('')}
        </div>

        <div class="chat-messages" id="chat-messages-container">
          ${this.messages.map(m => `
            <div class="chat-msg ${m.sender}">
              <div class="chat-bubble">${m.text}</div>
              <div class="chat-timestamp">${m.time}</div>
            </div>
          `).join('')}
          <div class="chat-typing" id="chat-typing" style="display: none;">
            <span></span><span></span><span></span>
          </div>
        </div>

        <form class="chat-input-bar" id="chat-form">
          <input type="text" id="chat-input" placeholder="Pregunta al Curador Virtual..." autocomplete="off"/>
          <button type="submit" id="chat-send-btn" title="Enviar consulta">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
          </button>
        </form>
      </div>
    `;

    this.scrollToBottom();
  }

  bindEvents() {
    const form = this.container.querySelector('#chat-form');
    const input = this.container.querySelector('#chat-input');
    const chips = this.container.querySelector('#chat-chips');

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (text) {
          this.handleUserMessage(text);
          input.value = '';
        }
      });
    }

    if (chips) {
      chips.addEventListener('click', (e) => {
        const btn = e.target.closest('.chat-chip');
        if (btn) {
          const q = btn.getAttribute('data-question');
          this.handleUserMessage(q);
        }
      });
    }
  }

  scrollToBottom() {
    const box = this.container.querySelector('#chat-messages-container');
    if (box) {
      box.scrollTop = box.scrollHeight;
    }
  }

  handleUserMessage(userText) {
    this.messages.push({
      sender: 'user',
      text: userText,
      time: this.currentTime()
    });
    this.renderMessages();

    // Mostrar animación de escribir
    const typing = this.container.querySelector('#chat-typing');
    if (typing) typing.style.display = 'flex';
    this.scrollToBottom();

    setTimeout(() => {
      if (typing) typing.style.display = 'none';
      const reply = this.generateResponse(userText);
      this.messages.push({
        sender: 'docent',
        text: reply,
        time: this.currentTime()
      });
      this.renderMessages();
    }, 450);
  }

  renderMessages() {
    const box = this.container.querySelector('#chat-messages-container');
    if (!box) return;

    box.innerHTML = `
      ${this.messages.map(m => `
        <div class="chat-msg ${m.sender}">
          <div class="chat-bubble">${m.text}</div>
          <div class="chat-timestamp">${m.time}</div>
        </div>
      `).join('')}
      <div class="chat-typing" id="chat-typing" style="display: none;">
        <span></span><span></span><span></span>
      </div>
    `;
    this.scrollToBottom();
  }

  generateResponse(query) {
    const q = query.toLowerCase();
    const state = this.getPhysicsState ? this.getPhysicsState() : null;
    const angle = state ? state.angleDeg : '24.0';
    const mass = state ? state.massGrams : '500';
    const fPar = state ? state.parallelN : '2.0';
    const fNorm = state ? state.normalN : '4.4';
    const vm = state ? state.mechanicalAdvantage : '2.46';

    // 0. ¿Por qué el carrito baja al inclinar?
    if (q.includes('baja') || q.includes('sube') || q.includes('cae') || q.includes('desliza') || q.includes('pendiente') || q.includes('por qué')) {
      return "¡Excelente pregunta! Es la esencia misma del demostrador del museo:\n\n1. La manivela NO mueve el carrito: enrolla el cable sobre el husillo y, pasando por la polea superior, levanta o baja el extremo libre de la rampa de cristal para cambiar el ángulo θ.\n\n2. La gravedad tira siempre verticalmente hacia el centro de la Tierra (W = m·g). Al inclinar la rampa, ese peso se descompone en dos:\n• La fuerza normal (N = m·g·cos θ), que presiona las ruedas contra el cristal templado.\n• La fuerza paralela (F∥ = m·g·sen θ), que empuja el carrito CUESTA ABAJO por la rampa.\n\n3. Como el cristal templado y las ruedas con rodamientos tienen fricción casi nula (μ ≈ 0.018), en cuanto la rampa supera ~1.5°, la gravedad acelera el carrito hacia la base (a = g·sen θ).\n\nEn el museo, los visitantes giran la manivela para comprobar que a mayor ángulo se requiere más fuerza para sostener la carga, demostrando el principio de ventaja mecánica.";
    }

    // 1. ¿Por qué vidrio?
    if (q.includes('vidrio') || q.includes('cristal') || q.includes('madera')) {
      return "El uso de vidrio templado pulido en lugar de madera o metal es fundamental por dos razones técnicas: primero, reduce el coeficiente de fricción por rodadura a prácticamente nada (μ ≈ 0.018), emulando las condiciones casi ideales que buscaba Galileo en 1604; segundo, permite al visitante observar las ruedas, los rodamientos y el contacto milimétrico sin sombras.";
    }

    // 2. ¿Qué demuestran las 10 pesas?
    if (q.includes('pesa') || q.includes('latón') || q.includes('peso') || q.includes('masa')) {
      return `En el carrito hay 10 cilindros de latón (50g cada uno). Actualmente tienes instalada una masa total de ${mass} gramos. La demostración histórica clave es que la aceleración cuesta abajo a = g · sen(θ) NO depende de la masa. Ya sea con 200g o con 700g, el tiempo de bajada es idéntico porque la inercia del cuerpo aumenta en la misma proporción exacta que la fuerza de gravedad que tira de él.`;
    }

    // 3. Ventaja mecánica
    if (q.includes('ventaja mecánica') || q.includes('multiplicador') || q.includes('esfuerzo')) {
      return `La ventaja mecánica (VM) del plano inclinado es igual a 1 / sen(θ), o lo que es lo mismo: Longitud de la rampa dividida entre su Altura vertical. Con la inclinación actual de ${angle}°, tu ventaja mecánica es de ${vm}. Esto significa que para sostener o elevar el carrito solo necesitas aplicar una fuerza equivalente al ${((1 / parseFloat(vm)) * 100).toFixed(0)}% de su peso total.`;
    }

    // 4. ¿Qué pasa a 45 grados?
    if (q.includes('45') || q.includes('cuarenta y cinco')) {
      return "A 45 grados ocurre una bella simetría matemática: sen(45°) = cos(45°) ≈ 0.7071. La fuerza que empuja el carrito hacia abajo por la rampa es exactamente igual a la fuerza normal que lo presiona contra el vidrio (F∥ = FN ≈ 70.7% del peso). A partir de los 45°, la fuerza hacia abajo supera a la normal y la aceleración se dispara rápidamente hacia la caída libre.";
    }

    // 5. Estado actual de fuerzas
    if (q.includes('ahora') || q.includes('fuerza') || q.includes('actúan') || q.includes('actual')) {
      return `Analizando la maqueta en este instante:\n• Ángulo del vidrio: θ = ${angle}°\n• Masa del carrito: m = ${mass} g\n• Fuerza Normal (contra el vidrio): FN = ${fNorm} N\n• Fuerza Paralela (cuesta abajo): F∥ = ${fPar} N\n• Ventaja Mecánica: VM = ${vm}\nPara mantener el carrito quieto a este ángulo, la cuerda debe ejercer exactamente ${fPar} Newtons de tensión.`;
    }

    // 6. Historia / Galileo / Quién inventó
    if (q.includes('galileo') || q.includes('historia') || q.includes('inventó') || q.includes('origen')) {
      return "El plano inclinado fue utilizado desde el antiguo Egipto para construir las pirámides, pero fue Galileo Galilei en 1604 quien lo convirtió en el instrumento supremo de la física experimental. Como en esa época no existían cronómetros electrónicos para medir objetos en caída libre (que caen demasiado rápido), Galileo usó el plano inclinado para 'dilatar el tiempo', ralentizando la gravedad y descubriendo que la distancia recorrida es proporcional al cuadrado del tiempo (d ∝ t²).";
    }

    // 7. Manivela / flecha azul
    if (q.includes('manivela') || q.includes('flecha') || q.includes('azul') || q.includes('girar')) {
      return "La manivela frontal con el adhesivo de la flecha azul es el punto de interacción táctil para los visitantes del museo. Al girarla, haces rotar un husillo de acero que enrolla el cable sobre el tambor de caoba, levantando suavemente la rampa de cristal para cambiar el ángulo en el goniómetro de 0° a 85°. ¡Pruébalo arrastrando el control en la pantalla!";
    }

    // 8. Respuesta general bien fundada
    return `Esa es una excelente pregunta sobre el aparato. En esta maqueta de laboratorio, con la rampa a ${angle}° y ${mass}g de carga, la física se rige por la descomposición vectorial newtoniana: la componente paralela F∥ = mg·sen(θ) tira hacia abajo mientras la normal FN = mg·cos(θ) comprime las ruedas contra el cristal templado. ¿Te gustaría probar un ángulo específico o soltar el carrito?`;
  }
}
