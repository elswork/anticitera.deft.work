/**
 * spatial-panels.js — Paneles Espaciales de Alta Nitidez (Canvas 2D -> Mipmapped WebGL2)
 * Diseñado específicamente para óptica Pancake de Meta Quest 3 y Fresnel de Meta Quest 3S.
 * Registra regiones interactivas exactas para Finger Poke (Hand Tracking) y Puntero Láser.
 */

import { encodeQRMatrix } from "./math3d.js";
import { getStrings } from "./spatial-audio-oracle.js";

export const SEVEN_NATIONS = [
	{ code: "ES", name: "ESPAÑA", threshold: "43.920", ratio: 0.75 },
	{ code: "EL", name: "ΕΛΛΑΔΑ", threshold: "15.120", ratio: 0.36 },
	{ code: "FR", name: "FRANCE", threshold: "58.320", ratio: 1.00 },
	{ code: "PT", name: "PORTUGAL", threshold: "15.120", ratio: 0.36 },
	{ code: "HU", name: "MAGYARORSZÁG", threshold: "15.120", ratio: 0.36 },
	{ code: "HR", name: "HRVATSKA", threshold: "8.640", ratio: 0.24 },
	{ code: "CY", name: "ΚΥΠΡΟΣ", threshold: "4.320", ratio: 0.16 }
];

const QR_MATRIX_PIONEERS = encodeQRMatrix("https://anticitera.deft.work/6abril/");

function roundRect(ctx, x, y, w, h, r) {
	const rr = Math.min(r, w * 0.5, h * 0.5);
	ctx.beginPath();
	ctx.moveTo(x + rr, y);
	ctx.arcTo(x + w, y, x + w, y + h, rr);
	ctx.arcTo(x + w, y + h, x, y + h, rr);
	ctx.arcTo(x, y + h, x, y, rr);
	ctx.arcTo(x, y, x + w, y, rr);
	ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 7) {
	const words = String(text || "").split(/\s+/);
	let line = "";
	let lineCount = 0;
	for (let n = 0; n < words.length; n++) {
		const testLine = line ? `${line} ${words[n]}` : words[n];
		if (ctx.measureText(testLine).width > maxWidth && line) {
			lineCount++;
			if (lineCount >= maxLines) {
				ctx.fillText(`${line}…`, x, y);
				return y + lineHeight;
			}
			ctx.fillText(line, x, y);
			line = words[n];
			y += lineHeight;
		} else {
			line = testLine;
		}
	}
	if (line) {
		ctx.fillText(line, x, y);
		y += lineHeight;
	}
	return y;
}

function drawGlassShell(ctx, w, h, accentColor = "#C89D3C") {
	ctx.clearRect(0, 0, w, h);

	// Fondo translúcido zafiro-obsidiana de alto contraste sobre Passthrough
	const grad = ctx.createLinearGradient(0, 0, 0, h);
	grad.addColorStop(0, "rgba(7, 13, 28, 0.90)");
	grad.addColorStop(1, "rgba(4, 8, 18, 0.94)");
	roundRect(ctx, 8, 8, w - 16, h - 16, 30);
	ctx.fillStyle = grad;
	ctx.fill();

	// Borde exterior de bronce helénico
	ctx.lineWidth = 3.5;
	ctx.strokeStyle = "rgba(242, 217, 141, 0.68)";
	ctx.stroke();

	// Franja luminosa superior institucional
	const topBar = ctx.createLinearGradient(28, 0, w - 28, 0);
	topBar.addColorStop(0, "#003399");
	topBar.addColorStop(0.5, accentColor);
	topBar.addColorStop(1, "#10B981");
	roundRect(ctx, 32, 10, w - 64, 7, 3.5);
	ctx.fillStyle = topBar;
	ctx.fill();
}

function drawInteractiveBtn(ctx, buttons, { id, x, y, w, h, label, active = false, primary = false, danger = false, hoveredId = null, fontSize = 22 }) {
	const isHover = hoveredId === id;
	roundRect(ctx, x, y, w, h, 14);
	if (primary) {
		const g = ctx.createLinearGradient(x, y, x + w, y + h);
		g.addColorStop(0, isHover ? "#FFF0B8" : "#F2D98D");
		g.addColorStop(1, "#C89D3C");
		ctx.fillStyle = g;
	} else if (danger) {
		ctx.fillStyle = isHover ? "rgba(220, 38, 38, 0.48)" : "rgba(185, 28, 28, 0.30)";
	} else if (active) {
		ctx.fillStyle = isHover ? "rgba(16, 185, 129, 0.40)" : "rgba(16, 185, 129, 0.26)";
	} else {
		ctx.fillStyle = isHover ? "rgba(200, 157, 60, 0.32)" : "rgba(15, 28, 56, 0.88)";
	}
	ctx.fill();

	ctx.lineWidth = isHover ? 3.5 : 2;
	ctx.strokeStyle = primary
		? "#FFF6D6"
		: danger
			? "rgba(248, 113, 113, 0.75)"
			: active
				? "#34D399"
				: isHover
					? "#F2D98D"
					: "rgba(200, 157, 60, 0.45)";
	ctx.stroke();

	ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
	ctx.fillStyle = primary ? "#050811" : active ? "#A7F3D0" : "#F8FAFC";
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText(label, x + w * 0.5, y + h * 0.52);
	ctx.textAlign = "left";
	ctx.textBaseline = "alphabetic";

	buttons.push({ id, x, y, w, h });
}

export class SpatialPanelSurface {
	constructor(renderer, pixelW, pixelH, worldW, worldH) {
		this.renderer = renderer;
		this.canvas = document.createElement("canvas");
		this.canvas.width = pixelW;
		this.canvas.height = pixelH;
		this.ctx = this.canvas.getContext("2d");
		this.worldW = worldW;
		this.worldH = worldH;
		this.halfW = worldW * 0.5;
		this.halfH = worldH * 0.5;
		this.buttons = [];
		this.hoveredBtnId = null;
		this.hoverCursorUV = null;
		this.modelMatrix = new Float32Array(16);
		this.texture = renderer.createCanvasTexture(this.canvas);
		this.dirty = true;
	}

	hitTestUV(u, v) {
		const px = u * this.canvas.width;
		const py = v * this.canvas.height;
		for (let i = this.buttons.length - 1; i >= 0; i--) {
			const b = this.buttons[i];
			if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
				return b.id;
			}
		}
		return null;
	}

	drawCursorReticle() {
		if (!this.hoverCursorUV) return;
		const ctx = this.ctx;
		const cx = this.hoverCursorUV[0] * this.canvas.width;
		const cy = this.hoverCursorUV[1] * this.canvas.height;
		ctx.save();
		ctx.beginPath();
		ctx.arc(cx, cy, 14, 0, Math.PI * 2);
		ctx.fillStyle = "rgba(52, 211, 153, 0.35)";
		ctx.fill();
		ctx.lineWidth = 3;
		ctx.strokeStyle = "#F2D98D";
		ctx.stroke();
		ctx.beginPath();
		ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
		ctx.fillStyle = "#FFFFFF";
		ctx.fill();
		ctx.restore();
	}

	flushTexture() {
		if (!this.dirty) return;
		this.renderer.updateCanvasTexture(this.texture, this.canvas);
		this.dirty = false;
	}
}

/**
 * PANEL 1 (ARCO SUPERIOR CENTRAL): Reloj Astronómico 6 de Abril + Controles Maestros Rayos-X y Día D
 */
export function renderTopHorologyPanel(panel, state) {
	const { ctx, canvas } = panel;
	const w = canvas.width, h = canvas.height;
	const S = getStrings(state.lang);
	panel.buttons = [];

	drawGlassShell(ctx, w, h, state.dDaySimulated ? "#10B981" : "#F2D98D");

	// Cabecera oficial ECI(2026)000012 + Botones Idioma y Salir AR
	ctx.font = '700 21px "JetBrains Mono", monospace';
	ctx.fillStyle = "#F2D98D";
	ctx.fillText(S.arch_kicker, 44, 58);

	drawInteractiveBtn(ctx, panel.buttons, {
		id: "cycle_lang",
		x: w - 355, y: 26, w: 145, h: 48,
		label: `🌐 ${state.lang.toUpperCase()}`,
		hoveredId: panel.hoveredBtnId,
		fontSize: 21
	});

	if (state.inXR) {
		drawInteractiveBtn(ctx, panel.buttons, {
			id: "exit_ar",
			x: w - 196, y: 26, w: 154, h: 48,
			label: S.btn_exit_ar,
			danger: true,
			hoveredId: panel.hoveredBtnId,
			fontSize: 20
		});
	}

	// Título principal
	ctx.font = '700 36px "Cinzel", Georgia, serif';
	ctx.fillStyle = state.dDaySimulated ? "#34D399" : "#FFFFFF";
	ctx.fillText(state.dDaySimulated ? S.arch_unlocked : S.arch_title, 44, 112);

	// 4 Celdas de Cuenta Atrás al 6 de Abril de 2027 (09:00 CEST = 07:00 UTC)
	const targetMs = Date.parse("2027-04-06T07:00:00Z");
	const diff = state.dDaySimulated ? 0 : Math.max(0, targetMs - Date.now());
	const d = Math.floor(diff / 86400000);
	const hr = Math.floor((diff % 86400000) / 3600000);
	const mn = Math.floor((diff % 3600000) / 60000);
	const sc = Math.floor((diff % 60000) / 1000);

	const cells = [
		{ val: String(d).padStart(3, "0"), unit: S.days },
		{ val: String(hr).padStart(2, "0"), unit: S.hours },
		{ val: String(mn).padStart(2, "0"), unit: S.mins },
		{ val: String(sc).padStart(2, "0"), unit: S.secs }
	];

	const cellW = 296, cellH = 152, gap = 24, startX = 44, startY = 136;
	cells.forEach((c, idx) => {
		const cx = startX + idx * (cellW + gap);
		roundRect(ctx, cx, startY, cellW, cellH, 18);
		ctx.fillStyle = state.dDaySimulated ? "rgba(6, 78, 59, 0.55)" : "rgba(12, 22, 46, 0.92)";
		ctx.fill();
		ctx.lineWidth = 2.5;
		ctx.strokeStyle = state.dDaySimulated ? "#34D399" : "rgba(242, 217, 141, 0.48)";
		ctx.stroke();

		ctx.font = '800 66px "JetBrains Mono", monospace';
		ctx.fillStyle = state.dDaySimulated ? "#6EE7B7" : "#F2D98D";
		ctx.textAlign = "center";
		ctx.fillText(c.val, cx + cellW * 0.5, startY + 92);

		ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
		ctx.fillStyle = "#CBD5E1";
		ctx.fillText(c.unit, cx + cellW * 0.5, startY + 132);
		ctx.textAlign = "left";
	});

	// Fila de Controles Táctiles de Rayos-X (Despiece de los 30 engranajes) + Día D + Audio + Anclaje
	const rowY = 314;
	drawInteractiveBtn(ctx, panel.buttons, {
		id: "xray_0",
		x: 44, y: rowY, w: 235, h: 64,
		label: S.btn_xray_0,
		active: state.targetXray < 0.2,
		hoveredId: panel.hoveredBtnId
	});
	drawInteractiveBtn(ctx, panel.buttons, {
		id: "xray_55",
		x: 293, y: rowY, w: 250, h: 64,
		label: S.btn_xray_50,
		active: state.targetXray >= 0.2 && state.targetXray < 0.85,
		hoveredId: panel.hoveredBtnId
	});
	drawInteractiveBtn(ctx, panel.buttons, {
		id: "xray_100",
		x: 557, y: rowY, w: 265, h: 64,
		label: S.btn_xray_100,
		active: state.targetXray >= 0.85,
		hoveredId: panel.hoveredBtnId
	});
	drawInteractiveBtn(ctx, panel.buttons, {
		id: "toggle_dday",
		x: 838, y: rowY, w: 462, h: 64,
		label: state.dDaySimulated ? S.btn_dday_on : S.btn_dday_off,
		primary: !state.dDaySimulated,
		active: state.dDaySimulated,
		hoveredId: panel.hoveredBtnId
	});

	// Barra inferior: Audio 3D + Anclar en Mesa + Guía de Manos
	const botY = 398;
	drawInteractiveBtn(ctx, panel.buttons, {
		id: "toggle_sound",
		x: 44, y: botY, w: 250, h: 54,
		label: state.soundEnabled ? S.btn_sound_on : S.btn_sound_off,
		active: state.soundEnabled,
		hoveredId: panel.hoveredBtnId,
		fontSize: 20
	});
	if (state.inXR) {
		drawInteractiveBtn(ctx, panel.buttons, {
			id: "recenter_table",
			x: 308, y: botY, w: 245, h: 54,
			label: S.btn_anchor,
			hoveredId: panel.hoveredBtnId,
			fontSize: 20
		});
	}

	ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
	ctx.fillStyle = "#94A3B8";
	ctx.fillText(S.hint_hands, state.inXR ? 574 : 316, botY + 34);

	panel.drawCursorReticle();
	panel.dirty = true;
}

/**
 * PANEL 2 (ALA IZQUIERDA): Las 7 Naciones + Cascada Viral + Comparador Geopolítico .ai vs .IA
 */
export function renderLeftGeopoliticsPanel(panel, state) {
	const { ctx, canvas } = panel;
	const w = canvas.width, h = canvas.height;
	const S = getStrings(state.lang);
	panel.buttons = [];

	drawGlassShell(ctx, w, h, "#003399");

	ctx.font = '700 20px "JetBrains Mono", monospace';
	ctx.fillStyle = "#34D399";
	ctx.fillText(S.left_kicker, 42, 56);

	ctx.font = '700 34px "Cinzel", Georgia, serif';
	ctx.fillStyle = "#FFFFFF";
	ctx.fillText(S.left_title, 42, 104);

	// Grid de las 7 Naciones promotoras
	const tileW = 162, tileH = 108, gap = 12, startX = 42, startY = 128;
	SEVEN_NATIONS.forEach((nat, idx) => {
		const tx = startX + idx * (tileW + gap);
		const isSel = state.selectedNation === idx;
		const id = `nation_${idx}`;
		const isHover = panel.hoveredBtnId === id;

		roundRect(ctx, tx, startY, tileW, tileH, 14);
		ctx.fillStyle = isSel
			? "rgba(200, 157, 60, 0.28)"
			: isHover
				? "rgba(30, 58, 138, 0.65)"
				: "rgba(12, 22, 46, 0.88)";
		ctx.fill();
		ctx.lineWidth = isSel ? 3 : 1.8;
		ctx.strokeStyle = isSel ? "#F2D98D" : "rgba(200, 157, 60, 0.38)";
		ctx.stroke();

		ctx.textAlign = "center";
		ctx.font = '800 22px "JetBrains Mono", monospace';
		ctx.fillStyle = isSel ? "#F2D98D" : "#93C5FD";
		ctx.fillText(nat.code, tx + tileW * 0.5, startY + 34);

		ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
		ctx.fillStyle = "#FFFFFF";
		ctx.fillText(nat.threshold, tx + tileW * 0.5, startY + 70);

		ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
		ctx.fillStyle = "#94A3B8";
		ctx.fillText(S.threshold, tx + tileW * 0.5, startY + 94);
		ctx.textAlign = "left";

		panel.buttons.push({ id, x: tx, y: startY, w: tileW, h: tileH });
	});

	// Calculadora de Cascada Viral 3D (1 + n + n^2 + n^3)
	const casY = 258;
	roundRect(ctx, 42, casY, w - 84, 108, 16);
	ctx.fillStyle = "rgba(8, 18, 38, 0.92)";
	ctx.fill();
	ctx.lineWidth = 2;
	ctx.strokeStyle = "rgba(16, 185, 129, 0.42)";
	ctx.stroke();

	const n = state.cascadeGuests;
	const totalFirms = 1 + n + n * n + n * n * n;

	ctx.font = '700 20px "JetBrains Mono", monospace';
	ctx.fillStyle = "#F2D98D";
	ctx.fillText(S.cascade_label, 66, casY + 40);

	ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
	ctx.fillStyle = "#E2E8F0";
	ctx.fillText(`n = ${n} ${S.cascade_unit}`, 66, casY + 82);

	ctx.font = '800 34px "JetBrains Mono", monospace';
	ctx.fillStyle = "#34D399";
	ctx.fillText(`${totalFirms.toLocaleString("es-ES")} ${S.cascade_firms}`, 415, casY + 84);

	drawInteractiveBtn(ctx, panel.buttons, {
		id: "cascade_dec",
		x: w - 280, y: casY + 22, w: 98, h: 64,
		label: "−",
		hoveredId: panel.hoveredBtnId,
		fontSize: 34
	});
	drawInteractiveBtn(ctx, panel.buttons, {
		id: "cascade_inc",
		x: w - 166, y: casY + 22, w: 98, h: 64,
		label: "+",
		primary: true,
		hoveredId: panel.hoveredBtnId,
		fontSize: 34
	});

	// Comparador interactivo .ai (Anguila) vs .IA (Distrito Europeo)
	const cmpY = 390;
	drawInteractiveBtn(ctx, panel.buttons, {
		id: "cmp_mode_ai",
		x: 42, y: cmpY, w: 575, h: 62,
		label: S.cmp_ai_btn,
		danger: state.compareMode === "ai",
		hoveredId: panel.hoveredBtnId,
		fontSize: 21
	});
	drawInteractiveBtn(ctx, panel.buttons, {
		id: "cmp_mode_ia",
		x: 635, y: cmpY, w: 603, h: 62,
		label: S.cmp_ia_btn,
		active: state.compareMode === "ia",
		hoveredId: panel.hoveredBtnId,
		fontSize: 21
	});

	const boxY = 468;
	roundRect(ctx, 42, boxY, w - 84, 240, 16);
	ctx.fillStyle = state.compareMode === "ia" ? "rgba(6, 52, 42, 0.52)" : "rgba(68, 16, 22, 0.52)";
	ctx.fill();
	ctx.lineWidth = 2.5;
	ctx.strokeStyle = state.compareMode === "ia" ? "#34D399" : "#F87171";
	ctx.stroke();

	const lines = state.compareMode === "ia" ? S.cmp_ia_lines : S.cmp_ai_lines;
	ctx.font = '600 23px "Plus Jakarta Sans", sans-serif';
	ctx.fillStyle = "#F8FAFC";
	let ty = boxY + 48;
	lines.forEach((ln) => {
		ty = wrapText(ctx, ln, 68, ty, w - 136, 34, 2) + 8;
	});

	panel.drawCursorReticle();
	panel.dirty = true;
}

/**
 * PANEL 3 (ALA DERECHA): Oráculo Prometeo v3.1 con Voz en Quest + Tarjeta QR Escaneable de Pioneros
 */
export function renderRightOraclePanel(panel, oracle, state) {
	const { ctx, canvas } = panel;
	const w = canvas.width, h = canvas.height;
	const S = getStrings(state.lang);
	panel.buttons = [];

	drawGlassShell(ctx, w, h, "#10B981");

	ctx.font = '700 20px "JetBrains Mono", monospace';
	ctx.fillStyle = "#34D399";
	ctx.fillText(S.right_kicker, 42, 56);

	ctx.font = '700 34px "Cinzel", Georgia, serif';
	ctx.fillStyle = "#FFFFFF";
	ctx.fillText(S.right_title, 42, 104);

	// Controles superiores de Voz Quest (ACTIVA por defecto), Micrófono y QR Pioneros
	const ctrlY = 126;
	drawInteractiveBtn(ctx, panel.buttons, {
		id: "oracle_tts",
		x: 42, y: ctrlY, w: 360, h: 60,
		label: oracle.ttsEnabled ? S.tts_on : S.tts_off,
		active: oracle.ttsEnabled,
		hoveredId: panel.hoveredBtnId,
		fontSize: 21
	});
	drawInteractiveBtn(ctx, panel.buttons, {
		id: "oracle_mic",
		x: 418, y: ctrlY, w: 320, h: 60,
		label: oracle.isListening ? S.mic_listen : S.mic_idle,
		primary: !oracle.isListening,
		danger: oracle.isListening,
		hoveredId: panel.hoveredBtnId,
		fontSize: 22
	});
	drawInteractiveBtn(ctx, panel.buttons, {
		id: "oracle_qr_toggle",
		x: 754, y: ctrlY, w: 484, h: 60,
		label: oracle.showQR ? S.qr_toggle_off : S.qr_toggle_on,
		active: oracle.showQR,
		hoveredId: panel.hoveredBtnId,
		fontSize: 21
	});

	if (oracle.showQR) {
		// Vista de Código QR ISO-18004 real de alto contraste para escanear con el móvil
		const qrBoxY = 208;
		roundRect(ctx, 42, qrBoxY, w - 84, 500, 18);
		ctx.fillStyle = "rgba(8, 16, 34, 0.95)";
		ctx.fill();
		ctx.lineWidth = 2.5;
		ctx.strokeStyle = "#F2D98D";
		ctx.stroke();

		// Dibujar QR 29x29 con zona tranquila blanca (imprescindible para lectura instantánea de cámara)
		const quiet = 4;
		const modules = QR_MATRIX_PIONEERS.length + quiet * 2;
		const cellPx = 11;
		const qrSize = modules * cellPx;
		const qx = 76;
		const qy = qrBoxY + Math.floor((500 - qrSize) * 0.5);

		roundRect(ctx, qx, qy, qrSize, qrSize, 12);
		ctx.fillStyle = "#FFFFFF";
		ctx.fill();

		ctx.fillStyle = "#04070F";
		for (let r = 0; r < QR_MATRIX_PIONEERS.length; r++) {
			for (let c = 0; c < QR_MATRIX_PIONEERS.length; c++) {
				if (QR_MATRIX_PIONEERS[r][c]) {
					ctx.fillRect(
						qx + (c + quiet) * cellPx,
						qy + (r + quiet) * cellPx,
						cellPx,
						cellPx
					);
				}
			}
		}

		const infoX = qx + qrSize + 44;
		ctx.font = '700 28px "Cinzel", Georgia, serif';
		ctx.fillStyle = "#F2D98D";
		ctx.fillText(S.qr_title, infoX, qrBoxY + 86);

		ctx.font = '600 23px "Plus Jakarta Sans", sans-serif';
		ctx.fillStyle = "#E2E8F0";
		wrapText(ctx, S.qr_sub, infoX, qrBoxY + 138, w - infoX - 68, 35, 4);

		ctx.font = '700 24px "JetBrains Mono", monospace';
		ctx.fillStyle = "#34D399";
		ctx.fillText("anticitera.deft.work/6abril/", infoX, qrBoxY + 320);

		drawInteractiveBtn(ctx, panel.buttons, {
			id: "open_pioneers_tab",
			x: infoX, y: qrBoxY + 365, w: w - infoX - 72, h: 72,
			label: S.qr_open_2d,
			primary: true,
			hoveredId: panel.hoveredBtnId,
			fontSize: 22
		});
	} else {
		// 4 Chips Táctiles de Consulta Rápida a Prometeo
		const chips = [
			{ id: "ask_q1", label: S.q1_chip },
			{ id: "ask_q2", label: S.q2_chip },
			{ id: "ask_q3", label: S.q3_chip },
			{ id: "ask_q4", label: S.q4_chip }
		];
		const cw = 590, ch = 58;
		chips.forEach((cp, idx) => {
			const col = idx % 2;
			const row = Math.floor(idx / 2);
			drawInteractiveBtn(ctx, panel.buttons, {
				id: cp.id,
				x: 42 + col * (cw + 16),
				y: 204 + row * (ch + 12),
				w: cw,
				h: ch,
				label: cp.label,
				hoveredId: panel.hoveredBtnId,
				fontSize: 21
			});
		});

		// Ventana Holográfica de Respuesta de Prometeo
		const chatY = 348;
		roundRect(ctx, 42, chatY, w - 84, 360, 18);
		ctx.fillStyle = "rgba(4, 9, 20, 0.94)";
		ctx.fill();
		ctx.lineWidth = 2.5;
		ctx.strokeStyle = oracle.isSpeaking ? "#34D399" : "rgba(242, 217, 141, 0.45)";
		ctx.stroke();

		let textY = chatY + 46;
		if (oracle.lastQuestion) {
			ctx.font = '700 21px "JetBrains Mono", monospace';
			ctx.fillStyle = "#F2D98D";
			textY = wrapText(ctx, `▸ ${oracle.lastQuestion}`, 68, textY, w - 136, 30, 2) + 12;
		}

		ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
		ctx.fillStyle = oracle.isLoading ? "#93C5FD" : "#F8FAFC";
		wrapText(ctx, oracle.lastAnswer, 68, textY, w - 136, 36, oracle.lastQuestion ? 6 : 8);
	}

	panel.drawCursorReticle();
	panel.dirty = true;
}

/**
 * Genera las 7 etiquetas flotantes de despiece (Callout Badges) para los estratos del Mecanismo en Rayos-X
 */
export function buildStrataCalloutSurfaces(renderer, lang = "es") {
	const S = getStrings(lang);
	return S.strata.map((st) => {
		const surf = new SpatialPanelSurface(renderer, 640, 132, 0.28, 0.058);
		renderStratumBadge(surf, st);
		surf.stratumZ = st.z;
		return surf;
	});
}

export function renderStratumBadge(surf, st) {
	const { ctx, canvas } = surf;
	const w = canvas.width, h = canvas.height;
	ctx.clearRect(0, 0, w, h);

	roundRect(ctx, 4, 4, w - 8, h - 8, 18);
	ctx.fillStyle = st.z === 0 ? "rgba(6, 62, 48, 0.92)" : "rgba(7, 14, 30, 0.90)";
	ctx.fill();
	ctx.lineWidth = 3;
	ctx.strokeStyle = st.z === 0 ? "#34D399" : "#F2D98D";
	ctx.stroke();

	ctx.font = '800 22px "JetBrains Mono", monospace';
	ctx.fillStyle = st.z === 0 ? "#6EE7B7" : "#F2D98D";
	ctx.fillText(st.title, 24, 50);

	ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
	ctx.fillStyle = "#E2E8F0";
	ctx.fillText(st.sub, 24, 92);

	surf.dirty = true;
	surf.flushTexture();
}
