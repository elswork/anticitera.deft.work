/**
 * math3d.js — Núcleo matemático 3D sin dependencias externas + Generador QR ISO/IEC 18004
 * Proyecto Anticitera · Santuario AR ECI(2026)000012 · Meta Quest 3 / 3S
 */

export function mat4Identity(out = new Float32Array(16)) {
	out.fill(0);
	out[0] = 1;
	out[5] = 1;
	out[10] = 1;
	out[15] = 1;
	return out;
}

export function mat4Copy(out, a) {
	out.set(a);
	return out;
}

export function mat4Multiply(out, a, b) {
	const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
	const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
	const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
	const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

	let b0 = b[0], b1 = b[1], b2 = b[2], b3 = b[3];
	out[0] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
	out[1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
	out[2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
	out[3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

	b0 = b[4]; b1 = b[5]; b2 = b[6]; b3 = b[7];
	out[4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
	out[5] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
	out[6] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
	out[7] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

	b0 = b[8]; b1 = b[9]; b2 = b[10]; b3 = b[11];
	out[8] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
	out[9] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
	out[10] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
	out[11] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

	b0 = b[12]; b1 = b[13]; b2 = b[14]; b3 = b[15];
	out[12] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
	out[13] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
	out[14] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
	out[15] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
	return out;
}

export function mat4Perspective(out, fovy, aspect, near, far) {
	const f = 1.0 / Math.tan(fovy * 0.5);
	out.fill(0);
	out[0] = f / aspect;
	out[5] = f;
	out[11] = -1;
	const nf = 1 / (near - far);
	out[10] = (far + near) * nf;
	out[14] = 2 * far * near * nf;
	return out;
}

export function mat4LookAt(out, eye, center, up) {
	let zx = eye[0] - center[0];
	let zy = eye[1] - center[1];
	let zz = eye[2] - center[2];
	let len = Math.hypot(zx, zy, zz);
	if (len < 1e-6) {
		return mat4Identity(out);
	}
	zx /= len; zy /= len; zz /= len;

	let xx = up[1] * zz - up[2] * zy;
	let xy = up[2] * zx - up[0] * zz;
	let xz = up[0] * zy - up[1] * zx;
	len = Math.hypot(xx, xy, xz);
	if (len < 1e-6) {
		xx = 1; xy = 0; xz = 0;
	} else {
		xx /= len; xy /= len; xz /= len;
	}

	const yx = zy * xz - zz * xy;
	const yy = zz * xx - zx * xz;
	const yz = zx * xy - zy * xx;

	out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
	out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
	out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
	out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
	out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
	out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
	out[15] = 1;
	return out;
}

export function mat4FromTRS(out, tx, ty, tz, rx, ry, rz, sx = 1, sy = 1, sz = 1) {
	const cx = Math.cos(rx), sxr = Math.sin(rx);
	const cy = Math.cos(ry), syr = Math.sin(ry);
	const cz = Math.cos(rz), szr = Math.sin(rz);

	// Orden intrínseco Y * X * Z (óptimo para paneles orientados por yaw + pitch)
	const r00 = (cy * cz + syr * sxr * szr) * sx;
	const r01 = (cx * szr) * sx;
	const r02 = (-syr * cz + cy * sxr * szr) * sx;

	const r10 = (-cy * szr + syr * sxr * cz) * sy;
	const r11 = (cx * cz) * sy;
	const r12 = (syr * szr + cy * sxr * cz) * sy;

	const r20 = (syr * cx) * sz;
	const r21 = (-sxr) * sz;
	const r22 = (cy * cx) * sz;

	out[0] = r00; out[1] = r01; out[2] = r02; out[3] = 0;
	out[4] = r10; out[5] = r11; out[6] = r12; out[7] = 0;
	out[8] = r20; out[9] = r21; out[10] = r22; out[11] = 0;
	out[12] = tx; out[13] = ty; out[14] = tz; out[15] = 1;
	return out;
}

export function mat4Invert(out, a) {
	const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
	const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
	const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
	const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

	const b00 = a00 * a11 - a01 * a10;
	const b01 = a00 * a12 - a02 * a10;
	const b02 = a00 * a13 - a03 * a10;
	const b03 = a01 * a12 - a02 * a11;
	const b04 = a01 * a13 - a03 * a11;
	const b05 = a02 * a13 - a03 * a12;
	const b06 = a20 * a31 - a21 * a30;
	const b07 = a20 * a32 - a22 * a30;
	const b08 = a20 * a33 - a23 * a30;
	const b09 = a21 * a32 - a22 * a31;
	const b10 = a21 * a33 - a23 * a31;
	const b11 = a22 * a33 - a23 * a32;

	let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
	if (!det || Math.abs(det) < 1e-10) return null;
	det = 1.0 / det;

	out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
	out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
	out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
	out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
	out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
	out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
	out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
	out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
	out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
	out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
	out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
	out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
	out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
	out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
	out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
	out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
	return out;
}

export function transformPoint(out, m, x, y, z) {
	const w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1.0;
	out[0] = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
	out[1] = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
	out[2] = (m[2] * x + m[6] * y + m[10] * z + m[14]) / w;
	return out;
}

export function transformDir(out, m, x, y, z) {
	const dx = m[0] * x + m[4] * y + m[8] * z;
	const dy = m[1] * x + m[5] * y + m[9] * z;
	const dz = m[2] * x + m[6] * y + m[10] * z;
	const len = Math.hypot(dx, dy, dz) || 1.0;
	out[0] = dx / len;
	out[1] = dy / len;
	out[2] = dz / len;
	return out;
}

/**
 * Intersección analítica de un rayo (en espacio mundo) contra un panel rectangular 3D
 * definido por su matriz de modelo (quad local en [-halfW..halfW] x [-halfH..halfH], Z = 0).
 * Devuelve { t, u, v, worldPoint } donde u, v están en [0..1] (origen arriba-izquierda como Canvas 2D).
 */
const _invMat = new Float32Array(16);
const _locOrig = [0, 0, 0];
const _locEnd = [0, 0, 0];

export function intersectRayQuad(rayOrigin, rayDir, modelMatrix, halfW, halfH) {
	if (!mat4Invert(_invMat, modelMatrix)) return null;
	transformPoint(_locOrig, _invMat, rayOrigin[0], rayOrigin[1], rayOrigin[2]);
	transformPoint(
		_locEnd,
		_invMat,
		rayOrigin[0] + rayDir[0],
		rayOrigin[1] + rayDir[1],
		rayOrigin[2] + rayDir[2]
	);
	const dx = _locEnd[0] - _locOrig[0];
	const dy = _locEnd[1] - _locOrig[1];
	const dz = _locEnd[2] - _locOrig[2];
	if (Math.abs(dz) < 1e-6) return null;

	const s = -_locOrig[2] / dz;
	if (s < 0) return null;

	const lx = _locOrig[0] + dx * s;
	const ly = _locOrig[1] + dy * s;
	if (Math.abs(lx) > halfW || Math.abs(ly) > halfH) return null;

	const wp = [0, 0, 0];
	transformPoint(wp, modelMatrix, lx, ly, 0);
	const dist = Math.hypot(wp[0] - rayOrigin[0], wp[1] - rayOrigin[1], wp[2] - rayOrigin[2]);

	const u = (lx + halfW) / (2 * halfW);
	const v = 1.0 - (ly + halfH) / (2 * halfH);
	return { t: dist, u, v, worldPoint: wp };
}

/**
 * Distancia y coordenadas UV de una yema de dedo (espacio mundo) a un panel 3D para Direct Poke.
 */
export function pokePointQuad(fingerPos, modelMatrix, halfW, halfH) {
	if (!mat4Invert(_invMat, modelMatrix)) return null;
	transformPoint(_locOrig, _invMat, fingerPos[0], fingerPos[1], fingerPos[2]);
	const lx = _locOrig[0];
	const ly = _locOrig[1];
	const lz = _locOrig[2];
	if (Math.abs(lx) > halfW * 1.04 || Math.abs(ly) > halfH * 1.04) return null;
	if (lz < -0.045 || lz > 0.085) return null;

	const u = Math.min(1, Math.max(0, (lx + halfW) / (2 * halfW)));
	const v = Math.min(1, Math.max(0, 1.0 - (ly + halfH) / (2 * halfH)));
	return { depth: lz, u, v };
}

export function intersectRaySphere(rayOrigin, rayDir, center, radius) {
	const ocx = rayOrigin[0] - center[0];
	const ocy = rayOrigin[1] - center[1];
	const ocz = rayOrigin[2] - center[2];
	const b = ocx * rayDir[0] + ocy * rayDir[1] + ocz * rayDir[2];
	const c = ocx * ocx + ocy * ocy + ocz * ocz - radius * radius;
	const disc = b * b - c;
	if (disc < 0) return null;
	const t = -b - Math.sqrt(disc);
	return t >= 0 ? t : null;
}

/**
 * Generador autónomo de matriz QR ISO/IEC 18004 (Versión 3-L, 29x29 módulos, hasta 53 bytes UTF-8)
 * Permite escanear con cualquier móvil real el enlace cívico sin servicios de terceros.
 */
export function encodeQRMatrix(text) {
	const bytes = new TextEncoder().encode(text.slice(0, 52));
	const size = 29; // Versión 3
	const dataCodewords = 55;
	const ecCodewords = 15;

	// 1. Empaquetado de bits (Modo Byte 0100 + longitud 8 bits + payload + terminador)
	const bits = [];
	const pushBits = (val, count) => {
		for (let i = count - 1; i >= 0; i--) bits.push((val >> i) & 1);
	};
	pushBits(0b0100, 4);
	pushBits(bytes.length, 8);
	for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
	pushBits(0, Math.min(4, dataCodewords * 8 - bits.length));
	while (bits.length % 8 !== 0) bits.push(0);

	const data = new Uint8Array(dataCodewords);
	for (let i = 0; i < bits.length / 8; i++) {
		let b = 0;
		for (let bit = 0; bit < 8; bit++) b = (b << 1) | bits[i * 8 + bit];
		data[i] = b;
	}
	const padBytes = [0xec, 0x11];
	for (let i = bits.length / 8, p = 0; i < dataCodewords; i++, p++) {
		data[i] = padBytes[p & 1];
	}

	// 2. Aritmética de Cuerpo de Galois GF(256) (polinomio 0x11D) y Reed-Solomon
	const exp = new Uint8Array(512);
	const log = new Uint8Array(256);
	let x = 1;
	for (let i = 0; i < 255; i++) {
		exp[i] = x;
		log[x] = i;
		x <<= 1;
		if (x & 0x100) x ^= 0x11d;
	}
	for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
	const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : exp[log[a] + log[b]]);

	let gen = [1];
	for (let i = 0; i < ecCodewords; i++) {
		const next = new Array(gen.length + 1).fill(0);
		for (let j = 0; j < gen.length; j++) {
			next[j] ^= gen[j];
			next[j + 1] ^= gfMul(gen[j], exp[i]);
		}
		gen = next;
	}

	const ec = new Uint8Array(ecCodewords);
	for (let i = 0; i < dataCodewords; i++) {
		const factor = data[i] ^ ec[0];
		ec.copyWithin(0, 1);
		ec[ecCodewords - 1] = 0;
		for (let j = 0; j < ecCodewords; j++) {
			ec[j] ^= gfMul(gen[j + 1], factor);
		}
	}

	const allCodewords = new Uint8Array(dataCodewords + ecCodewords);
	allCodewords.set(data, 0);
	allCodewords.set(ec, dataCodewords);

	// 3. Construcción de matriz 29x29 y reserva de patrones funcionales
	const grid = Array.from({ length: size }, () => new Uint8Array(size));
	const reserved = Array.from({ length: size }, () => new Uint8Array(size));

	const placeFinder = (r0, c0) => {
		for (let r = -1; r <= 7; r++) {
			for (let c = -1; c <= 7; c++) {
				const rr = r0 + r, cc = c0 + c;
				if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
				const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
				const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
				const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
				grid[rr][cc] = inOuter && (onBorder || inCenter) ? 1 : 0;
				reserved[rr][cc] = 1;
			}
		}
	};
	placeFinder(0, 0);
	placeFinder(0, size - 7);
	placeFinder(size - 7, 0);

	// Patrón de alineamiento Versión 3 en (22, 22)
	for (let r = -2; r <= 2; r++) {
		for (let c = -2; c <= 2; c++) {
			const rr = 22 + r, cc = 22 + c;
			grid[rr][cc] = (Math.max(Math.abs(r), Math.abs(c)) === 2 || (r === 0 && c === 0)) ? 1 : 0;
			reserved[rr][cc] = 1;
		}
	}

	// Líneas de sincronización (Timing patterns)
	for (let i = 8; i < size - 8; i++) {
		if (!reserved[6][i]) { grid[6][i] = (i % 2 === 0) ? 1 : 0; reserved[6][i] = 1; }
		if (!reserved[i][6]) { grid[i][6] = (i % 2 === 0) ? 1 : 0; reserved[i][6] = 1; }
	}

	// Módulo oscuro fijo y reserva de información de formato
	grid[size - 8][8] = 1;
	reserved[size - 8][8] = 1;
	for (let i = 0; i < 9; i++) {
		if (i !== 6) { reserved[8][i] = 1; reserved[i][8] = 1; }
	}
	for (let i = 0; i < 8; i++) {
		reserved[8][size - 1 - i] = 1;
		reserved[size - 1 - i][8] = 1;
	}

	// 4. Recorrido en zigzag de dos columnas y máscara 0 ((r + c) % 2 === 0)
	let bitIdx = 0;
	const totalBits = allCodewords.length * 8;
	let upward = true;
	for (let col = size - 1; col >= 1; col -= 2) {
		if (col === 6) col = 5;
		for (let step = 0; step < size; step++) {
			const r = upward ? (size - 1 - step) : step;
			for (let dc = 0; dc < 2; dc++) {
				const c = col - dc;
				if (reserved[r][c]) continue;
				let bit = 0;
				if (bitIdx < totalBits) {
					bit = (allCodewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
					bitIdx++;
				}
				if ((r + c) % 2 === 0) bit ^= 1;
				grid[r][c] = bit;
			}
		}
		upward = !upward;
	}

	// 5. Bits de formato BCH(15,5) para Nivel L (01) + Máscara 0 (000) -> 0b01000
	let fmtData = (0b01000) << 10;
	let rem = fmtData;
	for (let i = 14; i >= 10; i--) {
		if ((rem >> i) & 1) rem ^= (0x537 << (i - 10));
	}
	const fmtBits = ((fmtData | rem) ^ 0x5412) & 0x7fff;

	const fmtCoordsA = [
		[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
		[7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
	];
	for (let i = 0; i < 15; i++) {
		const bit = (fmtBits >> i) & 1; // bit 0 es LSB -> va en [0,8] (índice 14 inverso ISO)
		const isoBit = (fmtBits >> (14 - i)) & 1;
		const [r, c] = fmtCoordsA[i];
		grid[r][c] = isoBit;
	}
	for (let i = 0; i < 7; i++) {
		grid[size - 1 - i][8] = (fmtBits >> (14 - i)) & 1;
	}
	for (let i = 7; i < 15; i++) {
		grid[8][size - 15 + i] = (fmtBits >> (14 - i)) & 1;
	}

	return grid;
}
