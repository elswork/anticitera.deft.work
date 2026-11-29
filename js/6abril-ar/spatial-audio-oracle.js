/**
 * spatial-audio-oracle.js — Audio Horológico Espacial 3D (HRTF) + Oráculo Prometeo v3.1 con Voz en Quest
 * - Síntesis de voz (TTS) ACTIVA POR DEFECTO para los altavoces espaciales de Meta Quest 3 / 3S.
 * - Captura opcional por micrófono (Web Speech API) + conexión HTTPS con askPrometeo RAG v3.1.
 * - Cumplimiento estricto de seguridad: sanitización de entradas/salidas, sin innerHTML ni trazas sensibles.
 */

const ALLOWED_LANGS = new Set([
	"es", "en", "el", "fr", "de", "it", "pt",
	"bg", "cs", "da", "et", "fi", "ga", "hr", "hu", "lt", "lv", "mt", "nl", "pl", "ro", "sk", "sl", "sv"
]);

const LANG_BCP47 = {
	es: "es-ES",
	en: "en-US",
	el: "el-GR",
	fr: "fr-FR",
	de: "de-DE",
	it: "it-IT",
	pt: "pt-PT"
};

export const AR_STRINGS = {
	es: {
		arch_kicker: "EXPEDIENTE OFICIAL UE · ECI(2026)000012 · DECISIÓN C(2026) 7098",
		arch_title: "APERTURA URNA ELECTRÓNICA · 6 ABRIL 2027",
		arch_unlocked: "✒️ URNA OFICIAL UE ABIERTA · DÍA D EN SIMULACIÓN ACTIVA",
		days: "DÍAS", hours: "HORAS", mins: "MINUTOS", secs: "SEGUNDOS",
		btn_dday_off: "⚡ SIMULAR DÍA D (6 ABRIL)",
		btn_dday_on: "↺ RESTAURAR CUENTA ATRÁS",
		btn_xray_0: "🏛️ 150 a.C. (0%)",
		btn_xray_50: "🔬 RAYOS-X (55%)",
		btn_xray_100: "✨ NÚCLEO .IA (100%)",
		btn_sound_on: "🔔 PULSO 3D: ON",
		btn_sound_off: "🔕 PULSO 3D: OFF",
		btn_anchor: "⚓ ANCLAR MESA",
		btn_exit_ar: "✕ SALIR AR",
		hint_hands: "🖐️ Pellizca con 1 mano para rotar el Mecanismo · Separa 2 manos para despiezar los 30 engranajes",

		left_kicker: "GEOPOLÍTICA DIGITAL · REGLA DE LOS 7 ESTADOS Y 1.000.000 FIRMAS",
		left_title: "Comité de las 7 Naciones y Soberanía .IA",
		threshold: "Umbral UE",
		cascade_label: "CASCADA VIRAL (1 + n + n² + n³):",
		cascade_unit: "invitados/nodo →",
		cascade_firms: "firmas activadas",
		cmp_ai_btn: "❌ .AI (ANGUILA · PEAJE EXTERNO)",
		cmp_ia_btn: "🏛️ .IA (DISTRITO EUROPEO SOBERANO)",
		cmp_ai_lines: [
			"• Jurisdicción externa: Territorio caribeño ajeno al derecho democrático europeo.",
			"• Fuga económica: Millones de euros de innovación europea drenados cada año.",
			"• Cero garantías técnicas: Cajas negras sin acreditación ética ni identidad verificada."
		],
		cmp_ia_lines: [
			"• Raíz histórica: 35°52′N, 23°18′E (Anticitera), cuna del primer ordenador en Europa.",
			"• Pasaporte Único DNS: Garantía nativa de eIDAS 2.0 + AI Act + RGPD (ISO 42001).",
			"• Mandato legal: Decisión C(2026) 7098 final admitida en Estrasburgo (Art. 16, 114, 172 TFUE)."
		],

		right_kicker: "PROMETEO v3.1 · ORÁCULO SOBERANO RAG CON VOZ EN VIVO",
		right_title: "Consulta por Voz o Toque Espacial",
		tts_on: "🔊 VOZ QUEST: ACTIVA",
		tts_off: "🔇 VOZ QUEST: SILENCIO",
		mic_idle: "🎙️ HABLAR",
		mic_listen: "🔴 ESCUCHANDO...",
		qr_toggle_on: "📱 QR PIONEROS / .IA",
		qr_toggle_off: "💬 VOLVER AL ORÁCULO",
		q1_chip: "🏛️ ¿Qué es Anticitera?",
		q2_chip: "🌐 ¿Por qué .IA frente a .ai?",
		q3_chip: "⚖️ Decisión C(2026) 7098",
		q4_chip: "⚡ ¿Cómo firmo el 6 abril?",
		q1_full: "¿Qué es exactamente el Proyecto Anticitera y cómo funciona su Tríada de gobernanza?",
		q2_full: "¿Por qué Europa necesita el dominio .IA frente al .ai de Anguila?",
		q3_full: "¿Qué aprobó la Comisión Europea en la Decisión C(2026) 7098 final?",
		q4_full: "¿Cómo puedo firmar el 6 de abril de 2027 y cómo ayudo hoy?",
		welcome: "Saludos, navegante. Soy Prometeo, custodio documental de Anticitera. Toca cualquier pregunta con tu dedo o el puntero láser, o pulsa Hablar para consultarme sobre el expediente ECI(2026)000012. Leeré mis respuestas en voz alta.",
		loading: "Consultando la Wiki compilada y el Decreto C(2026) 7098 en tiempo real...",
		fallback_a1: "El Proyecto Anticitera une 2.100 años de tradición científica europea con un modelo de gobernanza ética bajo norma ISO 42001: dirección humana liderada por Eloy López Sánchez junto a dos asistentes de IA auditables, Arquímedes en arquitectura y Athena en estrategia jurídica europea.",
		fallback_a2: "Hoy los proyectos europeos alquilan el dominio .ai a la isla caribeña de Anguila sin garantías democráticas. El dominio .IA crea un Distrito Digital Europeo donde cada dirección certifica identidad eIDAS 2.0, transparencia AI Act y protección RGPD.",
		fallback_a3: "El 6 de octubre de 2026 en Estrasburgo, la Comisión Europea adoptó la Decisión C(2026) 7098 final registrando oficialmente nuestra iniciativa ECI(2026)000012 bajo los artículos 16, 114, 172 y 173 del Tratado.",
		fallback_a4: "La urna electrónica oficial de la Comisión Europea se abrirá el martes 6 de abril de 2027 a las 09:00 CET para reunir un millón de firmas en 12 meses. Hoy puedes unirte a la Lista de Pioneros escaneando el código QR con tu móvil.",
		qr_title: "ESCÁNER MÓVIL · LISTA DE PIONEROS DÍA 1",
		qr_sub: "Apunta con la cámara de tu teléfono o abre la página 2D para recibir el aviso oficial el 6 de abril y reservar tu nombre simbólico .ia.",
		qr_open_2d: "🌐 ABRIR PIONEROS EN PESTAÑA 2D",

		strata: [
			{ z: 3, title: "ESTRATO VII · DIALES OLÍMPICOS Y ZODIACO", sub: "Calendario panhelénico de 4 años y agujas celestes" },
			{ z: 2, title: "ESTRATO VI · GRAN RUEDA SOLAR b1", sub: "Motor astronómico frontal y corona de entrada a1" },
			{ z: 1, title: "ESTRATO V · ANOMALÍA LUNAR DE HIPARCO", sub: "Engranaje primo de 127 dientes y mecanismo pin-and-slot" },
			{ z: 0, title: "NÚCLEO SOBERANO .IA · ECI(2026)000012", sub: "Puente 150 a.C. ↔ 2027 · Decisión C(2026) 7098 final" },
			{ z: -1, title: "ESTRATO III · CICLO METÓNICO (235 LUNAS)", sub: "19 años solares exactos y subciclo Calípico de 76 años" },
			{ z: -2, title: "ESTRATO II · ECLIPSES DE SAROS (223)", sub: "Predicción matemática de eclipses solares y lunares" },
			{ z: -3, title: "ESTRATO I · EXELIGMOS (54 AÑOS)", sub: "Triple corrección horaria de 8 horas en bronce" }
		]
	},
	en: {
		arch_kicker: "OFFICIAL EU DOSSIER · ECI(2026)000012 · DECISION C(2026) 7098",
		arch_title: "EU BALLOT OPENING · 6 APRIL 2027",
		arch_unlocked: "✒️ OFFICIAL EU BALLOT OPEN · D-DAY SIMULATION ACTIVE",
		days: "DAYS", hours: "HOURS", mins: "MINUTES", secs: "SECONDS",
		btn_dday_off: "⚡ SIMULATE D-DAY (6 APRIL)",
		btn_dday_on: "↺ RESTORE COUNTDOWN",
		btn_xray_0: "🏛️ 150 BC (0%)",
		btn_xray_50: "🔬 X-RAY (55%)",
		btn_xray_100: "✨ .IA CORE (100%)",
		btn_sound_on: "🔔 3D PULSE: ON",
		btn_sound_off: "🔕 3D PULSE: OFF",
		btn_anchor: "⚓ ANCHOR TABLE",
		btn_exit_ar: "✕ EXIT AR",
		hint_hands: "🖐️ 1-hand pinch to rotate Mechanism · Spread 2 hands to explode all 30 bronze gears",

		left_kicker: "DIGITAL GEOPOLITICS · 7-MEMBER-STATE RULE & 1,000,000 SIGNATURES",
		left_title: "7-Nation Committee & .IA Sovereignty",
		threshold: "EU Threshold",
		cascade_label: "VIRAL CASCADE (1 + n + n² + n³):",
		cascade_unit: "guests/node →",
		cascade_firms: "activated signatures",
		cmp_ai_btn: "❌ .AI (ANGUILLA · EXTERNAL TOLL)",
		cmp_ia_btn: "🏛️ .IA (SOVEREIGN EUROPEAN DISTRICT)",
		cmp_ai_lines: [
			"• External jurisdiction: Caribbean territory outside European democratic law.",
			"• Economic drain: Millions of euros transferred abroad every year.",
			"• Zero DNS guarantees: Opaque black boxes with no ethical or identity audit."
		],
		cmp_ia_lines: [
			"• Historical root: 35°52′N, 23°18′E (Antikythera), birthplace of computing.",
			"• Single DNS Passport: Built-in eIDAS 2.0 + AI Act + GDPR (ISO 42001).",
			"• Legal mandate: Commission Decision C(2026) 7098 final adopted in Strasbourg."
		],

		right_kicker: "PROMETEO v3.1 · LIVE VOICE & RAG SOVEREIGN ORACLE",
		right_title: "Ask via Voice or Spatial Touch",
		tts_on: "🔊 QUEST VOICE: ON",
		tts_off: "🔇 QUEST VOICE: MUTED",
		mic_idle: "🎙️ SPEAK",
		mic_listen: "🔴 LISTENING...",
		qr_toggle_on: "📱 PIONEER QR / .IA",
		qr_toggle_off: "💬 BACK TO ORACLE",
		q1_chip: "🏛️ What is Antikythera?",
		q2_chip: "🌐 Why .IA vs .ai?",
		q3_chip: "⚖️ Decision C(2026) 7098",
		q4_chip: "⚡ How do I sign Apr 6?",
		q1_full: "What is the Antikythera Project and how does its human-led AI governance work?",
		q2_full: "Why does Europe need the .IA domain instead of Anguilla's .ai?",
		q3_full: "What did the European Commission approve in Decision C(2026) 7098 final?",
		q4_full: "How can I sign on April 6, 2027 and how can I help today?",
		welcome: "Greetings, navigator. I am Prometeo, custodian of the Antikythera dossier. Poke any question chip or tap Speak to ask about ECI(2026)000012. Voice playback is active on your Meta Quest speakers.",
		loading: "Querying compiled Antikythera Wiki & Decision C(2026) 7098...",
		fallback_a1: "The Antikythera Project unites 2,100 years of European scientific heritage with auditable ISO 42001 governance: human leadership by Eloy López Sánchez assisted by Arquímedes (architecture) and Athena (European legal strategy).",
		fallback_a2: "Today European AI startups rent .ai from Anguilla with zero democratic guarantees. The sovereign .IA European Digital District embeds eIDAS 2.0 identity, AI Act transparency, and GDPR protection directly at DNS level.",
		fallback_a3: "On October 6, 2026 in Strasbourg, the European Commission adopted Decision C(2026) 7098 final officially registering initiative ECI(2026)000012 under Articles 16, 114, 172, and 173 TFEU.",
		fallback_a4: "The official EU Online Collection System opens on Tuesday, April 6, 2027 at 09:00 CET to gather 1,000,000 signatures. Scan the Pioneer QR code today to get notified at minute one.",
		qr_title: "MOBILE SCAN · DAY-1 PIONEERS LIST",
		qr_sub: "Scan with your phone camera or open in a 2D tab to get the April 6 alert and claim your symbolic .ia passport.",
		qr_open_2d: "🌐 OPEN PIONEERS IN 2D TAB",

		strata: [
			{ z: 3, title: "STRATUM VII · OLYMPIAD & ZODIAC DIALS", sub: "4-year Panhellenic calendar & celestial pointers" },
			{ z: 2, title: "STRATUM VI · MAIN SOLAR GEAR b1", sub: "Primary astronomical drive & crown gear a1" },
			{ z: 1, title: "STRATUM V · HIPPARCHUS LUNAR ANOMALY", sub: "Prime 127-tooth gear & elliptical pin-and-slot" },
			{ z: 0, title: "SOVEREIGN .IA CORE · ECI(2026)000012", sub: "150 BC ↔ 2027 Bridge · Decision C(2026) 7098 final" },
			{ z: -1, title: "STRATUM III · METONIC CYCLE (235 MOONS)", sub: "19 solar years & 76-year Callippic dial" },
			{ z: -2, title: "STRATUM II · SAROS ECLIPSES (223)", sub: "Mathematical prediction of solar & lunar eclipses" },
			{ z: -3, title: "STRATUM I · EXELIGMOS (54 YEARS)", sub: "Triple 8-hour bronze time-shift correction" }
		]
	}
};

export function sanitizeLang(raw) {
	const code = String(raw || "es").toLowerCase().slice(0, 2);
	return ALLOWED_LANGS.has(code) ? code : "es";
}

export function getStrings(lang) {
	return AR_STRINGS[lang] || AR_STRINGS.es;
}

/**
 * Elimina de forma segura cualquier etiqueta HTML/Markdown sin usar el DOM (cero riesgo XSS)
 */
export function stripFormattingToPlainText(input) {
	const raw = String(input || "");
	let out = "";
	let inTag = false;
	for (let i = 0; i < raw.length; i++) {
		const ch = raw[i];
		if (ch === "<") { inTag = true; continue; }
		if (ch === ">") { inTag = false; continue; }
		if (!inTag) out += ch;
	}
	return out
		.replace(/\*\*(.*?)\*\*/g, "$1")
		.replace(/`([^`]+)`/g, "$1")
		.replace(/\s+/g, " ")
		.trim();
}

/**
 * Motor de Audio Espacial 3D (HRTF Web Audio API) anclado a las coordenadas reales del Mecanismo
 */
export class SpatialHorologyAudio {
	constructor() {
		this.ctx = null;
		this.panner = null;
		this.enabled = true;
	}

	ensureContext() {
		if (!this.enabled) return false;
		const AudioCtx = window.AudioContext || window.webkitAudioContext;
		if (!AudioCtx) return false;
		if (!this.ctx) {
			this.ctx = new AudioCtx();
			this.panner = this.ctx.createPanner();
			this.panner.panningModel = "HRTF";
			this.panner.distanceModel = "inverse";
			this.panner.refDistance = 0.6;
			this.panner.maxDistance = 8.0;
			this.panner.rolloffFactor = 1.2;
			this.panner.connect(this.ctx.destination);
		}
		if (this.ctx.state === "suspended") {
			this.ctx.resume().catch(() => {});
		}
		return true;
	}

	updatePositions(sourcePos, listenerPos, listenerForward, listenerUp) {
		if (!this.ctx || !this.panner) return;
		try {
			const t = this.ctx.currentTime;
			if (this.panner.positionX) {
				this.panner.positionX.setValueAtTime(sourcePos[0], t);
				this.panner.positionY.setValueAtTime(sourcePos[1], t);
				this.panner.positionZ.setValueAtTime(sourcePos[2], t);
			} else {
				this.panner.setPosition(sourcePos[0], sourcePos[1], sourcePos[2]);
			}
			const L = this.ctx.listener;
			if (L.positionX) {
				L.positionX.setValueAtTime(listenerPos[0], t);
				L.positionY.setValueAtTime(listenerPos[1], t);
				L.positionZ.setValueAtTime(listenerPos[2], t);
				L.forwardX.setValueAtTime(listenerForward[0], t);
				L.forwardY.setValueAtTime(listenerForward[1], t);
				L.forwardZ.setValueAtTime(listenerForward[2], t);
				L.upX.setValueAtTime(listenerUp[0], t);
				L.upY.setValueAtTime(listenerUp[1], t);
				L.upZ.setValueAtTime(listenerUp[2], t);
			} else if (L.setPosition) {
				L.setPosition(listenerPos[0], listenerPos[1], listenerPos[2]);
				L.setOrientation(
					listenerForward[0], listenerForward[1], listenerForward[2],
					listenerUp[0], listenerUp[1], listenerUp[2]
				);
			}
		} catch (_) {}
	}

	playBronzeTick(freq = 1180, duration = 0.028, gainVal = 0.04) {
		if (!this.ensureContext()) return;
		try {
			const now = this.ctx.currentTime;
			const osc = this.ctx.createOscillator();
			const gain = this.ctx.createGain();
			osc.type = "triangle";
			osc.frequency.setValueAtTime(freq, now);
			osc.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.25), now + duration);
			gain.gain.setValueAtTime(gainVal, now);
			gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
			osc.connect(gain);
			gain.connect(this.panner);
			osc.start(now);
			osc.stop(now + duration);
		} catch (_) {}
	}

	playHarmonicChord(freqs = [432, 540, 648, 864]) {
		if (!this.ensureContext()) return;
		freqs.forEach((f, idx) => {
			setTimeout(() => this.playBronzeTick(f, 0.24, 0.055), idx * 60);
		});
	}

	playDDayResonance() {
		this.playHarmonicChord([324, 432, 540, 648, 864, 1080]);
	}
}

/**
 * Cliente Espacial del Oráculo Prometeo v3.1 con Lectura en Voz Alta Activa por Defecto (Meta Quest)
 */
export class SpatialPrometeoOracle {
	constructor(initialLang = "es", onStateChange = () => {}) {
		this.lang = sanitizeLang(initialLang);
		this.onStateChange = onStateChange;
		// Directiva explícita del COO: lectura en voz alta ACTIVA por defecto en las Quest
		this.ttsEnabled = true;
		this.isSpeaking = false;
		this.isListening = false;
		this.isLoading = false;
		this.showQR = false;
		this.lastQuestion = "";
		this.lastAnswer = getStrings(this.lang).welcome;
		this.recognition = null;
	}

	setLanguage(newLang) {
		this.lang = sanitizeLang(newLang);
		if (!this.lastQuestion) {
			this.lastAnswer = getStrings(this.lang).welcome;
		}
		this.onStateChange();
	}

	toggleTTS() {
		this.ttsEnabled = !this.ttsEnabled;
		if (!this.ttsEnabled && "speechSynthesis" in window) {
			window.speechSynthesis.cancel();
			this.isSpeaking = false;
		} else if (this.ttsEnabled && this.lastAnswer) {
			this.speak(this.lastAnswer);
		}
		this.onStateChange();
	}

	speak(text) {
		if (!this.ttsEnabled || !("speechSynthesis" in window)) return;
		try {
			window.speechSynthesis.cancel();
			const cleanSpeech = stripFormattingToPlainText(text)
				.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
				.replace(/\.IA\b/g, " punto I A ")
				.replace(/\.ai\b/g, " punto a i ")
				.trim();
			if (!cleanSpeech) return;

			const utter = new SpeechSynthesisUtterance(cleanSpeech);
			const targetTag = LANG_BCP47[this.lang] || `${this.lang}-${this.lang.toUpperCase()}`;
			utter.lang = targetTag;
			utter.rate = 1.02;
			utter.pitch = 0.96;

			const voices = window.speechSynthesis.getVoices();
			if (voices && voices.length > 0) {
				const prefix = this.lang.toLowerCase();
				const preferred =
					voices.find((v) => v.lang.toLowerCase().startsWith(prefix) && /natural|neural|google|alvaro|helena|pablo/i.test(v.name)) ||
					voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
				if (preferred) utter.voice = preferred;
			}

			utter.onstart = () => {
				this.isSpeaking = true;
				this.onStateChange();
			};
			utter.onend = () => {
				this.isSpeaking = false;
				this.onStateChange();
			};
			utter.onerror = () => {
				this.isSpeaking = false;
				this.onStateChange();
			};

			window.speechSynthesis.speak(utter);
		} catch (_) {
			this.isSpeaking = false;
		}
	}

	toggleVoiceRecognition() {
		const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
		if (!SpeechRec) {
			this.lastAnswer = this.lang === "en"
				? "Voice dictation is unavailable in this browser mode. Tap any of the 4 spatial chips above to query Prometeo."
				: "El dictado por micrófono no está disponible en esta sesión. Toca cualquiera de las 4 preguntas táctiles superiores para consultar a Prometeo.";
			this.speak(this.lastAnswer);
			this.onStateChange();
			return;
		}

		if (this.isListening && this.recognition) {
			this.recognition.stop();
			this.isListening = false;
			this.onStateChange();
			return;
		}

		try {
			const rec = new SpeechRec();
			this.recognition = rec;
			rec.lang = LANG_BCP47[this.lang] || "es-ES";
			rec.interimResults = false;
			rec.maxAlternatives = 1;

			rec.onstart = () => {
				this.isListening = true;
				this.showQR = false;
				if ("speechSynthesis" in window) window.speechSynthesis.cancel();
				this.onStateChange();
			};
			rec.onresult = (ev) => {
				this.isListening = false;
				const transcript = ev.results?.[0]?.[0]?.transcript || "";
				if (transcript.trim()) {
					this.ask(transcript.trim());
				} else {
					this.onStateChange();
				}
			};
			rec.onerror = () => {
				this.isListening = false;
				this.onStateChange();
			};
			rec.onend = () => {
				this.isListening = false;
				this.onStateChange();
			};
			rec.start();
		} catch (_) {
			this.isListening = false;
			this.onStateChange();
		}
	}

	async ask(rawQuestion, fallbackKey = null) {
		const cleanQ = stripFormattingToPlainText(rawQuestion).slice(0, 380);
		if (!cleanQ || this.isLoading) return;

		this.showQR = false;
		this.isLoading = true;
		this.lastQuestion = cleanQ;
		const S = getStrings(this.lang);
		this.lastAnswer = S.loading;
		this.onStateChange();

		let finalReply = "";
		try {
			const controller = new AbortController();
			const timer = setTimeout(() => controller.abort(), 9500);
			const res = await fetch("https://askprometeo-7uaiyegy4a-uc.a.run.app", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ query: cleanQ, lang: this.lang }),
				signal: controller.signal
			});
			clearTimeout(timer);

			if (res.ok) {
				const data = await res.json();
				const candidate = data?.answer || data?.response || data?.reply || "";
				if (candidate) {
					finalReply = stripFormattingToPlainText(candidate).slice(0, 620);
				}
			}
		} catch (_) {
			// Contingencia soberana local sin interrupción
		}

		if (!finalReply) {
			const low = cleanQ.toLowerCase();
			if (fallbackKey && S[fallbackKey]) {
				finalReply = S[fallbackKey];
			} else if (low.includes("anguila") || low.includes(".ai")) {
				finalReply = S.fallback_a2;
			} else if (low.includes("7098") || low.includes("estrasburgo") || low.includes("strasbourg")) {
				finalReply = S.fallback_a3;
			} else if (low.includes("abril") || low.includes("april") || low.includes("firm")) {
				finalReply = S.fallback_a4;
			} else {
				finalReply = S.fallback_a1;
			}
		}

		this.isLoading = false;
		this.lastAnswer = finalReply;
		this.onStateChange();
		this.speak(finalReply);
	}
}
