const { DateTime } = require("luxon");
const markdownItAnchor = require("markdown-it-anchor");

const pluginRss = require("@11ty/eleventy-plugin-rss");
const pluginSyntaxHighlight = require("@11ty/eleventy-plugin-syntaxhighlight");
const pluginBundle = require("@11ty/eleventy-plugin-bundle");
const pluginNavigation = require("@11ty/eleventy-navigation");
const { EleventyHtmlBasePlugin } = require("@11ty/eleventy");

const pluginDrafts = require("./eleventy.config.drafts.js");
const pluginImages = require("./eleventy.config.images.js");
const pluginIcons = require('eleventy-plugin-icons');

const markdownIt = require("markdown-it");

const { format } = require("date-fns");

function extractYouTubeID(url) {
	const regExp = /^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
	const match = url.match(regExp);

	return (match && match[2].length === 11) ? match[2] : null;
}

module.exports = function (eleventyConfig) {

	// Crear una instancia de markdown-it
	let markdownLib = markdownIt();

	// Custom shortcode to bypass plugin registration issue
	eleventyConfig.addShortcode("youtube", (url) => {
		const videoID = extractYouTubeID(url);
		if (!videoID) {
			return `<div>Invalid YouTube URL: ${url}</div>`;
		}
		return `<lite-youtube videoid="${videoID}"></lite-youtube>`;
	});

	// Language selector shortcode
	eleventyConfig.addShortcode("languageSelector", function (currentLang, currentUrl, languages, hreflangUrls) {
		// Provide defaults if parameters are undefined
		currentLang = currentLang || 'es';
		languages = languages || {};
		hreflangUrls = hreflangUrls || {};

		// Create flag display function
		function getFlagDisplay(langCode, lang) {
			// Try emoji first, fallback to SVG image, then country code
			if (lang?.flagEmoji) {
				return `<span class="flag-emoji">${lang.flagEmoji}</span><img src="/img/flags/${langCode}.svg" alt="${lang.flag}" class="flag-svg" style="display:none;" width="20" height="14">`;
			}
			return `<img src="/img/flags/${langCode}.svg" alt="${lang?.flag || langCode.toUpperCase()}" class="flag-svg" width="20" height="14">`;
		}

		const currentLangData = languages[currentLang];
		const flagDisplay = getFlagDisplay(currentLang, currentLangData);

		let html = `<div class="language-selector">
			<button class="language-selector-button" aria-label="Select language">
				<span class="language-flag">${flagDisplay}</span>
				<span class="language-code">${currentLang.toUpperCase()}</span>
			</button>
			<div class="language-dropdown">`;

		// Generate language options
		Object.keys(languages).forEach(langCode => {
			const lang = languages[langCode];
			const isAvailable = hreflangUrls[langCode];
			const isCurrent = langCode === currentLang;
			const url = isAvailable ? hreflangUrls[langCode] : '#';
			const className = `language-option ${isCurrent ? 'current' : ''}`;

			const optionFlag = getFlagDisplay(langCode, lang);

			html += `<a href="${url}" class="${className}" ${!isAvailable ? 'style="opacity: 0.5; pointer-events: none;"' : ''}>
				<span class="language-flag">${optionFlag}</span>
				<span class="language-name">${lang.nativeName}</span>
				<span class="language-code">${lang.code}</span>
			</a>`;
		});

		html += `</div></div>`;
		return html;
	});

	eleventyConfig.addFilter("date", (dateStr, formatStr = "dd/MM/yyyy HH:mm") => {
		return format(new Date(dateStr), formatStr);
	});
	// Filtro Youtube
	eleventyConfig.addFilter("youtubeID", extractYouTubeID);
	// Agregar un filtro personalizado
	eleventyConfig.addFilter("markdown", function (content) {
		return markdownLib.render(content);
	});

	// Filtro para generar hreflang URLs
	eleventyConfig.addFilter("hreflangUrls", function (currentUrl, collections) {
		const languages = ['es', 'en', 'fr', 'pt', 'it', 'de', 'el', 'cn', 'ru'];
		const urls = {};

		// Normalizar la URL actual eliminando prefijos de idioma
		let basePath = currentUrl;
		if (!basePath || typeof basePath !== 'string') {
			return {};
		}
		languages.forEach(lang => {
			basePath = basePath.replace(new RegExp(`^/${lang}/`), '/');
		});

		// Para cada idioma, verificar si existe la página correspondiente
		languages.forEach(lang => {
			let targetUrl;
			if (lang === 'es') {
				// Español es el idioma por defecto
				targetUrl = basePath;
			} else {
				targetUrl = `/${lang}${basePath}`;
			}

			// Verificar si la página existe en las colecciones
			const pageExists = collections.all.find(item => {
				return item.url === targetUrl ||
					item.url === targetUrl.replace(/\/$/, '/index.html') ||
					item.url === targetUrl + 'index.html';
			});

			if (pageExists) {
				urls[lang] = targetUrl;
			}
		});

		return urls;
	});

	eleventyConfig.addCollection("posts_by_lang", function (collectionApi) {
		const posts = collectionApi.getFilteredByTag("posts");
		const postsByLang = {};
		for (const post of posts) {
			const lang = post.data.lang || "es";
			if (!postsByLang[lang]) {
				postsByLang[lang] = [];
			}
			postsByLang[lang].push(post);
		}
		return postsByLang;
	});

	// Helper to get tags for a specific language
	const getTagsByLang = (collectionApi, targetLang) => {
		const posts = collectionApi.getFilteredByTag("posts");
		const tagSet = new Set();
		const ignored = ["all", "post", "posts", "tagList", "posts_by_lang"];

		for (const post of posts) {
			// Check lang in data OR infer from path
			const lang = post.data.lang || "es";
			const isInTargetDir = post.inputPath.includes(`/${targetLang}/`);
			const isDefaultLang = targetLang === 'es' && !post.inputPath.match(/\/(en|de|it|fr|pt|el|cn|ru)\//);

			if (lang === targetLang || isInTargetDir || isDefaultLang) {
				(post.data.tags || []).forEach(tag => {
					const lowerTag = tag.toLowerCase();
					const slug = eleventyConfig.getFilter("slugify")(tag);
					if (slug && slug.length > 0 && !ignored.includes(lowerTag)) {
						tagSet.add(lowerTag);
					}
				});
			}
		}
		return Array.from(tagSet).sort();
	};

	eleventyConfig.addCollection("tags_es", collectionApi => getTagsByLang(collectionApi, "es"));
	eleventyConfig.addCollection("tags_en", collectionApi => getTagsByLang(collectionApi, "en"));
	eleventyConfig.addCollection("tags_fr", collectionApi => getTagsByLang(collectionApi, "fr"));
	eleventyConfig.addCollection("tags_pt", collectionApi => getTagsByLang(collectionApi, "pt"));
	eleventyConfig.addCollection("tags_it", collectionApi => getTagsByLang(collectionApi, "it"));
	eleventyConfig.addCollection("tags_de", collectionApi => getTagsByLang(collectionApi, "de"));
	eleventyConfig.addCollection("tags_el", collectionApi => getTagsByLang(collectionApi, "el"));
	eleventyConfig.addCollection("tags_cn", collectionApi => getTagsByLang(collectionApi, "cn"));
	eleventyConfig.addCollection("tags_ru", collectionApi => getTagsByLang(collectionApi, "ru"));

	eleventyConfig.addCollection("germanPosts", function (collectionApi) {
		return collectionApi.getAll().filter(item => item.inputPath.startsWith('./content/de/blog/'));
	});

	eleventyConfig.addCollection("postsByTag", function (collectionApi) {
		const posts = collectionApi.getFilteredByTag("posts");
		const postsByTag = {};
		for (const post of posts) {
			(post.data.tags || []).forEach(tag => {
				const lowerTag = tag.toLowerCase();
				if (!postsByTag[lowerTag]) {
					postsByTag[lowerTag] = [];
				}
				postsByTag[lowerTag].push(post);
			});
		}
		return postsByTag;
	});

	eleventyConfig.addCollection("validTags", function (collectionApi) {
		const tagSet = new Set();
		collectionApi.getAll().forEach(item => {
			(item.data.tags || []).forEach(tag => {
				const slug = eleventyConfig.getFilter("slugify")(tag);
				if (slug && slug.length > 0) {
					tagSet.add(tag.toLowerCase());
				}
			});
		});
		// Filter out the ignored tags
		const ignored = ["all", "post", "posts", "tagList", "posts_by_lang"];
		return Array.from(tagSet).filter(tag => !ignored.includes(tag));
	});

	eleventyConfig.addCollection("customFeed", function (collectionApi) {
		// Obtener posts y otros elementos
		let items = collectionApi.getFilteredByTag("post");

		// Agregar la página About
		const aboutPage = collectionApi.getFilteredByGlob("./content/about/index.md")[0];
		if (aboutPage) {
			items.push(aboutPage);
		}

		return items;
	});


	// Copy the contents of the `public` folder to the output folder
	// For example, `./public/css/` ends up in `_site/css/`
	eleventyConfig.addPassthroughCopy({
		"./public/": "/",
		"./node_modules/prismjs/themes/prism-okaidia.css": "/css/prism-okaidia.css"
	});
	eleventyConfig.addPassthroughCopy("bundle.css");
	eleventyConfig.addPassthroughCopy("CNAME");

	// Run Eleventy when these files change:
	// https://www.11ty.dev/docs/watch-serve/#add-your-own-watch-targets

	// Añadir un filtro personalizado para obtener el año actual
	eleventyConfig.addFilter("currentYear", function () {
		return new Date().getFullYear();
	});

	// Watch content images for the image pipeline.
	eleventyConfig.addWatchTarget("content/**/*.{svg,webp,png,jpeg}");

	// App plugins
	eleventyConfig.addPlugin(pluginDrafts);
	eleventyConfig.addPlugin(pluginImages);

	// Official plugins
	eleventyConfig.addPlugin(pluginRss);
	eleventyConfig.addPlugin(pluginSyntaxHighlight, {
		preAttributes: { tabindex: 0 }
	});
	eleventyConfig.addPlugin(pluginNavigation);
	eleventyConfig.addPlugin(EleventyHtmlBasePlugin);
	eleventyConfig.addPlugin(pluginBundle);
	eleventyConfig.addPlugin(pluginIcons, {
		mode: 'inline',
		sources: [
			{ name: 'simpleicon', path: './node_modules/simple-icons/icons' },
		],
		icon: {
			class: () => '',
			attributesBySource: {
				simpleicon: {
					fill: 'currentColor',
					stroke: 'none',
				},
			},
		},
	});

	// Filters
	eleventyConfig.addFilter("readableDate", (dateObj, format, zone, locale) => {
		// Formatting tokens for Luxon: https://moment.github.io/luxon/#/formatting?id=table-of-tokens
		const langCode = locale || "es";
		const luxonLocale = langCode === "cn" ? "zh-CN" : langCode;
		const dt = DateTime.fromJSDate(dateObj, { zone: zone || "utc" }).setLocale(luxonLocale);
		if (langCode === "cn" && (!format || format.includes("LLLL"))) {
			return dt.toFormat("yyyy年LL月dd日");
		}
		return dt.toFormat(format || "dd LLLL yyyy");
	});

	eleventyConfig.addFilter('htmlDateString', (dateObj) => {
		// dateObj input: https://html.spec.whatwg.org/multipage/common-microsyntaxes.html#valid-date-string
		return DateTime.fromJSDate(dateObj, { zone: 'utc' }).toFormat('yyyy-LL-dd');
	});

	// Get the first `n` elements of a collection.
	eleventyConfig.addFilter("head", (array, n) => {
		if (!Array.isArray(array) || array.length === 0) {
			return [];
		}
		if (n < 0) {
			return array.slice(n);
		}

		return array.slice(0, n);
	});

	// Return the smallest number argument
	eleventyConfig.addFilter("min", (...numbers) => {
		return Math.min.apply(null, numbers);
	});

	eleventyConfig.addFilter("where", (array, key, value) => {
		return array.filter(item => {
			const keys = key.split('.');
			let data = item;
			for (const k of keys) {
				if (data.hasOwnProperty(k)) {
					data = data[k];
				} else {
					return false;
				}
			}
			return data === value;
		});
	});

	// Return all the tags used in a collection
	eleventyConfig.addFilter("getAllTags", collection => {
		let tagSet = new Set();
		for (let item of collection) {
			(item.data.tags || []).forEach(tag => tagSet.add(tag));
		}
		return Array.from(tagSet);
	});

	eleventyConfig.addFilter("filterTagList", function filterTagList(tags) {
		return (tags || []).filter(tag => ["all", "nav", "post", "posts"].indexOf(tag) === -1);
	});

	// Customize Markdown library settings:
	eleventyConfig.amendLibrary("md", mdLib => {
		mdLib.use(markdownItAnchor, {
			permalink: markdownItAnchor.permalink.ariaHidden({
				placement: "after",
				class: "header-anchor",
				symbol: "#",
				ariaHidden: false,
			}),
			level: [1, 2, 3, 4],
			slugify: eleventyConfig.getFilter("slugify")
		});
	});

	// Features to make your build faster (when you need them)

	// If your passthrough copy gets heavy and cumbersome, add this line
	// to emulate the file copy on the dev server. Learn more:
	// https://www.11ty.dev/docs/copy/#emulate-passthrough-copy-during-serve

	// eleventyConfig.setServerPassthroughCopyBehavior("passthrough");

	return {
		// Control which files Eleventy will process
		// e.g.: *.md, *.njk, *.html, *.liquid
		templateFormats: [
			"md",
			"njk",
			"html",
			"liquid",
			"11ty.js",
		],

		// Pre-process *.md files with: (default: `liquid`)
		markdownTemplateEngine: "njk",

		// Pre-process *.html files with: (default: `liquid`)
		htmlTemplateEngine: "njk",

		// These are all optional:
		dir: {
			input: "content",          // default: "."
			includes: "../_includes",  // default: "_includes"
			data: "../_data",          // default: "_data"
			output: "_site"
		},

		// -----------------------------------------------------------------
		// Optional items:
		// -----------------------------------------------------------------

		// If your site deploys to a subdirectory, change `pathPrefix`.
		// Read more: https://www.11ty.dev/docs/config/#deploy-to-a-subdirectory-with-a-path-prefix

		// When paired with the HTML <base> plugin https://www.11ty.dev/docs/plugins/html-base/
		// it will transform any absolute URLs in your HTML to include this
		// folder name and does **not** affect where things go in the output folder.
		pathPrefix: "/",
	};
};
