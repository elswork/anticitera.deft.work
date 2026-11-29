/**
 * quest-detector.js — Autodetección ligera de Meta Quest / WebXR immersive-ar en /6abril/
 * Sincroniza el idioma activo en los enlaces a /6abril/ar/ e ilumina el banner de Passthrough en Quest.
 */

const ALLOWED_LANGS = new Set([
	"es", "bg", "cs", "da", "de", "el", "en", "et", "fi", "fr", "ga", "hr",
	"hu", "it", "lt", "lv", "mt", "nl", "pl", "pt", "ro", "sk", "sl", "sv"
]);

const DETECTOR_LABELS = {
	es: {
		top_default: "🥽 Santuario 3D / AR",
		top_quest: "🥽 Entrar en Quest AR",
		btn_artifact: "🥽 Explorar en 3D / Meta Quest AR",
		banner_badge: "✅ META QUEST PASSTHROUGH AR DETECTADO",
		banner_cta: "🥽 PROYECTAR LOS 30 ENGRANAJES Y PROMETEO EN TU HABITACIÓN →"
	},
	en: {
		top_default: "🥽 3D / AR Sanctuary",
		top_quest: "🥽 Enter Quest AR",
		btn_artifact: "🥽 Explore in 3D / Meta Quest AR",
		banner_badge: "✅ META QUEST PASSTHROUGH AR DETECTED",
		banner_cta: "🥽 PROJECT ALL 30 GEARS & PROMETEO IN YOUR ROOM →"
	},
	fr: {
		top_default: "🥽 Sanctuaire 3D / AR",
		top_quest: "🥽 Lancer Quest AR",
		btn_artifact: "🥽 Explorer en 3D / Meta Quest AR",
		banner_badge: "✅ META QUEST PASSTHROUGH AR DÉTECTÉ",
		banner_cta: "🥽 PROJETER LES 30 ENGRENAGES DANS VOTRE PIÈCE →"
	},
	de: {
		top_default: "🥽 3D / AR-Heiligtum",
		top_quest: "🥽 Quest AR starten",
		btn_artifact: "🥽 In 3D / Meta Quest AR erkunden",
		banner_badge: "✅ META QUEST PASSTHROUGH AR ERKANNT",
		banner_cta: "🥽 ALLE 30 ZAHNRÄDER IN IHREM RAUM PROJIZIEREN →"
	},
	el: {
		top_default: "🥽 Ιερό 3D / AR",
		top_quest: "🥽 Έναρξη Quest AR",
		btn_artifact: "🥽 Εξερεύνηση 3D / Meta Quest AR",
		banner_badge: "✅ ΑΝΙΧΝΕΥΘΗΚΕ META QUEST PASSTHROUGH AR",
		banner_cta: "🥽 ΠΡΟΒΟΛΗ ΤΩΝ 30 ΓΡΑΝΑΖΙΩΝ ΣΤΟΝ ΧΩΡΟ ΣΑΣ →"
	},
	it: {
		top_default: "🥽 Santuario 3D / AR",
		top_quest: "🥽 Avvia Quest AR",
		btn_artifact: "🥽 Esplora in 3D / Meta Quest AR",
		banner_badge: "✅ META QUEST PASSTHROUGH AR RILEVATO",
		banner_cta: "🥽 PROIETTA I 30 INGRANAGGI NELLA TUA STANZA →"
	},
	pt: {
		top_default: "🥽 Santuário 3D / AR",
		top_quest: "🥽 Entrar no Quest AR",
		btn_artifact: "🥽 Explorar em 3D / Meta Quest AR",
		banner_badge: "✅ META QUEST PASSTHROUGH AR DETETADO",
		banner_cta: "🥽 PROJETAR AS 30 ENGRENAGENS NO SEU ESPAÇO →"
	}
};

function getSafeLang() {
	const sel = document.getElementById("langSwitch");
	const raw = sel?.value || document.documentElement.lang || "es";
	const clean = String(raw).toLowerCase().slice(0, 2);
	return ALLOWED_LANGS.has(clean) ? clean : "es";
}

function syncARLinksAndLabels(isQuestAR) {
	const lang = getSafeLang();
	const L = DETECTOR_LABELS[lang] || DETECTOR_LABELS.es;
	const targetHref = `/6abril/ar/?lang=${encodeURIComponent(lang)}`;

	const topLink = document.getElementById("topbarQuestARLink");
	const artLink = document.getElementById("artifactQuestARLink");
	const heroBanner = document.getElementById("questAutoBanner");
	const heroBannerBadge = document.getElementById("questAutoBannerBadge");
	const heroBannerLink = document.getElementById("questAutoBannerLink");

	if (topLink) {
		topLink.setAttribute("href", targetHref);
		topLink.textContent = isQuestAR ? L.top_quest : L.top_default;
		topLink.classList.toggle("is-quest-detected", Boolean(isQuestAR));
	}
	if (artLink) {
		artLink.setAttribute("href", targetHref);
		artLink.textContent = L.btn_artifact;
	}
	if (heroBanner && isQuestAR) {
		heroBanner.removeAttribute("hidden");
		if (heroBannerBadge) heroBannerBadge.textContent = L.banner_badge;
		if (heroBannerLink) {
			heroBannerLink.setAttribute("href", targetHref);
			heroBannerLink.textContent = L.banner_cta;
		}
	}
}

window.addEventListener("DOMContentLoaded", async () => {
	let isQuestAR = false;
	if ("xr" in navigator && navigator.xr && typeof navigator.xr.isSessionSupported === "function") {
		try {
			isQuestAR = await navigator.xr.isSessionSupported("immersive-ar");
		} catch (_) {
			isQuestAR = false;
		}
	}

	syncARLinksAndLabels(isQuestAR);

	const langSwitch = document.getElementById("langSwitch");
	if (langSwitch) {
		langSwitch.addEventListener("change", () => syncARLinksAndLabels(isQuestAR));
	}
});
