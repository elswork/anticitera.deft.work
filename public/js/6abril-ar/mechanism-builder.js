/**
 * mechanism-builder.js — Relojería Procedural del Mecanismo de Anticitera (30 Engranajes + Núcleo .IA)
 * Geometría paramétrica exacta inspirada en el Fragmento A (Atenas NAM X.15087) y el Distrito Europeo .IA.
 * Cero dependencias externas, optimizado para 90 FPS en Meta Quest 3 / 3S.
 */

/**
 * Construye buffers indexados { positions, normals, uvs, indices } para una rueda dentada involuta 3D
 * con corona exterior, dientes trapezoidales-involutas, cubo central y radios astronómicos calados.
 */
export function createToothedGearGeometry({
	teeth = 32,
	outerRadius = 0.10,
	rimInnerRadius = 0.072,
	hubRadius = 0.018,
	thickness = 0.006,
	spokes = 4,
	toothDepth = 0.0085
}) {
	const pos = [];
	const norm = [];
	const uv = [];
	const idx = [];

	const addVertex = (px, py, pz, nx, ny, nz, u, v) => {
		const index = pos.length / 3;
		pos.push(px, py, pz);
		norm.push(nx, ny, nz);
		uv.push(u, v);
		return index;
	};

	const addQuad = (p0, p1, p2, p3, nx, ny, nz, u0 = 0, v0 = 0, u1 = 1, v1 = 1) => {
		const i0 = addVertex(p0[0], p0[1], p0[2], nx, ny, nz, u0, v0);
		const i1 = addVertex(p1[0], p1[1], p1[2], nx, ny, nz, u1, v0);
		const i2 = addVertex(p2[0], p2[1], p2[2], nx, ny, nz, u1, v1);
		const i3 = addVertex(p3[0], p3[1], p3[2], nx, ny, nz, u0, v1);
		idx.push(i0, i1, i2, i0, i2, i3);
	};

	const halfT = thickness * 0.5;
	const rootR = Math.max(rimInnerRadius + 0.003, outerRadius - toothDepth);
	const tipR = outerRadius;
	const rIn = Math.min(rimInnerRadius, rootR - 0.004);

	// 1. Corona anular + Dientes involutas (4 sub-segmentos por diente: valle, flanco subida, cresta, flanco bajada)
	const subSteps = 4;
	const totalSteps = teeth * subSteps;
	const profileR = (stepMod, nextAngleFrac) => {
		// 0: valle -> flanco subida, 1: cresta, 2: flanco bajada, 3: valle
		if (stepMod === 0) return [rootR, tipR, 0.0, 0.24];
		if (stepMod === 1) return [tipR, tipR, 0.24, 0.52];
		if (stepMod === 2) return [tipR, rootR, 0.52, 0.76];
		return [rootR, rootR, 0.76, 1.0];
	};

	for (let t = 0; t < teeth; t++) {
		const baseA = (t / teeth) * Math.PI * 2;
		const pitchA = (1 / teeth) * Math.PI * 2;

		for (let s = 0; s < subSteps; s++) {
			const [r0, r1, f0, f1] = profileR(s);
			const a0 = baseA + f0 * pitchA;
			const a1 = baseA + f1 * pitchA;

			const c0 = Math.cos(a0), s0 = Math.sin(a0);
			const c1 = Math.cos(a1), s1 = Math.sin(a1);

			// Cara superior (+Y es el eje axial local para apilar horizontalmente sobre la mesa, o +Z frontal)
			// Usaremos eje Z local como eje de rotación del engranaje (fácil de leer como reloj y apilar en Z/Y)
			const topIn0 = [rIn * c0, rIn * s0, halfT];
			const topOut0 = [r0 * c0, r0 * s0, halfT];
			const topOut1 = [r1 * c1, r1 * s1, halfT];
			const topIn1 = [rIn * c1, rIn * s1, halfT];
			addQuad(topIn0, topOut0, topOut1, topIn1, 0, 0, 1, rIn / tipR, a0, r0 / tipR, a1);

			// Cara inferior (-Z)
			const botIn0 = [rIn * c0, rIn * s0, -halfT];
			const botOut0 = [r0 * c0, r0 * s0, -halfT];
			const botOut1 = [r1 * c1, r1 * s1, -halfT];
			const botIn1 = [rIn * c1, rIn * s1, -halfT];
			addQuad(botIn1, botOut1, botOut0, botIn0, 0, 0, -1, rIn / tipR, a1, r0 / tipR, a0);

			// Canto exterior del diente (con normal perpendicular real al flanco)
			const dx = r1 * c1 - r0 * c0;
			const dy = r1 * s1 - r0 * s0;
			const dl = Math.hypot(dx, dy) || 1;
			const enx = dy / dl;
			const eny = -dx / dl;
			// Asegurar que apunte hacia afuera
			const midC = Math.cos((a0 + a1) * 0.5);
			const midS = Math.sin((a0 + a1) * 0.5);
			const sign = (enx * midC + eny * midS) >= 0 ? 1 : -1;
			addQuad(topOut0, botOut0, botOut1, topOut1, enx * sign, eny * sign, 0, 1.0, 0, 1.0, 1);

			// Canto interior de la llanta (solo 1 vez cada 2 subpasos o continuo)
			addQuad(botIn0, topIn0, topIn1, botIn1, -midC, -midS, 0, 0.3, 0, 0.3, 1);
		}
	}

	// 2. Cubo central (Hub) con taladro para eje cuadrado/cilíndrico helénico
	const hubSegs = 20;
	const boreR = Math.max(0.0035, hubRadius * 0.38);
	const hubHalfT = halfT * 1.35;
	for (let i = 0; i < hubSegs; i++) {
		const a0 = (i / hubSegs) * Math.PI * 2;
		const a1 = ((i + 1) / hubSegs) * Math.PI * 2;
		const c0 = Math.cos(a0), s0 = Math.sin(a0);
		const c1 = Math.cos(a1), s1 = Math.sin(a1);

		addQuad(
			[boreR * c0, boreR * s0, hubHalfT],
			[hubRadius * c0, hubRadius * s0, hubHalfT],
			[hubRadius * c1, hubRadius * s1, hubHalfT],
			[boreR * c1, boreR * s1, hubHalfT],
			0, 0, 1, 0.1, a0, 0.25, a1
		);
		addQuad(
			[boreR * c1, boreR * s1, -hubHalfT],
			[hubRadius * c1, hubRadius * s1, -hubHalfT],
			[hubRadius * c0, hubRadius * s0, -hubHalfT],
			[boreR * c0, boreR * s0, -hubHalfT],
			0, 0, -1, 0.1, a1, 0.25, a0
		);
		addQuad(
			[hubRadius * c0, hubRadius * s0, hubHalfT],
			[hubRadius * c0, hubRadius * s0, -hubHalfT],
			[hubRadius * c1, hubRadius * s1, -hubHalfT],
			[hubRadius * c1, hubRadius * s1, hubHalfT],
			c0, s0, 0, 0.25, 0, 0.25, 1
		);
	}

	// 3. Radios astronómicos que unen el cubo con la corona interior
	if (spokes > 0 && rIn > hubRadius + 0.004) {
		const spokeHalfW = Math.max(0.0028, outerRadius * 0.055);
		const spokeHalfT = halfT * 0.78;
		for (let sp = 0; sp < spokes; sp++) {
			const ang = (sp / spokes) * Math.PI * 2;
			const ca = Math.cos(ang), sa = Math.sin(ang);
			const px = -sa * spokeHalfW, py = ca * spokeHalfW;

			const rStart = hubRadius * 0.92;
			const rEnd = rIn * 1.03;

			const A0 = [rStart * ca - px, rStart * sa - py, spokeHalfT];
			const A1 = [rEnd * ca - px, rEnd * sa - py, spokeHalfT];
			const A2 = [rEnd * ca + px, rEnd * sa + py, spokeHalfT];
			const A3 = [rStart * ca + px, rStart * sa + py, spokeHalfT];

			const B0 = [A0[0], A0[1], -spokeHalfT];
			const B1 = [A1[0], A1[1], -spokeHalfT];
			const B2 = [A2[0], A2[1], -spokeHalfT];
			const B3 = [A3[0], A3[1], -spokeHalfT];

			addQuad(A0, A1, A2, A3, 0, 0, 1, 0.2, 0, 0.7, 1);
			addQuad(B3, B2, B1, B0, 0, 0, -1, 0.2, 0, 0.7, 1);
			addQuad(A1, B1, B0, A0, sa, -ca, 0, 0.4, 0, 0.4, 1);
			addQuad(A3, B3, B2, A2, -sa, ca, 0, 0.4, 0, 0.4, 1);
		}
	}

	return {
		positions: new Float32Array(pos),
		normals: new Float32Array(norm),
		uvs: new Float32Array(uv),
		indices: idx.length > 65535 ? new Uint32Array(idx) : new Uint16Array(idx)
	};
}

/**
 * Construye un cilindro o anillo biselado (para ejes coaxiales, aros graduados y tótems de las 7 naciones).
 */
export function createRingOrCylinderGeometry({
	outerRadius = 0.14,
	innerRadius = 0.125,
	height = 0.008,
	segments = 48
}) {
	const pos = [];
	const norm = [];
	const uv = [];
	const idx = [];

	const addV = (px, py, pz, nx, ny, nz, u, v) => {
		const k = pos.length / 3;
		pos.push(px, py, pz);
		norm.push(nx, ny, nz);
		uv.push(u, v);
		return k;
	};
	const addQ = (p0, p1, p2, p3, nx, ny, nz, u0 = 0, v0 = 0, u1 = 1, v1 = 1) => {
		const i0 = addV(p0[0], p0[1], p0[2], nx, ny, nz, u0, v0);
		const i1 = addV(p1[0], p1[1], p1[2], nx, ny, nz, u1, v0);
		const i2 = addV(p2[0], p2[1], p2[2], nx, ny, nz, u1, v1);
		const i3 = addV(p3[0], p3[1], p3[2], nx, ny, nz, u0, v1);
		idx.push(i0, i1, i2, i0, i2, i3);
	};

	const hz = height * 0.5;
	for (let i = 0; i < segments; i++) {
		const u0 = i / segments;
		const u1 = (i + 1) / segments;
		const a0 = u0 * Math.PI * 2;
		const a1 = u1 * Math.PI * 2;
		const c0 = Math.cos(a0), s0 = Math.sin(a0);
		const c1 = Math.cos(a1), s1 = Math.sin(a1);

		if (innerRadius <= 0.0001) {
			// Cilindro macizo
			const topC = addV(0, 0, hz, 0, 0, 1, 0.5, 0.5);
			const top0 = addV(outerRadius * c0, outerRadius * s0, hz, 0, 0, 1, 0.5 + 0.5 * c0, 0.5 + 0.5 * s0);
			const top1 = addV(outerRadius * c1, outerRadius * s1, hz, 0, 0, 1, 0.5 + 0.5 * c1, 0.5 + 0.5 * s1);
			idx.push(topC, top0, top1);

			const botC = addV(0, 0, -hz, 0, 0, -1, 0.5, 0.5);
			const bot0 = addV(outerRadius * c0, outerRadius * s0, -hz, 0, 0, -1, 0.5 + 0.5 * c0, 0.5 + 0.5 * s0);
			const bot1 = addV(outerRadius * c1, outerRadius * s1, -hz, 0, 0, -1, 0.5 + 0.5 * c1, 0.5 + 0.5 * s1);
			idx.push(botC, bot1, bot0);
		} else {
			addQ(
				[innerRadius * c0, innerRadius * s0, hz],
				[outerRadius * c0, outerRadius * s0, hz],
				[outerRadius * c1, outerRadius * s1, hz],
				[innerRadius * c1, innerRadius * s1, hz],
				0, 0, 1, u0, 0, u1, 1
			);
			addQ(
				[innerRadius * c1, innerRadius * s1, -hz],
				[outerRadius * c1, outerRadius * s1, -hz],
				[outerRadius * c0, outerRadius * s0, -hz],
				[innerRadius * c0, innerRadius * s0, -hz],
				0, 0, -1, u1, 0, u0, 1
			);
			addQ(
				[innerRadius * c0, innerRadius * s0, -hz],
				[innerRadius * c0, innerRadius * s0, hz],
				[innerRadius * c1, innerRadius * s1, hz],
				[innerRadius * c1, innerRadius * s1, -hz],
				-c0, -s0, 0, u0, 0, u1, 1
			);
		}

		addQ(
			[outerRadius * c0, outerRadius * s0, hz],
			[outerRadius * c0, outerRadius * s0, -hz],
			[outerRadius * c1, outerRadius * s1, -hz],
			[outerRadius * c1, outerRadius * s1, hz],
			c0, s0, 0, u0, 0, u1, 1
		);
	}

	return {
		positions: new Float32Array(pos),
		normals: new Float32Array(norm),
		uvs: new Float32Array(uv),
		indices: new Uint16Array(idx)
	};
}

/**
 * Construye un icosaedro facetado cristalino (Núcleo Soberano .IA, Orbe de Prometeo y Nodos de Cascada)
 * y un cubo biselado (comparador .ai Anguila).
 */
export function createIcosahedronGeometry(radius = 0.045, subdivisions = 1) {
	const t = (1 + Math.sqrt(5)) * 0.5;
	const rawVerts = [
		[-1,  t,  0], [ 1,  t,  0], [-1, -t,  0], [ 1, -t,  0],
		[ 0, -1,  t], [ 0,  1,  t], [ 0, -1, -t], [ 0,  1, -t],
		[ t,  0, -1], [ t,  0,  1], [-t,  0, -1], [-t,  0,  1]
	].map((v) => {
		const l = Math.hypot(v[0], v[1], v[2]);
		return [v[0] / l, v[1] / l, v[2] / l];
	});

	let faces = [
		[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
		[1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
		[3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
		[4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
	];

	const normV = (a) => {
		const l = Math.hypot(a[0], a[1], a[2]);
		return [a[0] / l, a[1] / l, a[2] / l];
	};

	let verts = rawVerts;
	for (let sub = 0; sub < subdivisions; sub++) {
		const nextFaces = [];
		const midCache = new Map();
		const getMid = (i1, i2) => {
			const key = i1 < i2 ? `${i1}_${i2}` : `${i2}_${i1}`;
			if (midCache.has(key)) return midCache.get(key);
			const v1 = verts[i1], v2 = verts[i2];
			const m = normV([(v1[0] + v2[0]) * 0.5, (v1[1] + v2[1]) * 0.5, (v1[2] + v2[2]) * 0.5]);
			const idxNew = verts.length;
			verts.push(m);
			midCache.set(key, idxNew);
			return idxNew;
		};
		for (const [a, b, c] of faces) {
			const ab = getMid(a, b);
			const bc = getMid(b, c);
			const ca = getMid(c, a);
			nextFaces.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
		}
		faces = nextFaces;
	}

	// Normales por faceta para brillo joyero helénico
	const pos = [];
	const norm = [];
	const uv = [];
	const idx = [];
	let k = 0;
	for (const [ia, ib, ic] of faces) {
		const A = verts[ia], B = verts[ib], C = verts[ic];
		const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
		const vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
		let nx = uy * vz - uz * vy;
		let ny = uz * vx - ux * vz;
		let nz = ux * vy - uy * vx;
		const nl = Math.hypot(nx, ny, nz) || 1;
		nx /= nl; ny /= nl; nz /= nl;

		pos.push(A[0] * radius, A[1] * radius, A[2] * radius);
		pos.push(B[0] * radius, B[1] * radius, B[2] * radius);
		pos.push(C[0] * radius, C[1] * radius, C[2] * radius);
		norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
		uv.push(0, 0, 1, 0, 0.5, 1);
		idx.push(k, k + 1, k + 2);
		k += 3;
	}

	return {
		positions: new Float32Array(pos),
		normals: new Float32Array(norm),
		uvs: new Float32Array(uv),
		indices: new Uint16Array(idx)
	};
}

export function createBoxGeometry(wx = 0.06, wy = 0.06, wz = 0.06) {
	const hx = wx * 0.5, hy = wy * 0.5, hz = wz * 0.5;
	const faces = [
		{ n: [ 0,  0,  1], v: [[-hx,-hy, hz], [ hx,-hy, hz], [ hx, hy, hz], [-hx, hy, hz]] },
		{ n: [ 0,  0, -1], v: [[ hx,-hy,-hz], [-hx,-hy,-hz], [-hx, hy,-hz], [ hx, hy,-hz]] },
		{ n: [ 0,  1,  0], v: [[-hx, hy, hz], [ hx, hy, hz], [ hx, hy,-hz], [-hx, hy,-hz]] },
		{ n: [ 0, -1,  0], v: [[-hx,-hy,-hz], [ hx,-hy,-hz], [ hx,-hy, hz], [-hx,-hy, hz]] },
		{ n: [ 1,  0,  0], v: [[ hx,-hy, hz], [ hx,-hy,-hz], [ hx, hy,-hz], [ hx, hy, hz]] },
		{ n: [-1,  0,  0], v: [[-hx,-hy,-hz], [-hx,-hy, hz], [-hx, hy, hz], [-hx, hy,-hz]] }
	];
	const pos = [], norm = [], uv = [], idx = [];
	let k = 0;
	for (const f of faces) {
		for (let i = 0; i < 4; i++) {
			pos.push(f.v[i][0], f.v[i][1], f.v[i][2]);
			norm.push(f.n[0], f.n[1], f.n[2]);
		}
		uv.push(0, 1, 1, 1, 1, 0, 0, 0);
		idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
		k += 4;
	}
	return {
		positions: new Float32Array(pos),
		normals: new Float32Array(norm),
		uvs: new Float32Array(uv),
		indices: new Uint16Array(idx)
	};
}

export function createQuadGeometry(width = 0.6, height = 0.4) {
	const hw = width * 0.5, hh = height * 0.5;
	return {
		positions: new Float32Array([
			-hw, -hh, 0,
			 hw, -hh, 0,
			 hw,  hh, 0,
			-hw,  hh, 0
		]),
		normals: new Float32Array([
			0, 0, 1,
			0, 0, 1,
			0, 0, 1,
			0, 0, 1
		]),
		uvs: new Float32Array([
			0, 1,
			1, 1,
			1, 0,
			0, 0
		]),
		indices: new Uint16Array([0, 1, 2, 0, 2, 3])
	};
}

/**
 * Construye una estrella europea de 5 puntas extruida en 3D (para la Corona de 12 Estrellas del Día D).
 */
export function createStar3DGeometry(outerR = 0.018, innerR = 0.0075, depth = 0.005) {
	const pos = [], norm = [], uv = [], idx = [];
	const pts = [];
	for (let i = 0; i < 10; i++) {
		const a = (i / 10) * Math.PI * 2 - Math.PI * 0.5;
		const r = (i % 2 === 0) ? outerR : innerR;
		pts.push([Math.cos(a) * r, -Math.sin(a) * r]);
	}
	// Centros delantero y trasero
	pos.push(0, 0, depth, 0, 0, -depth);
	norm.push(0, 0, 1, 0, 0, -1);
	uv.push(0.5, 0.5, 0.5, 0.5);

	for (let i = 0; i < 10; i++) {
		const p0 = pts[i];
		const p1 = pts[(i + 1) % 10];
		const k = pos.length / 3;
		pos.push(p0[0], p0[1], 0, p1[0], p1[1], 0);
		norm.push(p0[0] / outerR, p0[1] / outerR, 0.65, p1[0] / outerR, p1[1] / outerR, 0.65);
		uv.push(1, 0, 1, 1);
		idx.push(0, k, k + 1);

		const kb = pos.length / 3;
		pos.push(p0[0], p0[1], 0, p1[0], p1[1], 0);
		norm.push(p0[0] / outerR, p0[1] / outerR, -0.65, p1[0] / outerR, p1[1] / outerR, -0.65);
		uv.push(1, 0, 1, 1);
		idx.push(1, kb + 1, kb);
	}

	return {
		positions: new Float32Array(pos),
		normals: new Float32Array(norm),
		uvs: new Float32Array(uv),
		indices: new Uint16Array(idx)
	};
}

/**
 * Catálogo completo de los 30 engranajes astronómicos en 7 estratos axiales (desmontables en Rayos-X).
 * Coordenadas locales relativas al centro del Mecanismo (radio total ~ 0.19 m = 38 cm de diámetro monumental).
 *
 * `stratum`: -3 a +3 -> Al expandir Rayos-X (`explode` 0..1), cada estrato se desplaza `stratum * 0.068 * explode` metros
 * dejando todo el tren suspendido en el aire de la habitación con ejes luminosos.
 */
export const ANTIKYTHERA_30_GEARS = [
	// ESTRATO +3 (Frontal Exterior): Diales de Olimpíadas, Aguja Solar/Lunar y Anillo Zodiacal
	{ id: "dial_zodiac", stratum: 3.0, x: 0.0, y: 0.0, z: 0.044, teeth: 72, r: 0.168, rim: 0.146, hub: 0.020, t: 0.005, spokes: 4, ratio: 0.08, alloy: "gold" },
	{ id: "olympiad_q1", stratum: 3.0, x: 0.056, y: 0.052, z: 0.052, teeth: 24, r: 0.036, rim: 0.026, hub: 0.008, t: 0.004, spokes: 4, ratio: -0.25, alloy: "gold" },
	{ id: "olympiad_q2", stratum: 3.0, x: -0.058, y: 0.052, z: 0.052, teeth: 20, r: 0.031, rim: 0.022, hub: 0.007, t: 0.004, spokes: 3, ratio: 0.30, alloy: "bronze" },
	{ id: "pointer_sun", stratum: 3.2, x: 0.0, y: 0.0, z: 0.058, teeth: 12, r: 0.022, rim: 0.014, hub: 0.007, t: 0.005, spokes: 2, ratio: 1.0, alloy: "emerald" },

	// ESTRATO +2: Gran Rueda Solar b1 (224 dientes reducida a escala visual limpia) + Corona de Entrada a1
	{ id: "b1_solar", stratum: 2.0, x: 0.0, y: 0.0, z: 0.030, teeth: 96, r: 0.152, rim: 0.122, hub: 0.024, t: 0.007, spokes: 4, ratio: 1.0, alloy: "bronze" },
	{ id: "a1_crown", stratum: 2.0, x: 0.132, y: 0.0, z: 0.028, teeth: 28, r: 0.038, rim: 0.026, hub: 0.010, t: 0.007, spokes: 4, ratio: -3.42, alloy: "gold" },
	{ id: "b2_drive", stratum: 1.7, x: 0.0, y: 0.0, z: 0.021, teeth: 48, r: 0.068, rim: 0.048, hub: 0.016, t: 0.006, spokes: 4, ratio: 1.0, alloy: "bronze" },
	{ id: "c1_lunar", stratum: 1.7, x: -0.068, y: 0.045, z: 0.021, teeth: 38, r: 0.046, rim: 0.033, hub: 0.011, t: 0.005, spokes: 4, ratio: -1.68, alloy: "bronze" },

	// ESTRATO +1: Tren de Hiparco (127 dientes — anomalía de órbita elíptica lunar)
	{ id: "c2_lunar", stratum: 1.0, x: -0.068, y: 0.045, z: 0.012, teeth: 48, r: 0.056, rim: 0.040, hub: 0.012, t: 0.005, spokes: 5, ratio: -1.68, alloy: "gold" },
	{ id: "d1_hipp", stratum: 1.0, x: 0.036, y: 0.068, z: 0.012, teeth: 24, r: 0.032, rim: 0.021, hub: 0.009, t: 0.005, spokes: 3, ratio: 3.36, alloy: "bronze" },
	{ id: "d2_127", stratum: 0.85, x: 0.036, y: 0.068, z: 0.005, teeth: 84, r: 0.104, rim: 0.082, hub: 0.018, t: 0.006, spokes: 6, ratio: 0.635, alloy: "bronze" },
	{ id: "e1_pin", stratum: 0.85, x: 0.0, y: -0.058, z: 0.005, teeth: 32, r: 0.042, rim: 0.029, hub: 0.010, t: 0.005, spokes: 4, ratio: -2.52, alloy: "gold" },
	{ id: "e2_slot", stratum: 0.7, x: 0.0, y: -0.058, z: -0.001, teeth: 32, r: 0.044, rim: 0.031, hub: 0.010, t: 0.005, spokes: 4, ratio: -2.48, alloy: "emerald" },

	// ESTRATO 0 (Corazón Axial): Núcleo Soberano .IA + Placa Madre del Mecanismo
	{ id: "core_ring_ia", stratum: 0.0, x: 0.0, y: 0.0, z: 0.0, teeth: 60, r: 0.125, rim: 0.106, hub: 0.032, t: 0.005, spokes: 6, ratio: -0.45, alloy: "emerald" },
	{ id: "k1_epicycle", stratum: 0.0, x: 0.055, y: -0.042, z: 0.0, teeth: 36, r: 0.045, rim: 0.032, hub: 0.010, t: 0.005, spokes: 4, ratio: 1.92, alloy: "gold" },
	{ id: "k2_epicycle", stratum: 0.0, x: -0.055, y: -0.042, z: 0.0, teeth: 36, r: 0.045, rim: 0.032, hub: 0.010, t: 0.005, spokes: 4, ratio: -1.92, alloy: "gold" },

	// ESTRATO -1: Ciclo Metónico (19 años = 235 meses sinódicos) y Calípico (76 años)
	{ id: "l1_meton", stratum: -1.0, x: -0.048, y: 0.056, z: -0.012, teeth: 38, r: 0.048, rim: 0.034, hub: 0.011, t: 0.005, spokes: 4, ratio: 1.58, alloy: "bronze" },
	{ id: "l2_meton53", stratum: -1.0, x: 0.038, y: 0.056, z: -0.012, teeth: 53, r: 0.066, rim: 0.049, hub: 0.013, t: 0.005, spokes: 5, ratio: -1.13, alloy: "gold" },
	{ id: "m1_meton96", stratum: -1.2, x: 0.0, y: 0.072, z: -0.019, teeth: 64, r: 0.086, rim: 0.066, hub: 0.015, t: 0.006, spokes: 5, ratio: 0.526, alloy: "bronze" },
	{ id: "m2_callippic", stratum: -1.2, x: -0.074, y: 0.018, z: -0.019, teeth: 24, r: 0.032, rim: 0.022, hub: 0.009, t: 0.005, spokes: 3, ratio: -2.10, alloy: "bronze" },
	{ id: "n1_meton_dial", stratum: -1.35, x: 0.0, y: 0.072, z: -0.025, teeth: 53, r: 0.072, rim: 0.054, hub: 0.014, t: 0.005, spokes: 5, ratio: 0.526, alloy: "gold" },

	// ESTRATO -2: Gran Tren de Eclipses de Saros (223 meses lunares)
	{ id: "e3_saros223", stratum: -2.0, x: 0.0, y: -0.046, z: -0.034, teeth: 96, r: 0.142, rim: 0.114, hub: 0.022, t: 0.007, spokes: 6, ratio: -0.448, alloy: "bronze" },
	{ id: "e4_saros188", stratum: -2.0, x: 0.072, y: -0.022, z: -0.034, teeth: 60, r: 0.076, rim: 0.058, hub: 0.014, t: 0.006, spokes: 5, ratio: 0.72, alloy: "gold" },
	{ id: "f1_saros53", stratum: -2.2, x: -0.066, y: -0.056, z: -0.041, teeth: 53, r: 0.064, rim: 0.047, hub: 0.012, t: 0.005, spokes: 5, ratio: 0.84, alloy: "bronze" },
	{ id: "f2_saros30", stratum: -2.2, x: -0.066, y: -0.056, z: -0.046, teeth: 30, r: 0.038, rim: 0.026, hub: 0.009, t: 0.005, spokes: 3, ratio: 0.84, alloy: "emerald" },
	{ id: "g1_saros54", stratum: -2.35, x: 0.0, y: -0.068, z: -0.048, teeth: 54, r: 0.069, rim: 0.051, hub: 0.013, t: 0.005, spokes: 4, ratio: -0.46, alloy: "bronze" },

	// ESTRATO -3 (Posterior): Ciclo de Exeligmos (54 años = 3 Saros, corrección de 8 horas)
	{ id: "g2_exelig", stratum: -3.0, x: 0.0, y: -0.068, z: -0.056, teeth: 20, r: 0.028, rim: 0.018, hub: 0.008, t: 0.005, spokes: 3, ratio: -0.46, alloy: "gold" },
	{ id: "h1_exelig60", stratum: -3.0, x: 0.052, y: -0.072, z: -0.056, teeth: 48, r: 0.058, rim: 0.043, hub: 0.012, t: 0.005, spokes: 4, ratio: 0.153, alloy: "bronze" },
	{ id: "h2_exelig15", stratum: -3.1, x: 0.052, y: -0.072, z: -0.062, teeth: 18, r: 0.025, rim: 0.016, hub: 0.007, t: 0.005, spokes: 3, ratio: 0.153, alloy: "gold" },
	{ id: "i1_exelig_dial", stratum: -3.2, x: 0.086, y: -0.062, z: -0.064, teeth: 44, r: 0.052, rim: 0.038, hub: 0.011, t: 0.005, spokes: 4, ratio: -0.051, alloy: "emerald" }
];
