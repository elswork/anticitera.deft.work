/**
 * ar-main.js — Orquestador Principal del Santuario AR /6abril/ar/ (WebXR immersive-ar + Estudio 3D)
 * - Soporte nativo Meta Quest 3 / 3S: Color Passthrough (alpha: 0), Hand Tracking (Poke, Pinch 1 mano,
 *   Exploded X-Ray a 2 manos), Mandos Quest Touch (láser + háptica + thumbstick) y Hit-Test de mesas.
 * - Modo Estudio Orbital 3D automático para escritorio, móvil y previsualización inmediata.
 */

import {
	mat4Identity,
	mat4Multiply,
	mat4Perspective,
	mat4LookAt,
	mat4FromTRS,
	transformPoint,
	transformDir,
	intersectRayQuad,
	pokePointQuad,
	intersectRaySphere
} from "./math3d.js";

import {
	ANTIKYTHERA_30_GEARS,
	createToothedGearGeometry,
	createRingOrCylinderGeometry,
	createIcosahedronGeometry,
	createBoxGeometry,
	createQuadGeometry,
	createStar3DGeometry
} from "./mechanism-builder.js";

import { XRSceneRenderer } from "./xr-renderer.js";

import {
	SpatialHorologyAudio,
	SpatialPrometeoOracle,
	sanitizeLang,
	getStrings
} from "./spatial-audio-oracle.js";

import {
	SEVEN_NATIONS,
	SpatialPanelSurface,
	renderTopHorologyPanel,
	renderLeftGeopoliticsPanel,
	renderRightOraclePanel,
	buildStrataCalloutSurfaces,
	renderStratumBadge
} from "./spatial-panels.js";

const CYCLE_LANGS = ["es", "en", "el", "fr", "de", "it", "pt"];

const HAND_KEY_JOINTS = [
	"wrist",
	"thumb-tip",
	"index-finger-phalanx-intermediate",
	"index-finger-tip",
	"middle-finger-tip",
	"ring-finger-tip",
	"pinky-finger-tip"
];

function detectInitialLanguage() {
	try {
		const params = new URLSearchParams(window.location.search);
		if (params.has("lang")) return sanitizeLang(params.get("lang"));
		const saved = localStorage.getItem("ice6AbrilLang");
		if (saved) return sanitizeLang(saved);
	} catch (_) {}
	return sanitizeLang(navigator.language || "es");
}

function pulseControllerHaptics(inputSource, strength = 0.55, durationMs = 30) {
	try {
		const act = inputSource?.gamepad?.hapticActuators?.[0];
		if (act && typeof act.pulse === "function") {
			act.pulse(strength, durationMs).catch(() => {});
		}
	} catch (_) {}
}

class AntikytheraSanctuaryAR {
	constructor(canvas) {
		this.canvas = canvas;
		const gl = canvas.getContext("webgl2", {
			alpha: true,
			antialias: true,
			premultipliedAlpha: true,
			powerPreference: "high-performance",
			xrCompatible: true
		});
		if (!gl) {
			this.reportFatal("Tu navegador no soporta WebGL2 para renderizar el Santuario 3D.");
			return;
		}
		this.gl = gl;
		this.renderer = new XRSceneRenderer(gl);
		this.audio = new SpatialHorologyAudio();

		const initLang = detectInitialLanguage();
		this.state = {
			lang: initLang,
			inXR: false,
			arSupported: false,
			vrSupported: false,
			xray: 0.18,
			targetXray: 0.18,
			dDaySimulated: false,
			soundEnabled: true,
			selectedNation: 0,
			compareMode: "ia",
			cascadeGuests: 5,
			mechRotX: -0.18,
			mechRotY: 0.25,
			masterPhase: 0,
			placementMode: false
		};

		this.oracle = new SpatialPrometeoOracle(initLang, () => {
			this.rightPanelDirty = true;
			this.syncHudOracleStatus();
		});

		// Transformación raíz del Santuario en el mundo real (en metros)
		this.sanctuaryPos = [0, 1.06, -0.82];
		this.sanctuaryYaw = 0;
		this.xrAnchoredOnce = false;

		// Cámara de Estudio 3D (fallback no-XR)
		this.orbitYaw = 0.0;
		this.orbitPitch = 0.12;
		this.orbitDist = 1.32;
		this.orbitTarget = [0, 1.16, -0.82];
		this.isDraggingOrbit = false;
		this.lastPointer = [0, 0];
		this.pointerNDC = null;

		// Estado WebXR e interacciones bimanuales
		this.xrSession = null;
		this.xrRefSpace = null;
		this.xrViewerSpace = null;
		this.xrHitTestSource = null;
		this.latestHitPoseMatrix = null;

		this.handStates = {
			left: { pinching: false, wasPoking: false, pinchPos: [0, 0, 0], indexPos: [0, 0, 0], active: false },
			right: { pinching: false, wasPoking: false, pinchPos: [0, 0, 0], indexPos: [0, 0, 0], active: false }
		};
		this.oneHandGrab = { active: false, side: null, lastPos: [0, 0, 0] };
		this.twoHandSpread = { active: false, startDist: 0.2, startXray: 0 };
		this.controllerGrab = { source: null, lastRayDir: [0, 0, -1] };
		this.prevTriggerPressed = new WeakMap();

		this.buildMeshesAndPanels();
		this.bindDOMControls();
		this.bindPointerStudioEvents();
		this.probeWebXRCapabilities();

		this.lastTimeMs = performance.now();
		this.lastCountdownSec = -1;
		this.leftPanelDirty = true;
		this.rightPanelDirty = true;
		this.topPanelDirty = true;

		this.onResize();
		window.addEventListener("resize", () => this.onResize());
		requestAnimationFrame((t) => this.onDesktopFrame(t));
	}

	reportFatal(msg) {
		const banner = document.getElementById("arStatusBadge");
		if (banner) banner.textContent = msg;
	}

	buildMeshesAndPanels() {
		const R = this.renderer;

		// 1. Los 30 engranajes astronómicos de bronce / oro / esmeralda
		this.gearMeshes = ANTIKYTHERA_30_GEARS.map((cfg) => ({
			cfg,
			mesh: R.uploadGeometry(
				createToothedGearGeometry({
					teeth: cfg.teeth,
					outerRadius: cfg.r,
					rimInnerRadius: cfg.rim,
					hubRadius: cfg.hub,
					thickness: cfg.t,
					spokes: cfg.spokes,
					toothDepth: Math.max(0.0042, cfg.r * 0.068)
				})
			)
		}));

		// 2. Geometrías estructurales reutilizables
		this.pedestalRingMesh = R.uploadGeometry(
			createRingOrCylinderGeometry({ outerRadius: 0.235, innerRadius: 0.212, height: 0.010, segments: 64 })
		);
		this.innerFrameRingMesh = R.uploadGeometry(
			createRingOrCylinderGeometry({ outerRadius: 0.184, innerRadius: 0.174, height: 0.014, segments: 56 })
		);
		this.shaftMesh = R.uploadGeometry(
			createRingOrCylinderGeometry({ outerRadius: 0.0045, innerRadius: 0, height: 1.0, segments: 16 })
		);
		this.totemBarMesh = R.uploadGeometry(
			createRingOrCylinderGeometry({ outerRadius: 0.016, innerRadius: 0, height: 1.0, segments: 20 })
		);
		this.icosaCoreMesh = R.uploadGeometry(createIcosahedronGeometry(0.036, 1));
		this.nodeDotMesh = R.uploadGeometry(createIcosahedronGeometry(0.009, 0));
		this.anguillaCubeMesh = R.uploadGeometry(createBoxGeometry(0.052, 0.052, 0.052));
		this.gyroRingMesh = R.uploadGeometry(
			createRingOrCylinderGeometry({ outerRadius: 0.064, innerRadius: 0.058, height: 0.005, segments: 44 })
		);
		this.star3DMesh = R.uploadGeometry(createStar3DGeometry(0.017, 0.0072, 0.0045));
		this.laserBeamMesh = R.uploadGeometry(createBoxGeometry(0.0032, 0.0032, 1.0));
		this.hitReticleMesh = R.uploadGeometry(
			createRingOrCylinderGeometry({ outerRadius: 0.095, innerRadius: 0.076, height: 0.003, segments: 40 })
		);
		this.unitQuadMesh = R.uploadGeometry(createQuadGeometry(1.0, 1.0));

		// 3. Los 3 grandes paneles espaciales de alta densidad + 7 Callouts de estratos
		this.topPanel = new SpatialPanelSurface(R, 1344, 480, 0.84, 0.30);
		this.leftPanel = new SpatialPanelSurface(R, 1280, 736, 0.68, 0.39);
		this.rightPanel = new SpatialPanelSurface(R, 1280, 736, 0.68, 0.39);
		this.strataCallouts = buildStrataCalloutSurfaces(R, this.state.lang);
	}

	async probeWebXRCapabilities() {
		const btnEnterAR = document.getElementById("btnEnterQuestAR");
		const badge = document.getElementById("arStatusBadge");

		if (!("xr" in navigator) || !navigator.xr) {
			if (badge) {
				badge.textContent = "🖥️ MODO ESTUDIO 3D ACTIVO · ABRE ESTA URL EN META QUEST 3 / 3S PARA PASSTHROUGH AR";
			}
			return;
		}

		try {
			this.state.arSupported = await navigator.xr.isSessionSupported("immersive-ar");
		} catch (_) {
			this.state.arSupported = false;
		}
		try {
			this.state.vrSupported = await navigator.xr.isSessionSupported("immersive-vr");
		} catch (_) {
			this.state.vrSupported = false;
		}

		if (this.state.arSupported) {
			if (badge) {
				badge.textContent = "✅ META QUEST PASSTHROUGH AR DETECTADO · HAND TRACKING Y VOZ PROMETEO LISTOS";
			}
			if (btnEnterAR) {
				btnEnterAR.disabled = false;
				btnEnterAR.classList.add("is-ready-pulse");
				btnEnterAR.textContent = "🥽 PROYECTAR SANTUARIO EN TU HABITACIÓN (META QUEST AR)";
			}
		} else if (this.state.vrSupported) {
			if (badge) {
				badge.textContent = "🥽 VISOR WEBXR DETECTADO (MODO INMERSIVO DISPONIBLE)";
			}
			if (btnEnterAR) {
				btnEnterAR.disabled = false;
				btnEnterAR.textContent = "🥽 ENTRAR EN SANTUARIO INMERSIVO XR";
			}
		} else {
			if (badge) {
				badge.textContent = "🖥️ ESTUDIO 3D INTERACTIVO · EN META QUEST 3 SE ACTIVARÁ COLOR PASSTHROUGH";
			}
		}
	}

	bindDOMControls() {
		const btnEnterAR = document.getElementById("btnEnterQuestAR");
		if (btnEnterAR) {
			btnEnterAR.addEventListener("click", () => this.startXRSession());
		}

		const btnDomXray = document.getElementById("hudBtnXray");
		if (btnDomXray) {
			btnDomXray.addEventListener("click", () => {
				const next = this.state.targetXray < 0.45 ? 0.65 : this.state.targetXray < 0.9 ? 1.0 : 0.0;
				this.setXrayTarget(next);
			});
		}

		const btnDomDDay = document.getElementById("hudBtnDDay");
		if (btnDomDDay) {
			btnDomDDay.addEventListener("click", () => this.toggleDDaySimulation());
		}

		const btnDomVoice = document.getElementById("hudBtnVoice");
		if (btnDomVoice) {
			btnDomVoice.addEventListener("click", () => {
				this.oracle.toggleTTS();
				this.syncHudOracleStatus();
			});
		}

		const langSel = document.getElementById("hudLangSelect");
		if (langSel) {
			langSel.value = this.state.lang;
			langSel.addEventListener("change", () => this.changeLanguage(langSel.value));
		}

		const hudOracleForm = document.getElementById("hudOracleForm");
		const hudOracleInput = document.getElementById("hudOracleInput");
		if (hudOracleForm && hudOracleInput) {
			hudOracleForm.addEventListener("submit", (e) => {
				e.preventDefault();
				const q = hudOracleInput.value.trim();
				if (!q) return;
				hudOracleInput.value = "";
				this.audio.ensureContext();
				this.oracle.ask(q);
			});
		}

		this.syncHudOracleStatus();
	}

	syncHudOracleStatus() {
		const btnDomVoice = document.getElementById("hudBtnVoice");
		if (btnDomVoice) {
			btnDomVoice.textContent = this.oracle.ttsEnabled ? "🔊 Voz Quest: ON" : "🔇 Voz Quest: OFF";
			btnDomVoice.setAttribute("aria-pressed", String(this.oracle.ttsEnabled));
		}
	}

	changeLanguage(newLang) {
		const clean = sanitizeLang(newLang);
		this.state.lang = clean;
		try {
			localStorage.setItem("ice6AbrilLang", clean);
		} catch (_) {}
		const langSel = document.getElementById("hudLangSelect");
		if (langSel && langSel.value !== clean) langSel.value = clean;

		this.oracle.setLanguage(clean);
		const S = getStrings(clean);
		S.strata.forEach((st, idx) => {
			if (this.strataCallouts[idx]) renderStratumBadge(this.strataCallouts[idx], st);
		});
		this.topPanelDirty = true;
		this.leftPanelDirty = true;
		this.rightPanelDirty = true;
	}

	setXrayTarget(val) {
		this.state.targetXray = Math.max(0, Math.min(1, val));
		this.audio.playHarmonicChord([432, 540, 648]);
		this.topPanelDirty = true;
	}

	toggleDDaySimulation() {
		this.state.dDaySimulated = !this.state.dDaySimulated;
		if (this.state.dDaySimulated) {
			this.state.targetXray = Math.max(this.state.targetXray, 0.85);
			this.audio.playDDayResonance();
		} else {
			this.audio.playBronzeTick(860, 0.05, 0.05);
		}
		this.topPanelDirty = true;
	}

	handlePanelAction(btnId) {
		if (!btnId) return;
		this.audio.ensureContext();
		this.audio.playBronzeTick(1460, 0.032, 0.06);

		if (btnId === "xray_0") return this.setXrayTarget(0.0);
		if (btnId === "xray_55") return this.setXrayTarget(0.55);
		if (btnId === "xray_100") return this.setXrayTarget(1.0);
		if (btnId === "toggle_dday") return this.toggleDDaySimulation();

		if (btnId === "toggle_sound") {
			this.state.soundEnabled = !this.state.soundEnabled;
			this.audio.enabled = this.state.soundEnabled;
			this.topPanelDirty = true;
			return;
		}
		if (btnId === "cycle_lang") {
			const idx = CYCLE_LANGS.indexOf(this.state.lang);
			const next = CYCLE_LANGS[(idx + 1) % CYCLE_LANGS.length];
			this.changeLanguage(next);
			return;
		}
		if (btnId === "recenter_table") {
			this.state.placementMode = !this.state.placementMode;
			if (this.latestHitPoseMatrix) {
				this.snapSanctuaryToHitMatrix(this.latestHitPoseMatrix);
				this.state.placementMode = false;
			}
			this.topPanelDirty = true;
			return;
		}
		if (btnId === "exit_ar") {
			if (this.xrSession) this.xrSession.end().catch(() => {});
			return;
		}

		if (btnId.startsWith("nation_")) {
			const nIdx = parseInt(btnId.slice(7), 10);
			if (!Number.isNaN(nIdx) && nIdx >= 0 && nIdx < SEVEN_NATIONS.length) {
				this.state.selectedNation = nIdx;
				this.leftPanelDirty = true;
			}
			return;
		}
		if (btnId === "cascade_dec") {
			this.state.cascadeGuests = Math.max(1, this.state.cascadeGuests - 1);
			this.leftPanelDirty = true;
			return;
		}
		if (btnId === "cascade_inc") {
			this.state.cascadeGuests = Math.min(15, this.state.cascadeGuests + 1);
			this.leftPanelDirty = true;
			return;
		}
		if (btnId === "cmp_mode_ai") {
			this.state.compareMode = "ai";
			this.leftPanelDirty = true;
			return;
		}
		if (btnId === "cmp_mode_ia") {
			this.state.compareMode = "ia";
			this.leftPanelDirty = true;
			return;
		}

		if (btnId === "oracle_tts") {
			this.oracle.toggleTTS();
			return;
		}
		if (btnId === "oracle_mic") {
			this.oracle.toggleVoiceRecognition();
			return;
		}
		if (btnId === "oracle_qr_toggle") {
			this.oracle.showQR = !this.oracle.showQR;
			this.rightPanelDirty = true;
			return;
		}
		if (btnId === "open_pioneers_tab") {
			window.open("/6abril/#pioneerBox", "_blank", "noopener,noreferrer");
			return;
		}

		const S = getStrings(this.state.lang);
		if (btnId === "ask_q1") return this.oracle.ask(S.q1_full, "fallback_a1");
		if (btnId === "ask_q2") return this.oracle.ask(S.q2_full, "fallback_a2");
		if (btnId === "ask_q3") return this.oracle.ask(S.q3_full, "fallback_a3");
		if (btnId === "ask_q4") return this.oracle.ask(S.q4_full, "fallback_a4");
	}

	async startXRSession() {
		if (!("xr" in navigator) || !navigator.xr) {
			this.reportFatal("WebXR no está disponible en este navegador. Abre anticitera.deft.work/6abril/ar/ en Meta Quest Browser sobre HTTPS.");
			return;
		}
		if (this.xrSession) {
			await this.xrSession.end().catch(() => {});
			return;
		}

		this.audio.ensureContext();
		const mode = this.state.arSupported ? "immersive-ar" : this.state.vrSupported ? "immersive-vr" : null;
		if (!mode) {
			this.reportFatal("Este dispositivo no reporta soporte para immersive-ar. En Meta Quest 3 / 3S asegúrate de entrar por HTTPS.");
			return;
		}

		let session = null;
		try {
			session = await navigator.xr.requestSession(mode, {
				requiredFeatures: ["local-floor"],
				optionalFeatures: ["hit-test", "hand-tracking", "plane-detection", "anchors"]
			});
		} catch (_) {
			try {
				session = await navigator.xr.requestSession(mode, {
					optionalFeatures: ["local-floor", "hit-test", "hand-tracking"]
				});
			} catch (err2) {
				this.reportFatal(`No se pudo iniciar la sesión XR: ${err2?.message || "Verifica conexión HTTPS"}`);
				return;
			}
		}

		this.xrSession = session;
		this.state.inXR = true;
		this.xrAnchoredOnce = false;
		this.topPanelDirty = true;
		document.body.classList.add("xr-active");

		await this.gl.makeXRCompatible();
		const nativeScale =
			typeof XRWebGLLayer.getNativeFramebufferScaleFactor === "function"
				? Math.min(1.45, XRWebGLLayer.getNativeFramebufferScaleFactor(session))
				: 1.0;

		const baseLayer = new XRWebGLLayer(session, this.gl, {
			alpha: true,
			antialias: true,
			depth: true,
			framebufferScaleFactor: nativeScale
		});
		session.updateRenderState({ baseLayer });
		if ("foveation" in baseLayer) {
			try { baseLayer.foveation = 0.65; } catch (_) {}
		}

		try {
			this.xrRefSpace = await session.requestReferenceSpace("local-floor");
			this.refSpaceHeightOffset = 0.0;
		} catch (_) {
			this.xrRefSpace = await session.requestReferenceSpace("local");
			this.refSpaceHeightOffset = 1.35;
		}

		try {
			this.xrViewerSpace = await session.requestReferenceSpace("viewer");
			if (typeof session.requestHitTestSource === "function") {
				this.xrHitTestSource = await session.requestHitTestSource({ space: this.xrViewerSpace });
			}
		} catch (_) {
			this.xrHitTestSource = null;
		}

		session.addEventListener("select", (ev) => this.onXRSelect(ev));
		session.addEventListener("end", () => {
			this.xrSession = null;
			this.xrHitTestSource = null;
			this.latestHitPoseMatrix = null;
			this.state.inXR = false;
			this.topPanelDirty = true;
			document.body.classList.remove("xr-active");
			this.onResize();
		});

		// Bienvenida hablada por los altavoces de las Meta Quest al proyectar el Santuario
		if (this.oracle.ttsEnabled) {
			const welcomeVoice = this.state.lang === "en"
				? "Antikythera Sanctuary projected in your room. Use your hands or controllers to explore the thirty bronze gears and the April sixth countdown."
				: "Santuario de Anticitera proyectado en tu espacio. Usa tus manos o mandos para explorar los treinta engranajes de bronce y el reloj del seis de abril.";
			setTimeout(() => this.oracle.speak(welcomeVoice), 550);
		}

		session.requestAnimationFrame((t, frame) => this.onXRFrame(t, frame));
	}

	snapSanctuaryToHitMatrix(hitMat, viewerPos = null) {
		const hx = hitMat[12];
		const hy = hitMat[13];
		const hz = hitMat[14];
		this.sanctuaryPos[0] = hx;
		this.sanctuaryPos[1] = hy + 0.25;
		this.sanctuaryPos[2] = hz;
		if (viewerPos) {
			const dx = viewerPos[0] - hx;
			const dz = viewerPos[2] - hz;
			if (Math.hypot(dx, dz) > 0.08) {
				this.sanctuaryYaw = Math.atan2(dx, dz);
			}
		}
		this.audio.playHarmonicChord([540, 648, 864]);
	}

	onXRSelect(ev) {
		const src = ev.inputSource;
		if (!src || src.hand) return; // Las manos desnudas gestionan Poke y Pinch con precisión continua
		if (!this.xrRefSpace || !ev.frame) return;

		const rayPose = ev.frame.getPose(src.targetRaySpace, this.xrRefSpace);
		if (!rayPose) return;

		const m = rayPose.transform.matrix;
		const origin = [m[12], m[13] + (this.refSpaceHeightOffset || 0), m[14]];
		const dir = [0, 0, 0];
		transformDir(dir, m, 0, 0, -1);

		if (this.state.placementMode && this.latestHitPoseMatrix) {
			this.snapSanctuaryToHitMatrix(this.latestHitPoseMatrix, origin);
			this.state.placementMode = false;
			this.topPanelDirty = true;
			pulseControllerHaptics(src, 0.75, 50);
			return;
		}

		const hit = this.raycastAllPanels(origin, dir);
		if (hit && hit.btnId) {
			pulseControllerHaptics(src, 0.65, 35);
			this.handlePanelAction(hit.btnId);
		}
	}

	bindPointerStudioEvents() {
		const c = this.canvas;

		const getRayFromEvent = (clientX, clientY) => {
			const rect = c.getBoundingClientRect();
			const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
			const ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
			return this.computeDesktopCameraRay(nx, ny);
		};

		c.addEventListener("pointerdown", (e) => {
			this.audio.ensureContext();
			const ray = getRayFromEvent(e.clientX, e.clientY);
			const hit = this.raycastAllPanels(ray.origin, ray.dir);
			if (hit && hit.btnId) {
				this.handlePanelAction(hit.btnId);
				return;
			}
			this.isDraggingOrbit = true;
			this.lastPointer = [e.clientX, e.clientY];
		});

		window.addEventListener("pointermove", (e) => {
			const rect = c.getBoundingClientRect();
			if (
				e.clientX >= rect.left &&
				e.clientX <= rect.right &&
				e.clientY >= rect.top &&
				e.clientY <= rect.bottom
			) {
				const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
				const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
				this.pointerNDC = [nx, ny];
			}

			if (!this.isDraggingOrbit) return;
			const dx = e.clientX - this.lastPointer[0];
			const dy = e.clientY - this.lastPointer[1];
			this.lastPointer = [e.clientX, e.clientY];

			if (e.shiftKey) {
				this.state.mechRotY += dx * 0.008;
				this.state.mechRotX = Math.max(-1.1, Math.min(1.1, this.state.mechRotX + dy * 0.008));
			} else {
				this.orbitYaw -= dx * 0.0055;
				this.orbitPitch = Math.max(-0.55, Math.min(0.85, this.orbitPitch + dy * 0.0055));
			}
		});

		window.addEventListener("pointerup", () => {
			this.isDraggingOrbit = false;
		});

		c.addEventListener(
			"wheel",
			(e) => {
				e.preventDefault();
				this.orbitDist = Math.max(0.52, Math.min(2.6, this.orbitDist + e.deltaY * 0.0011));
			},
			{ passive: false }
		);
	}

	computeDesktopCamera() {
		const cx =
			this.orbitTarget[0] +
			Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
		const cy = this.orbitTarget[1] + Math.sin(this.orbitPitch) * this.orbitDist;
		const cz =
			this.orbitTarget[2] +
			Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
		const eye = [cx, cy, cz];
		const view = new Float32Array(16);
		mat4LookAt(view, eye, this.orbitTarget, [0, 1, 0]);
		const aspect = Math.max(0.2, this.canvas.width / Math.max(1, this.canvas.height));
		const proj = new Float32Array(16);
		mat4Perspective(proj, (56 * Math.PI) / 180, aspect, 0.04, 24.0);
		return { eye, view, proj };
	}

	computeDesktopCameraRay(ndcX, ndcY) {
		const { eye } = this.computeDesktopCamera();
		const aspect = Math.max(0.2, this.canvas.width / Math.max(1, this.canvas.height));
		const tanHalf = Math.tan((56 * Math.PI) / 360);

		const fx = this.orbitTarget[0] - eye[0];
		const fy = this.orbitTarget[1] - eye[1];
		const fz = this.orbitTarget[2] - eye[2];
		const fl = Math.hypot(fx, fy, fz) || 1;
		const fwd = [fx / fl, fy / fl, fz / fl];

		let rx = fwd[1] * 0 - fwd[2] * 1;
		let ry = fwd[2] * 0 - fwd[0] * 0;
		let rz = fwd[0] * 1 - fwd[1] * 0;
		// fwd x up(0,1,0) = (-fwd.z, 0, fwd.x)
		rx = -fwd[2];
		ry = 0;
		rz = fwd[0];
		const rl = Math.hypot(rx, ry, rz) || 1;
		const right = [rx / rl, ry / rl, rz / rl];

		const up = [
			right[1] * fwd[2] - right[2] * fwd[1],
			right[2] * fwd[0] - right[0] * fwd[2],
			right[0] * fwd[1] - right[1] * fwd[0]
		];

		const dx = fwd[0] + right[0] * ndcX * aspect * tanHalf + up[0] * ndcY * tanHalf;
		const dy = fwd[1] + right[1] * ndcX * aspect * tanHalf + up[1] * ndcY * tanHalf;
		const dz = fwd[2] + right[2] * ndcX * aspect * tanHalf + up[2] * ndcY * tanHalf;
		const dl = Math.hypot(dx, dy, dz) || 1;

		return { origin: eye, dir: [dx / dl, dy / dl, dz / dl] };
	}

	updateSanctuaryLayoutMatrices() {
		const root = new Float32Array(16);
		mat4FromTRS(
			root,
			this.sanctuaryPos[0],
			this.sanctuaryPos[1],
			this.sanctuaryPos[2],
			0,
			this.sanctuaryYaw,
			0,
			1,
			1,
			1
		);
		this.sanctuaryRootMat = root;

		const placeChild = (outMat, lx, ly, lz, rx, ry, rz, sx = 1, sy = 1, sz = 1) => {
			const loc = new Float32Array(16);
			mat4FromTRS(loc, lx, ly, lz, rx, ry, rz, sx, sy, sz);
			mat4Multiply(outMat, root, loc);
		};

		// Panel 1: Arco Horológico Superior (+0.44m sobre el mecanismo, inclinado suavemente hacia tus ojos)
		placeChild(
			this.topPanel.modelMatrix,
			0,
			0.45,
			-0.16,
			0.18,
			0,
			0,
			this.topPanel.worldW,
			this.topPanel.worldH,
			1
		);

		// Panel 2: Ala Izquierda Geopolítica (-42° envolvente)
		placeChild(
			this.leftPanel.modelMatrix,
			-0.66,
			0.12,
			0.10,
			0.04,
			0.64,
			0,
			this.leftPanel.worldW,
			this.leftPanel.worldH,
			1
		);

		// Panel 3: Ala Derecha Oráculo Prometeo (+42° envolvente)
		placeChild(
			this.rightPanel.modelMatrix,
			0.66,
			0.12,
			0.10,
			0.04,
			-0.64,
			0,
			this.rightPanel.worldW,
			this.rightPanel.worldH,
			1
		);
	}

	raycastAllPanels(origin, dir) {
		const panels = [this.topPanel, this.leftPanel, this.rightPanel];
		let best = null;
		for (const p of panels) {
			const hit = intersectRayQuad(origin, dir, p.modelMatrix, p.halfW, p.halfH);
			if (hit && (!best || hit.t < best.t)) {
				best = {
					panel: p,
					t: hit.t,
					u: hit.u,
					v: hit.v,
					worldPoint: hit.worldPoint,
					btnId: p.hitTestUV(hit.u, hit.v)
				};
			}
		}
		return best;
	}

	stepSimulation(nowMs) {
		const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastTimeMs) * 0.001));
		this.lastTimeMs = nowMs;

		const speedMul = this.state.dDaySimulated ? 3.8 : 1.0;
		this.state.masterPhase += dt * 0.42 * speedMul;
		this.state.xray += (this.state.targetXray - this.state.xray) * Math.min(1, dt * 7.5);

		this.updateSanctuaryLayoutMatrices();

		const nowSec = Math.floor(Date.now() / 1000);
		if (nowSec !== this.lastCountdownSec) {
			this.lastCountdownSec = nowSec;
			this.topPanelDirty = true;
			if (this.state.inXR && this.state.soundEnabled) {
				this.audio.playBronzeTick(1120, 0.018, 0.016);
			}
		}

		return dt;
	}

	refreshPanelsIfNeeded() {
		if (this.topPanelDirty) {
			renderTopHorologyPanel(this.topPanel, this.state);
			this.topPanel.flushTexture();
			this.topPanelDirty = false;
		}
		if (this.leftPanelDirty) {
			renderLeftGeopoliticsPanel(this.leftPanel, this.state);
			this.leftPanel.flushTexture();
			this.leftPanelDirty = false;
		}
		if (this.rightPanelDirty) {
			renderRightOraclePanel(this.rightPanel, this.oracle, this.state);
			this.rightPanel.flushTexture();
			this.rightPanelDirty = false;
		}
	}

	updatePanelHoverState(activeHits) {
		for (const p of [this.topPanel, this.leftPanel, this.rightPanel]) {
			const match = activeHits.find((h) => h.panel === p);
			const nextBtn = match ? match.btnId : null;
			const nextUV = match ? [match.u, match.v] : null;

			const uvChanged =
				Boolean(p.hoverCursorUV) !== Boolean(nextUV) ||
				(nextUV &&
					p.hoverCursorUV &&
					(Math.abs(p.hoverCursorUV[0] - nextUV[0]) > 0.004 ||
						Math.abs(p.hoverCursorUV[1] - nextUV[1]) > 0.004));

			if (p.hoveredBtnId !== nextBtn || uvChanged) {
				p.hoveredBtnId = nextBtn;
				p.hoverCursorUV = nextUV;
				if (p === this.topPanel) this.topPanelDirty = true;
				if (p === this.leftPanel) this.leftPanelDirty = true;
				if (p === this.rightPanel) this.rightPanelDirty = true;
			}
		}
	}

	processXRInputs(frame, dt, viewerPos) {
		const session = frame.session;
		const refSpace = this.xrRefSpace;
		const yOff = this.refSpaceHeightOffset || 0;

		const panelHits = [];
		this.frameJointSpheres = [];
		this.frameLasers = [];

		this.handStates.left.active = false;
		this.handStates.right.active = false;

		const mechWorldCenter = [0, 0, 0];
		transformPoint(mechWorldCenter, this.sanctuaryRootMat, 0, 0.02, 0);

		for (const src of session.inputSources) {
			// A) SEGUIMIENTO NATIVO DE MANOS DESNUDAS (Meta Quest Hand Tracking)
			if (src.hand && typeof frame.getJointPose === "function") {
				const side = src.handedness === "left" ? "left" : "right";
				const hs = this.handStates[side];
				hs.active = true;

				let thumbTip = null;
				let indexTip = null;

				for (const jName of HAND_KEY_JOINTS) {
					const jointSpace = src.hand.get(jName);
					if (!jointSpace) continue;
					const jp = frame.getJointPose(jointSpace, refSpace);
					if (!jp) continue;
					const p = [
						jp.transform.position.x,
						jp.transform.position.y + yOff,
						jp.transform.position.z
					];
					if (jName === "thumb-tip") thumbTip = p;
					if (jName === "index-finger-tip") indexTip = p;
					this.frameJointSpheres.push({
						pos: p,
						isTip: jName === "index-finger-tip" || jName === "thumb-tip",
						radius: jName === "index-finger-tip" ? 0.0095 : 0.0065
					});
				}

				// 1. Direct Finger Poke sobre los 3 paneles holográficos
				if (indexTip) {
					hs.indexPos = indexTip;
					let pokedAny = false;
					for (const p of [this.topPanel, this.leftPanel, this.rightPanel]) {
						const pk = pokePointQuad(indexTip, p.modelMatrix, p.halfW, p.halfH);
						if (!pk) continue;
						const btnId = p.hitTestUV(pk.u, pk.v);
						panelHits.push({ panel: p, u: pk.u, v: pk.v, btnId });
						if (pk.depth <= 0.022) {
							pokedAny = true;
							if (!hs.wasPoking && btnId) {
								hs.wasPoking = true;
								this.handlePanelAction(btnId);
							}
						}
					}
					if (!pokedAny && hs.wasPoking) {
						// Histéresis de liberación a 3.4 cm para evitar rebotes
						let stillClose = false;
						for (const p of [this.topPanel, this.leftPanel, this.rightPanel]) {
							const pk = pokePointQuad(indexTip, p.modelMatrix, p.halfW, p.halfH);
							if (pk && pk.depth <= 0.034) stillClose = true;
						}
						if (!stillClose) hs.wasPoking = false;
					}
				}

				// 2. Detección de Pellizco (Pinch) con histéresis
				if (thumbTip && indexTip) {
					const dPinch = Math.hypot(
						thumbTip[0] - indexTip[0],
						thumbTip[1] - indexTip[1],
						thumbTip[2] - indexTip[2]
					);
					const mid = [
						(thumbTip[0] + indexTip[0]) * 0.5,
						(thumbTip[1] + indexTip[1]) * 0.5,
						(thumbTip[2] + indexTip[2]) * 0.5
					];
					hs.pinchPos = mid;

					if (!hs.pinching && dPinch < 0.023) {
						hs.pinching = true;
						this.audio.playBronzeTick(1320, 0.02, 0.03);
					} else if (hs.pinching && dPinch > 0.037) {
						hs.pinching = false;
					}
				} else {
					hs.pinching = false;
				}
				continue;
			}

			// B) MANDOS META QUEST TOUCH (Puntero láser + Gatillo + Grip + Thumbstick)
			if (src.targetRayMode === "tracked-pointer" && src.targetRaySpace) {
				const rayPose = frame.getPose(src.targetRaySpace, refSpace);
				if (!rayPose) continue;
				const m = rayPose.transform.matrix;
				const origin = [m[12], m[13] + yOff, m[14]];
				const dir = [0, 0, 0];
				transformDir(dir, m, 0, 0, -1);

				const hit = this.raycastAllPanels(origin, dir);
				let beamLen = 1.65;
				if (hit) {
					beamLen = hit.t;
					panelHits.push(hit);
				} else {
					const tSphere = intersectRaySphere(origin, dir, mechWorldCenter, 0.24);
					if (tSphere !== null) beamLen = tSphere;
				}

				this.frameLasers.push({ origin, dir, length: beamLen, hit: Boolean(hit?.btnId) });

				const gp = src.gamepad;
				if (gp) {
					// Gatillo mantenido sobre el Mecanismo -> rotar libremente
					const triggerDown = Boolean(gp.buttons?.[0]?.pressed);
					const squeezeDown = Boolean(gp.buttons?.[1]?.pressed);

					if (triggerDown && !hit) {
						const tMech = intersectRaySphere(origin, dir, mechWorldCenter, 0.28);
						if (tMech !== null || this.controllerGrab.source === src) {
							if (this.controllerGrab.source !== src) {
								this.controllerGrab.source = src;
								this.controllerGrab.lastRayDir = [...dir];
							} else {
								const dx = dir[0] - this.controllerGrab.lastRayDir[0];
								const dy = dir[1] - this.controllerGrab.lastRayDir[1];
								this.state.mechRotY += dx * 4.2;
								this.state.mechRotX = Math.max(-1.2, Math.min(1.2, this.state.mechRotX - dy * 4.2));
								this.controllerGrab.lastRayDir = [...dir];
							}
						}
					} else if (this.controllerGrab.source === src) {
						this.controllerGrab.source = null;
					}

					// Botón lateral Grip (Squeeze) -> Mover Santuario a la mesa o a donde apuntes
					if (squeezeDown) {
						if (this.latestHitPoseMatrix) {
							this.snapSanctuaryToHitMatrix(this.latestHitPoseMatrix, viewerPos);
						} else {
							this.sanctuaryPos[0] = origin[0] + dir[0] * 0.78;
							this.sanctuaryPos[1] = origin[1] + dir[1] * 0.78;
							this.sanctuaryPos[2] = origin[2] + dir[2] * 0.78;
							this.sanctuaryYaw = Math.atan2(viewerPos[0] - this.sanctuaryPos[0], viewerPos[2] - this.sanctuaryPos[2]);
						}
					}

					// Thumbstick vertical -> Despiezar Rayos-X de los 30 engranajes; horizontal -> girar tiempo
					const axX = gp.axes?.[2] ?? gp.axes?.[0] ?? 0;
					const axY = gp.axes?.[3] ?? gp.axes?.[1] ?? 0;
					if (Math.abs(axY) > 0.18) {
						this.state.targetXray = Math.max(0, Math.min(1, this.state.targetXray - axY * dt * 0.85));
						this.topPanelDirty = true;
					}
					if (Math.abs(axX) > 0.18) {
						this.state.masterPhase += axX * dt * 2.2;
					}
				}
			}
		}

		// C) GESTOS BIMANUALES Y MONOMANUALES SOBRE EL MECANISMO DE ANTICITERA
		const L = this.handStates.left;
		const R = this.handStates.right;

		if (L.active && R.active && L.pinching && R.pinching) {
			// Gesto estrella: separar ambas manos en el aire despieza axialmente los 30 engranajes
			const dist = Math.hypot(
				L.pinchPos[0] - R.pinchPos[0],
				L.pinchPos[1] - R.pinchPos[1],
				L.pinchPos[2] - R.pinchPos[2]
			);
			if (!this.twoHandSpread.active) {
				this.twoHandSpread.active = true;
				this.twoHandSpread.startDist = Math.max(0.06, dist);
				this.twoHandSpread.startXray = this.state.targetXray;
				this.oneHandGrab.active = false;
			} else {
				const delta = (dist - this.twoHandSpread.startDist) * 2.4;
				this.state.targetXray = Math.max(0, Math.min(1, this.twoHandSpread.startXray + delta));
				this.topPanelDirty = true;
			}
		} else {
			this.twoHandSpread.active = false;
			const activePincher = L.active && L.pinching ? "left" : R.active && R.pinching ? "right" : null;
			if (activePincher) {
				const handObj = this.handStates[activePincher];
				const distToMech = Math.hypot(
					handObj.pinchPos[0] - mechWorldCenter[0],
					handObj.pinchPos[1] - mechWorldCenter[1],
					handObj.pinchPos[2] - mechWorldCenter[2]
				);
				if (!this.oneHandGrab.active && distToMech < 0.38) {
					this.oneHandGrab.active = true;
					this.oneHandGrab.side = activePincher;
					this.oneHandGrab.lastPos = [...handObj.pinchPos];
				} else if (this.oneHandGrab.active && this.oneHandGrab.side === activePincher) {
					const dx = handObj.pinchPos[0] - this.oneHandGrab.lastPos[0];
					const dy = handObj.pinchPos[1] - this.oneHandGrab.lastPos[1];
					this.state.mechRotY += dx * 6.5;
					this.state.mechRotX = Math.max(-1.25, Math.min(1.25, this.state.mechRotX - dy * 6.5));
					this.oneHandGrab.lastPos = [...handObj.pinchPos];
				}
			} else {
				this.oneHandGrab.active = false;
			}
		}

		this.updatePanelHoverState(panelHits);
	}

	renderSceneForEye(projMat, viewMat, camPos, timeSec) {
		const R = this.renderer;
		const root = this.sanctuaryRootMat;
		const xray = this.state.xray;

		const mechPivot = new Float32Array(16);
		const mechLocal = new Float32Array(16);
		mat4FromTRS(mechLocal, 0, 0.02, 0.04, this.state.mechRotX, this.state.mechRotY, 0, 1, 1, 1);
		mat4Multiply(mechPivot, root, mechLocal);

		const tmpLocal = new Float32Array(16);
		const tmpWorld = new Float32Array(16);

		// =====================================================================
		// PASADA 1: GEOMETRÍA OPACA PBR (30 Engranajes, Aro Base, Estrellas UE, Tótems, Orbe Prometeo)
		// =====================================================================
		R.beginSolidPass(projMat, viewMat, camPos, timeSec, xray);

		// 1.1 Aro de Anclaje del Pedestal y Marco Exterior Helénico
		mat4FromTRS(tmpLocal, 0, -0.20, 0.04, Math.PI * 0.5, 0, this.state.masterPhase * 0.12, 1, 1, 1);
		mat4Multiply(tmpWorld, root, tmpLocal);
		R.drawPBRMesh(this.pedestalRingMesh, tmpWorld, {
			baseColor: [0.85, 0.68, 0.30],
			metallic: 0.90,
			roughness: 0.26,
			patina: 0.35
		});

		mat4FromTRS(tmpLocal, 0, 0, 0, 0, 0, -this.state.masterPhase * 0.08, 1, 1, 1);
		mat4Multiply(tmpWorld, mechPivot, tmpLocal);
		R.drawPBRMesh(this.innerFrameRingMesh, tmpWorld, {
			baseColor: [0.76, 0.58, 0.24],
			metallic: 0.88,
			roughness: 0.32,
			patina: 0.75
		});

		// 1.2 Los 30 Engranajes Astronómicos Desmontables por Estratos
		const explodeSpread = xray * 0.068;
		for (const item of this.gearMeshes) {
			const g = item.cfg;
			const zExploded = g.z + g.stratum * explodeSpread;
			const angle = this.state.masterPhase * g.ratio;

			mat4FromTRS(tmpLocal, g.x, g.y, zExploded, 0, 0, angle, 1, 1, 1);
			mat4Multiply(tmpWorld, mechPivot, tmpLocal);

			let baseColor = [0.74, 0.54, 0.22];
			let patina = 1.0;
			let emissive = [0, 0, 0];
			if (g.alloy === "gold") {
				baseColor = [0.94, 0.79, 0.42];
				patina = 0.45;
			} else if (g.alloy === "emerald") {
				baseColor = [0.12, 0.74, 0.54];
				patina = 0.20;
				emissive = [0.02 * xray, 0.14 * xray, 0.09 * xray];
			}

			R.drawPBRMesh(item.mesh, tmpWorld, {
				baseColor,
				emissive,
				metallic: 0.88,
				roughness: 0.34,
				patina
			});
		}

		// 1.3 Núcleo Soberano .IA en el corazón axial (Estrato 0)
		const corePulse = 1.0 + Math.sin(timeSec * 3.4) * 0.08 * (0.3 + xray);
		mat4FromTRS(tmpLocal, 0, 0, 0, timeSec * 0.7, timeSec * 1.1, 0, corePulse, corePulse, corePulse);
		mat4Multiply(tmpWorld, mechPivot, tmpLocal);
		R.drawPBRMesh(this.icosaCoreMesh, tmpWorld, {
			baseColor: [0.10, 0.82, 0.60],
			emissive: [0.04 + 0.10 * xray, 0.24 + 0.25 * xray, 0.18 + 0.15 * xray],
			metallic: 0.95,
			roughness: 0.14,
			patina: 0.0,
			xrayOverride: 1.0
		});

		// 1.4 Corona de las 12 Estrellas de la Unión Europea (se eleva y expande en el Día D)
		const crownRadius = this.state.dDaySimulated ? 0.34 : 0.23;
		const crownY = this.state.dDaySimulated ? 0.24 : 0.02;
		const starScale = this.state.dDaySimulated ? 1.35 : 0.78;
		for (let i = 0; i < 12; i++) {
			const a = (i / 12) * Math.PI * 2 + timeSec * (this.state.dDaySimulated ? 0.85 : 0.22);
			const sx = Math.cos(a) * crownRadius;
			const sy = crownY + (this.state.dDaySimulated ? Math.sin(timeSec * 2 + i) * 0.012 : Math.sin(a) * 0.04);
			const sz = this.state.dDaySimulated ? Math.sin(a) * crownRadius + 0.04 : 0.04 + Math.sin(a) * 0.08;

			mat4FromTRS(tmpLocal, sx, sy, sz, 0, -a + Math.PI * 0.5, 0, starScale, starScale, starScale);
			mat4Multiply(tmpWorld, root, tmpLocal);
			R.drawPBRMesh(this.star3DMesh, tmpWorld, {
				baseColor: [0.98, 0.85, 0.44],
				emissive: this.state.dDaySimulated ? [0.35, 0.26, 0.06] : [0.08, 0.06, 0.01],
				metallic: 0.96,
				roughness: 0.16,
				patina: 0.0,
				xrayOverride: 0.5
			});
		}

		// 1.5 Esculturas del Ala Izquierda: 7 Columnas Nacionales + Cubo .ai vs Icosaedro .IA + Nodos Cascada
		SEVEN_NATIONS.forEach((nat, idx) => {
			const colH = 0.035 + nat.ratio * 0.105;
			const offset = (idx - 3) * 0.052;
			const isSel = this.state.selectedNation === idx;
			mat4FromTRS(
				tmpLocal,
				-0.58 + Math.cos(0.64) * offset,
				-0.16 + colH * 0.5,
				0.18 - Math.sin(0.64) * offset,
				Math.PI * 0.5,
				0,
				0,
				1,
				1,
				colH
			);
			mat4Multiply(tmpWorld, root, tmpLocal);
			R.drawPBRMesh(this.totemBarMesh, tmpWorld, {
				baseColor: isSel ? [0.96, 0.82, 0.42] : [0.15, 0.45, 0.85],
				emissive: isSel ? [0.22, 0.16, 0.04] : [0.02, 0.06, 0.16],
				metallic: 0.85,
				roughness: 0.25,
				patina: 0.0,
				xrayOverride: 0.0
			});
		});

		// Duelo escultórico .ai (Cubo opaco rojizo) vs .IA (Poliedro esmeralda)
		mat4FromTRS(tmpLocal, -0.44, -0.15, 0.30, timeSec * 0.5, timeSec * 0.7, 0, 0.85, 0.85, 0.85);
		mat4Multiply(tmpWorld, root, tmpLocal);
		R.drawPBRMesh(this.anguillaCubeMesh, tmpWorld, {
			baseColor: [0.65, 0.14, 0.16],
			emissive: this.state.compareMode === "ai" ? [0.24, 0.03, 0.03] : [0.04, 0.0, 0.0],
			metallic: 0.35,
			roughness: 0.65,
			patina: 0.0,
			xrayOverride: 0.0
		});

		const iaScale = this.state.compareMode === "ia" ? 1.18 : 0.92;
		mat4FromTRS(tmpLocal, -0.33, -0.15, 0.24, -timeSec * 0.6, timeSec * 0.9, 0, iaScale, iaScale, iaScale);
		mat4Multiply(tmpWorld, root, tmpLocal);
		R.drawPBRMesh(this.icosaCoreMesh, tmpWorld, {
			baseColor: [0.12, 0.86, 0.62],
			emissive: this.state.compareMode === "ia" ? [0.06, 0.28, 0.18] : [0.02, 0.08, 0.05],
			metallic: 0.92,
			roughness: 0.15,
			patina: 0.0,
			xrayOverride: 0.8
		});

		// Constelación de Nodos Ciudadanos (Cascada Viral)
		const visibleNodes = Math.min(28, 4 + this.state.cascadeGuests * 2);
		for (let n = 0; n < visibleNodes; n++) {
			const ang = (n / visibleNodes) * Math.PI * 2 + timeSec * 0.35;
			const rad = 0.29 + (n % 3) * 0.035;
			mat4FromTRS(
				tmpLocal,
				Math.cos(ang) * rad,
				-0.19 + Math.sin(ang * 3 + timeSec) * 0.018,
				0.04 + Math.sin(ang) * rad,
				timeSec,
				ang,
				0,
				1,
				1,
				1
			);
			mat4Multiply(tmpWorld, root, tmpLocal);
			R.drawPBRMesh(this.nodeDotMesh, tmpWorld, {
				baseColor: [0.20, 0.90, 0.66],
				emissive: [0.06, 0.25, 0.16],
				metallic: 0.9,
				roughness: 0.2,
				patina: 0.0,
				xrayOverride: 0.0
			});
		}

		// 1.6 Escultura Giroscópica Viva de Prometeo v3.1 (Ala Derecha, pulsa al hablar por los altavoces Quest)
		const voiceAmp = this.oracle.isSpeaking
			? 1.18 + Math.sin(timeSec * 16.0) * 0.14
			: this.oracle.isListening
				? 1.12 + Math.sin(timeSec * 9.0) * 0.10
				: 1.0 + Math.sin(timeSec * 2.4) * 0.04;

		mat4FromTRS(tmpLocal, 0.42, -0.14, 0.26, timeSec * 0.9, timeSec * 1.3, 0, voiceAmp, voiceAmp, voiceAmp);
		mat4Multiply(tmpWorld, root, tmpLocal);
		R.drawPBRMesh(this.icosaCoreMesh, tmpWorld, {
			baseColor: this.oracle.isListening ? [0.98, 0.38, 0.38] : [0.95, 0.82, 0.44],
			emissive: this.oracle.isSpeaking
				? [0.12, 0.42, 0.28]
				: this.oracle.isListening
					? [0.42, 0.08, 0.08]
					: [0.12, 0.10, 0.03],
			metallic: 0.95,
			roughness: 0.14,
			patina: 0.0,
			xrayOverride: 0.6
		});

		for (let g = 0; g < 3; g++) {
			mat4FromTRS(
				tmpLocal,
				0.42,
				-0.14,
				0.26,
				timeSec * (0.8 + g * 0.45) + g,
				timeSec * (0.6 - g * 0.5),
				g * 1.04,
				1 + g * 0.14,
				1 + g * 0.14,
				1
			);
			mat4Multiply(tmpWorld, root, tmpLocal);
			R.drawPBRMesh(this.gyroRingMesh, tmpWorld, {
				baseColor: [0.88, 0.72, 0.36],
				emissive: this.oracle.isSpeaking ? [0.06, 0.22, 0.14] : [0.03, 0.02, 0.0],
				metallic: 0.92,
				roughness: 0.22,
				patina: 0.2,
				xrayOverride: 0.3
			});
		}

		// 1.7 Articulaciones de Hand Tracking y Punteros Láser de Mandos Quest Touch
		if (this.state.inXR) {
			if (this.frameJointSpheres) {
				for (const j of this.frameJointSpheres) {
					const s = j.radius / 0.009;
					mat4FromTRS(tmpWorld, j.pos[0], j.pos[1], j.pos[2], 0, 0, 0, s, s, s);
					R.drawPBRMesh(this.nodeDotMesh, tmpWorld, {
						baseColor: j.isTip ? [0.20, 0.95, 0.68] : [0.95, 0.82, 0.44],
						emissive: j.isTip ? [0.12, 0.42, 0.28] : [0.14, 0.10, 0.02],
						metallic: 0.9,
						roughness: 0.2,
						patina: 0.0,
						xrayOverride: 0.0
					});
				}
			}
		}

		// =====================================================================
		// PASADA 2: ELEMENTOS TRANSLÚCIDOS PBR (Eje láser coaxial Rayos-X, Rayos de mando, Retícula de mesa)
		// =====================================================================
		R.beginTranslucentPBRPass();

		if (xray > 0.06) {
			const shaftLen = 0.16 + xray * 0.46;
			mat4FromTRS(tmpLocal, 0, 0, 0, 0, 0, 0, 1, 1, shaftLen);
			mat4Multiply(tmpWorld, mechPivot, tmpLocal);
			R.drawPBRMesh(this.shaftMesh, tmpWorld, {
				baseColor: [0.20, 0.96, 0.72],
				emissive: [0.15, 0.65, 0.46],
				metallic: 0.5,
				roughness: 0.1,
				alpha: Math.min(0.82, xray * 0.9),
				patina: 0.0,
				xrayOverride: 1.0
			});
		}

		if (this.state.inXR && this.frameLasers) {
			for (const lz of this.frameLasers) {
				const midX = lz.origin[0] + lz.dir[0] * lz.length * 0.5;
				const midY = lz.origin[1] + lz.dir[1] * lz.length * 0.5;
				const midZ = lz.origin[2] + lz.dir[2] * lz.length * 0.5;
				const yaw = Math.atan2(lz.dir[0], lz.dir[2]);
				const pitch = -Math.asin(Math.max(-1, Math.min(1, lz.dir[1])));
				mat4FromTRS(tmpWorld, midX, midY, midZ, pitch, yaw, 0, 1, 1, lz.length);
				R.drawPBRMesh(this.laserBeamMesh, tmpWorld, {
					baseColor: lz.hit ? [0.25, 0.98, 0.72] : [0.96, 0.84, 0.48],
					emissive: lz.hit ? [0.20, 0.75, 0.52] : [0.45, 0.36, 0.12],
					metallic: 0.4,
					roughness: 0.2,
					alpha: 0.72,
					patina: 0.0,
					xrayOverride: 0.0
				});
			}
		}

		if (this.state.inXR && this.state.placementMode && this.latestHitPoseMatrix) {
			const hm = this.latestHitPoseMatrix;
			mat4FromTRS(tmpWorld, hm[12], hm[13] + 0.004, hm[14], Math.PI * 0.5, timeSec * 1.4, 0, 1, 1, 1);
			R.drawPBRMesh(this.hitReticleMesh, tmpWorld, {
				baseColor: [0.20, 0.96, 0.68],
				emissive: [0.18, 0.68, 0.45],
				metallic: 0.6,
				roughness: 0.2,
				alpha: 0.85,
				patina: 0.0,
				xrayOverride: 0.0
			});
		}

		// =====================================================================
		// PASADA 3: PANELES HOLOGRÁFICOS MIPMAPPED DE ALTA NITIDEZ + ETIQUETAS RAYOS-X
		// =====================================================================
		R.beginPanelPass(projMat, viewMat);

		R.drawPanel(
			this.unitQuadMesh,
			this.topPanel.texture,
			this.topPanel.modelMatrix,
			0.97,
			this.topPanel.hoveredBtnId ? 1.0 : 0.0
		);
		R.drawPanel(
			this.unitQuadMesh,
			this.leftPanel.texture,
			this.leftPanel.modelMatrix,
			0.96,
			this.leftPanel.hoveredBtnId ? 1.0 : 0.0
		);
		R.drawPanel(
			this.unitQuadMesh,
			this.rightPanel.texture,
			this.rightPanel.modelMatrix,
			0.96,
			this.rightPanel.hoveredBtnId ? 1.0 : 0.0
		);

		// Etiquetas de los 7 estratos cuando se despiezan los engranajes en Rayos-X
		if (xray > 0.26) {
			const calloutAlpha = Math.min(0.95, (xray - 0.26) / 0.32);
			for (let i = 0; i < this.strataCallouts.length; i++) {
				const surf = this.strataCallouts[i];
				const zPos = surf.stratumZ * explodeSpread;
				const sideSign = i % 2 === 0 ? 1 : -1;
				mat4FromTRS(
					tmpLocal,
					sideSign * 0.25,
					0.13 - i * 0.038,
					zPos,
					0,
					0,
					0,
					surf.worldW,
					surf.worldH,
					1
				);
				mat4Multiply(tmpWorld, mechPivot, tmpLocal);
				R.drawPanel(this.unitQuadMesh, surf.texture, tmpWorld, calloutAlpha, 0.0);
			}
		}

		this.gl.depthMask(true);
	}

	onXRFrame(timeMs, frame) {
		const session = frame.session;
		session.requestAnimationFrame((t, f) => this.onXRFrame(t, f));

		const dt = this.stepSimulation(timeMs);
		const pose = frame.getViewerPose(this.xrRefSpace);
		if (!pose) return;

		const yOff = this.refSpaceHeightOffset || 0;
		const vp = pose.transform.position;
		const viewerPos = [vp.x, vp.y + yOff, vp.z];

		// En el primer fotograma XR, situar ergonómicamente el Santuario frente al usuario a altura de mesa
		if (!this.xrAnchoredOnce) {
			this.xrAnchoredOnce = true;
			const vm = pose.transform.matrix;
			let fx = -vm[8];
			let fz = -vm[10];
			const fl = Math.hypot(fx, fz) || 1;
			fx /= fl;
			fz /= fl;

			this.sanctuaryPos[0] = viewerPos[0] + fx * 0.78;
			this.sanctuaryPos[1] = Math.max(0.72, viewerPos[1] - 0.34);
			this.sanctuaryPos[2] = viewerPos[2] + fz * 0.78;
			this.sanctuaryYaw = Math.atan2(-fx, -fz);
			this.updateSanctuaryLayoutMatrices();
		}

		// Hit-test continuo contra mesas/suelo reales de la habitación en Meta Quest 3 / 3S
		if (this.xrHitTestSource) {
			const hits = frame.getHitTestResults(this.xrHitTestSource);
			if (hits && hits.length > 0) {
				const hp = hits[0].getPose(this.xrRefSpace);
				if (hp) {
					this.latestHitPoseMatrix = new Float32Array(hp.transform.matrix);
					this.latestHitPoseMatrix[13] += yOff;
				}
			}
		}

		// Actualizar audio 3D HRTF con la posición real de tu cabeza y del Mecanismo
		const vm = pose.transform.matrix;
		this.audio.updatePositions(
			[this.sanctuaryPos[0], this.sanctuaryPos[1] + 0.02, this.sanctuaryPos[2]],
			viewerPos,
			[-vm[8], -vm[9], -vm[10]],
			[vm[4], vm[5], vm[6]]
		);

		this.processXRInputs(frame, dt, viewerPos);
		this.refreshPanelsIfNeeded();

		const gl = this.gl;
		const baseLayer = session.renderState.baseLayer;
		gl.bindFramebuffer(gl.FRAMEBUFFER, baseLayer.framebuffer);
		// Alpha = 0.0 -> Revela limpiamente el Color Passthrough de las Meta Quest 3 / 3S
		gl.clearColor(0.0, 0.0, 0.0, 0.0);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

		const timeSec = timeMs * 0.001;
		for (const view of pose.views) {
			const vpRect = baseLayer.getViewport(view);
			gl.viewport(vpRect.x, vpRect.y, vpRect.width, vpRect.height);

			const eyeViewMat = new Float32Array(view.transform.inverse.matrix);
			if (yOff !== 0) {
				// Compensar altura si el visor cayó al espacio 'local' sin 'local-floor'
				const shift = new Float32Array(16);
				mat4FromTRS(shift, 0, -yOff, 0, 0, 0, 0, 1, 1, 1);
				mat4Multiply(eyeViewMat, eyeViewMat, shift);
			}
			const eyePos = [
				view.transform.position.x,
				view.transform.position.y + yOff,
				view.transform.position.z
			];

			this.renderSceneForEye(view.projectionMatrix, eyeViewMat, eyePos, timeSec);
		}
	}

	onDesktopFrame(timeMs) {
		requestAnimationFrame((t) => this.onDesktopFrame(t));
		if (this.state.inXR) return;

		this.stepSimulation(timeMs);

		if (this.pointerNDC && !this.isDraggingOrbit) {
			const ray = this.computeDesktopCameraRay(this.pointerNDC[0], this.pointerNDC[1]);
			const hit = this.raycastAllPanels(ray.origin, ray.dir);
			this.updatePanelHoverState(hit ? [hit] : []);
			this.canvas.style.cursor = hit?.btnId ? "pointer" : "grab";
		} else if (this.isDraggingOrbit) {
			this.canvas.style.cursor = "grabbing";
		}

		this.refreshPanelsIfNeeded();

		const { eye, view, proj } = this.computeDesktopCamera();
		this.audio.updatePositions(this.sanctuaryPos, eye, [0, 0, -1], [0, 1, 0]);

		const gl = this.gl;
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, this.canvas.width, this.canvas.height);
		gl.clearColor(0.0, 0.0, 0.0, 0.0);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

		this.renderSceneForEye(proj, view, eye, timeMs * 0.001);
	}

	onResize() {
		if (this.state.inXR) return;
		const dpr = Math.min(2, window.devicePixelRatio || 1);
		const w = Math.max(1, Math.floor(window.innerWidth * dpr));
		const h = Math.max(1, Math.floor(window.innerHeight * dpr));
		if (this.canvas.width !== w || this.canvas.height !== h) {
			this.canvas.width = w;
			this.canvas.height = h;
		}
	}
}

window.addEventListener("DOMContentLoaded", () => {
	const canvas = document.getElementById("sanctuaryXRCanvas");
	if (canvas) {
		new AntikytheraSanctuaryAR(canvas);
	}
});
