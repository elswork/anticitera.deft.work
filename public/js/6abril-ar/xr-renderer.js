/**
 * xr-renderer.js — Motor WebGL2 PBR + Holografía Espacial para Meta Quest 3 / 3S y Estudio 3D
 * Shaders GLSL ES 3.00 con pátina de bronce del Egeo (150 a.C.), transición cuántica .IA (2027)
 * y paneles espaciales con mipmapping anisotrópico para lentes Pancake.
 */

const COMMON_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;

uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec2 vUv;
out vec3 vLocalPos;

void main() {
	vec4 wp = uModel * vec4(aPosition, 1.0);
	vWorldPos = wp.xyz;
	vLocalPos = aPosition;
	vec3 wn = mat3(uModel) * aNormal;
	float nLen = length(wn);
	vWorldNormal = nLen > 1e-5 ? (wn / nLen) : vec3(0.0, 1.0, 0.0);
	vUv = aUv;
	gl_Position = uProj * uView * wp;
}
`;

const PBR_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec2 vUv;
in vec3 vLocalPos;

uniform vec3 uCameraPos;
uniform vec3 uBaseColor;
uniform vec3 uEmissive;
uniform float uMetallic;
uniform float uRoughness;
uniform float uXray;
uniform float uAlpha;
uniform float uPatina;
uniform float uTime;

out vec4 fragColor;

float hash21(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

void main() {
	vec3 N = normalize(vWorldNormal);
	vec3 V = normalize(uCameraPos - vWorldPos);
	float NdotV = max(dot(N, V), 0.001);

	// Micro-grabado concéntrico de torno helénico + pátina marina de Anticitera (cardenillo)
	float radial = length(vLocalPos.xy) * 140.0;
	float brush = sin(radial) * 0.5 + 0.5;
	float grain = hash21(floor(vLocalPos.xy * 420.0 + vLocalPos.z * 190.0));

	vec3 ancientBronze = uBaseColor * (0.86 + 0.22 * brush);
	vec3 verdigris = vec3(0.07, 0.58, 0.44);
	float patinaMask = uPatina * (1.0 - uXray * 0.85) * smoothstep(0.42, 0.88, grain * 0.72 + (1.0 - abs(N.z)) * 0.42);
	vec3 antiqueAlbedo = mix(ancientBronze, verdigris, patinaMask * 0.58);

	// Estado 2027 (.IA): Oro helénico pulido + destello cian/esmeralda soberano
	vec3 sovereignGold = mix(vec3(0.95, 0.82, 0.46), vec3(0.10, 0.82, 0.62), clamp(uPatina * 0.28, 0.0, 1.0));
	vec3 albedo = mix(antiqueAlbedo, sovereignGold, uXray * 0.78);

	float rough = clamp(mix(uRoughness + patinaMask * 0.28, 0.20, uXray * 0.75), 0.08, 0.95);
	float metal = clamp(mix(uMetallic * (1.0 - patinaMask * 0.45), 0.94, uXray * 0.8), 0.0, 1.0);

	// Tres luces direccionales/hemisféricas calibradas para integrarse con luz de salón en Passthrough
	vec3 L1 = normalize(vec3(0.45, 0.82, 0.52));
	vec3 L2 = normalize(vec3(-0.65, 0.35, 0.45));
	vec3 L3 = normalize(vec3(0.0, -0.85, 0.25));

	vec3 H1 = normalize(L1 + V);
	vec3 H2 = normalize(L2 + V);

	float diff1 = max(dot(N, L1), 0.0);
	float diff2 = max(dot(N, L2), 0.0);
	float diff3 = max(dot(N, L3), 0.0);

	float shininess = mix(140.0, 12.0, rough * rough);
	float spec1 = pow(max(dot(N, H1), 0.0), shininess) * (1.4 - rough);
	float spec2 = pow(max(dot(N, H2), 0.0), shininess * 0.6) * 0.55;

	vec3 F0 = mix(vec3(0.04), albedo, metal);
	vec3 fresnel = F0 + (1.0 - F0) * pow(1.0 - NdotV, 4.0);

	vec3 kD = (1.0 - metal) * albedo;
	vec3 lightCol1 = vec3(1.05, 0.98, 0.88);
	vec3 lightCol2 = vec3(0.42, 0.66, 1.0);
	vec3 ambient = mix(vec3(0.14, 0.17, 0.24), vec3(0.32, 0.28, 0.20), N.y * 0.5 + 0.5) * albedo;

	vec3 color = ambient
		+ (kD * diff1 + fresnel * spec1) * lightCol1
		+ (kD * diff2 + fresnel * spec2) * lightCol2 * 0.55
		+ albedo * diff3 * vec3(0.24, 0.20, 0.14);

	// Pulso cuántico de Rayos-X (.IA) por los dientes y cantos del mecanismo
	if (uXray > 0.01) {
		float wave = sin(radial * 0.35 - uTime * 3.2) * 0.5 + 0.5;
		float rim = pow(1.0 - NdotV, 2.6);
		vec3 xrayGlow = mix(vec3(0.06, 0.76, 0.54), vec3(0.96, 0.84, 0.45), wave);
		color += xrayGlow * (rim * 0.85 + wave * 0.16) * uXray;
	}

	color += uEmissive;

	// Tonemapping suave ACES-aprox para evitar quemados sobre el vídeo real de las Quest 3
	color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14);
	color = clamp(color, 0.0, 1.0);

	fragColor = vec4(color * uAlpha, uAlpha);
}
`;

const PANEL_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vWorldPos;
in vec3 vWorldNormal;

uniform sampler2D uTex;
uniform float uOpacity;
uniform float uHover;

out vec4 fragColor;

void main() {
	vec4 tex = texture(uTex, vUv);
	float alpha = clamp(tex.a * uOpacity, 0.0, 1.0);
	if (alpha < 0.008) discard;

	vec3 rgb = tex.rgb;
	if (uHover > 0.01) {
		float borderX = min(vUv.x, 1.0 - vUv.x);
		float borderY = min(vUv.y, 1.0 - vUv.y);
		float edge = 1.0 - smoothstep(0.0, 0.022, min(borderX, borderY));
		rgb += vec3(0.95, 0.84, 0.52) * edge * uHover * 0.55;
	}

	fragColor = vec4(rgb * alpha, alpha);
}
`;

function compileShader(gl, type, src) {
	const sh = gl.createShader(type);
	gl.shaderSource(sh, src);
	gl.compileShader(sh);
	if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
		const info = gl.getShaderInfoLog(sh) || "Shader compile error";
		gl.deleteShader(sh);
		throw new Error(info);
	}
	return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
	const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
	const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
	const prog = gl.createProgram();
	gl.attachShader(prog, vs);
	gl.attachShader(prog, fs);
	gl.linkProgram(prog);
	gl.deleteShader(vs);
	gl.deleteShader(fs);
	if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
		const info = gl.getProgramInfoLog(prog) || "Program link error";
		gl.deleteProgram(prog);
		throw new Error(info);
	}
	return prog;
}

export class XRSceneRenderer {
	constructor(gl) {
		this.gl = gl;
		this.anisoExt =
			gl.getExtension("EXT_texture_filter_anisotropic") ||
			gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
		this.maxAniso = this.anisoExt
			? Math.min(8, gl.getParameter(this.anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT))
			: 1;

		this.pbrProg = createProgram(gl, COMMON_VS, PBR_FS);
		this.pbrLocs = {
			uProj: gl.getUniformLocation(this.pbrProg, "uProj"),
			uView: gl.getUniformLocation(this.pbrProg, "uView"),
			uModel: gl.getUniformLocation(this.pbrProg, "uModel"),
			uCameraPos: gl.getUniformLocation(this.pbrProg, "uCameraPos"),
			uBaseColor: gl.getUniformLocation(this.pbrProg, "uBaseColor"),
			uEmissive: gl.getUniformLocation(this.pbrProg, "uEmissive"),
			uMetallic: gl.getUniformLocation(this.pbrProg, "uMetallic"),
			uRoughness: gl.getUniformLocation(this.pbrProg, "uRoughness"),
			uXray: gl.getUniformLocation(this.pbrProg, "uXray"),
			uAlpha: gl.getUniformLocation(this.pbrProg, "uAlpha"),
			uPatina: gl.getUniformLocation(this.pbrProg, "uPatina"),
			uTime: gl.getUniformLocation(this.pbrProg, "uTime")
		};

		this.panelProg = createProgram(gl, COMMON_VS, PANEL_FS);
		this.panelLocs = {
			uProj: gl.getUniformLocation(this.panelProg, "uProj"),
			uView: gl.getUniformLocation(this.panelProg, "uView"),
			uModel: gl.getUniformLocation(this.panelProg, "uModel"),
			uTex: gl.getUniformLocation(this.panelProg, "uTex"),
			uOpacity: gl.getUniformLocation(this.panelProg, "uOpacity"),
			uHover: gl.getUniformLocation(this.panelProg, "uHover")
		};
	}

	uploadGeometry(geom) {
		const gl = this.gl;
		const vao = gl.createVertexArray();
		gl.bindVertexArray(vao);

		const makeBuf = (loc, data, comps) => {
			const b = gl.createBuffer();
			gl.bindBuffer(gl.ARRAY_BUFFER, b);
			gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
			gl.enableVertexAttribArray(loc);
			gl.vertexAttribPointer(loc, comps, gl.FLOAT, false, 0, 0);
			return b;
		};

		makeBuf(0, geom.positions, 3);
		makeBuf(1, geom.normals, 3);
		makeBuf(2, geom.uvs, 2);

		const ibo = gl.createBuffer();
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.STATIC_DRAW);

		gl.bindVertexArray(null);

		return {
			vao,
			count: geom.indices.length,
			indexType: geom.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT
		};
	}

	createCanvasTexture(canvas) {
		const gl = this.gl;
		const tex = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, tex);
		gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		if (this.anisoExt && this.maxAniso > 1) {
			gl.texParameterf(gl.TEXTURE_2D, this.anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, this.maxAniso);
		}
		gl.generateMipmap(gl.TEXTURE_2D);
		gl.bindTexture(gl.TEXTURE_2D, null);
		return tex;
	}

	updateCanvasTexture(tex, canvas) {
		const gl = this.gl;
		gl.bindTexture(gl.TEXTURE_2D, tex);
		gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
		gl.generateMipmap(gl.TEXTURE_2D);
		gl.bindTexture(gl.TEXTURE_2D, null);
	}

	beginSolidPass(projMat, viewMat, camPos, timeSec, xrayFactor) {
		const gl = this.gl;
		gl.useProgram(this.pbrProg);
		gl.enable(gl.DEPTH_TEST);
		gl.depthFunc(gl.LEQUAL);
		gl.depthMask(true);
		gl.disable(gl.BLEND);
		gl.disable(gl.CULL_FACE);

		gl.uniformMatrix4fv(this.pbrLocs.uProj, false, projMat);
		gl.uniformMatrix4fv(this.pbrLocs.uView, false, viewMat);
		gl.uniform3f(this.pbrLocs.uCameraPos, camPos[0], camPos[1], camPos[2]);
		gl.uniform1f(this.pbrLocs.uTime, timeSec);
		gl.uniform1f(this.pbrLocs.uXray, xrayFactor);
	}

	beginTranslucentPBRPass() {
		const gl = this.gl;
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		gl.depthMask(false);
	}

	drawPBRMesh(mesh, modelMat, matProps) {
		const gl = this.gl;
		const L = this.pbrLocs;
		gl.uniformMatrix4fv(L.uModel, false, modelMat);
		const bc = matProps.baseColor || [0.78, 0.61, 0.24];
		const em = matProps.emissive || [0, 0, 0];
		gl.uniform3f(L.uBaseColor, bc[0], bc[1], bc[2]);
		gl.uniform3f(L.uEmissive, em[0], em[1], em[2]);
		gl.uniform1f(L.uMetallic, matProps.metallic ?? 0.85);
		gl.uniform1f(L.uRoughness, matProps.roughness ?? 0.35);
		gl.uniform1f(L.uAlpha, matProps.alpha ?? 1.0);
		gl.uniform1f(L.uPatina, matProps.patina ?? 1.0);
		if (matProps.xrayOverride !== undefined) {
			gl.uniform1f(L.uXray, matProps.xrayOverride);
		}

		gl.bindVertexArray(mesh.vao);
		gl.drawElements(gl.TRIANGLES, mesh.count, mesh.indexType, 0);
	}

	beginPanelPass(projMat, viewMat) {
		const gl = this.gl;
		gl.useProgram(this.panelProg);
		gl.enable(gl.DEPTH_TEST);
		gl.depthMask(false);
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		gl.disable(gl.CULL_FACE);

		gl.uniformMatrix4fv(this.panelLocs.uProj, false, projMat);
		gl.uniformMatrix4fv(this.panelLocs.uView, false, viewMat);
		gl.uniform1i(this.panelLocs.uTex, 0);
	}

	drawPanel(quadMesh, tex, modelMat, opacity = 1.0, hover = 0.0) {
		const gl = this.gl;
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, tex);
		gl.uniformMatrix4fv(this.panelLocs.uModel, false, modelMat);
		gl.uniform1f(this.panelLocs.uOpacity, opacity);
		gl.uniform1f(this.panelLocs.uHover, hover);

		gl.bindVertexArray(quadMesh.vao);
		gl.drawElements(gl.TRIANGLES, quadMesh.count, quadMesh.indexType, 0);
	}
}
