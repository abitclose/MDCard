/**
 * Built-in SVG demo assets and one-click loader for card image modes.
 * All SVGs are strictly pure ASCII so btoa() encoding is deterministic
 * and compatible with dom-to-image-more export.
 */
import { stripFrontmatter } from './frontmatter.js';

function svgToDataUrl(svg) {
    return `data:image/svg+xml;base64,${btoa(svg.trim())}`;
}

// 1. 600x800 (#bg-gradient): Warm dusk gradient sky, soft setting sun, layered distant mountains
const DEMO_SVG_BG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800">
  <defs>
    <linearGradient id="duskSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1e2448"/>
      <stop offset="32%" stop-color="#5c3d6e"/>
      <stop offset="62%" stop-color="#c96b64"/>
      <stop offset="86%" stop-color="#f2a66d"/>
      <stop offset="100%" stop-color="#f9cf8e"/>
    </linearGradient>
    <radialGradient id="sunGlow" cx="50%" cy="54%" r="36%">
      <stop offset="0%" stop-color="#fff4d6" stop-opacity="0.95"/>
      <stop offset="35%" stop-color="#ffd08a" stop-opacity="0.55"/>
      <stop offset="75%" stop-color="#f28c5e" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#f28c5e" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="mtnFar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#754363"/>
      <stop offset="100%" stop-color="#48294a"/>
    </linearGradient>
    <linearGradient id="mtnMid" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#4a2b4c"/>
      <stop offset="100%" stop-color="#2a1a36"/>
    </linearGradient>
    <linearGradient id="mtnNear" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#281a34"/>
      <stop offset="100%" stop-color="#140e21"/>
    </linearGradient>
  </defs>
  <rect width="600" height="800" fill="url(#duskSky)"/>
  <circle cx="300" cy="430" r="220" fill="url(#sunGlow)"/>
  <circle cx="300" cy="435" r="68" fill="#fff2cf" opacity="0.92"/>
  <circle cx="110" cy="120" r="2" fill="#fff7e6" opacity="0.7"/>
  <circle cx="195" cy="86" r="1.5" fill="#fff7e6" opacity="0.55"/>
  <circle cx="445" cy="112" r="2.2" fill="#fff7e6" opacity="0.65"/>
  <circle cx="515" cy="175" r="1.5" fill="#fff7e6" opacity="0.5"/>
  <circle cx="356" cy="70" r="1.6" fill="#fff7e6" opacity="0.6"/>
  <path d="M0 515 Q110 445 215 492 T430 472 Q520 448 600 495 L600 800 L0 800 Z" fill="url(#mtnFar)" opacity="0.88"/>
  <path d="M0 578 Q135 510 268 565 T525 540 L600 562 L600 800 L0 800 Z" fill="url(#mtnMid)" opacity="0.95"/>
  <path d="M0 650 Q160 595 315 645 T600 622 L600 800 L0 800 Z" fill="url(#mtnNear)"/>
</svg>`;

// 2. 600x400 (#top-bleed): Mint green & deep teal geometric editorial abstract composition
const DEMO_SVG_TOP = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400">
  <defs>
    <linearGradient id="mintBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#e3f6ef"/>
      <stop offset="55%" stop-color="#c3eadc"/>
      <stop offset="100%" stop-color="#9ad8c6"/>
    </linearGradient>
    <linearGradient id="tealArch" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#145c59"/>
      <stop offset="100%" stop-color="#0d3b3e"/>
    </linearGradient>
    <linearGradient id="mintBlock" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#3aa892"/>
      <stop offset="100%" stop-color="#1d746a"/>
    </linearGradient>
  </defs>
  <rect width="600" height="400" fill="url(#mintBg)"/>
  <g stroke="#145c59" stroke-opacity="0.12" stroke-width="1">
    <line x1="0" y1="80" x2="600" y2="80"/>
    <line x1="0" y1="160" x2="600" y2="160"/>
    <line x1="0" y1="240" x2="600" y2="240"/>
    <line x1="0" y1="320" x2="600" y2="320"/>
    <line x1="120" y1="0" x2="120" y2="400"/>
    <line x1="240" y1="0" x2="240" y2="400"/>
    <line x1="360" y1="0" x2="360" y2="400"/>
    <line x1="480" y1="0" x2="480" y2="400"/>
  </g>
  <path d="M96 400 L96 176 A116 116 0 0 1 328 176 L328 400 Z" fill="url(#tealArch)"/>
  <circle cx="436" cy="142" r="88" fill="url(#mintBlock)" opacity="0.92"/>
  <circle cx="436" cy="142" r="52" fill="none" stroke="#e9faf4" stroke-width="2.5" opacity="0.8"/>
  <rect x="262" y="218" width="224" height="118" rx="18" fill="#f3fcf8" opacity="0.9"/>
  <line x1="292" y1="258" x2="420" y2="258" stroke="#145c59" stroke-width="5" stroke-linecap="round"/>
  <line x1="292" y1="286" x2="386" y2="286" stroke="#3aa892" stroke-width="4" stroke-linecap="round"/>
  <line x1="292" y1="310" x2="350" y2="310" stroke="#7acbb6" stroke-width="4" stroke-linecap="round"/>
  <circle cx="156" cy="112" r="24" fill="#f6c478" opacity="0.92"/>
</svg>`;

// 3. 600x450 (#polaroid-tilt): Orange sea sunset & shimmering ocean reflection
const DEMO_SVG_POLAROID = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450" width="600" height="450">
  <defs>
    <linearGradient id="sunsetSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#3c2b59"/>
      <stop offset="30%" stop-color="#9e435d"/>
      <stop offset="65%" stop-color="#ea7a4d"/>
      <stop offset="100%" stop-color="#ffca7a"/>
    </linearGradient>
    <linearGradient id="orangeSea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#e87e4c"/>
      <stop offset="42%" stop-color="#8b3b52"/>
      <stop offset="100%" stop-color="#2b1e3d"/>
    </linearGradient>
    <radialGradient id="seaSunHalo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fff6d9" stop-opacity="0.95"/>
      <stop offset="45%" stop-color="#ffbf69" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#ff9f54" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="600" height="266" fill="url(#sunsetSky)"/>
  <circle cx="300" cy="240" r="145" fill="url(#seaSunHalo)"/>
  <circle cx="300" cy="242" r="52" fill="#fff3cf"/>
  <path d="M55 152 Q125 130 205 148 Q245 158 290 148" fill="none" stroke="#ffd8a8" stroke-width="5" stroke-linecap="round" opacity="0.35"/>
  <path d="M355 126 Q425 106 508 124" fill="none" stroke="#ffd8a8" stroke-width="4" stroke-linecap="round" opacity="0.3"/>
  <rect y="264" width="600" height="186" fill="url(#orangeSea)"/>
  <line x1="0" y1="264" x2="600" y2="264" stroke="#ffe1a8" stroke-width="2" opacity="0.75"/>
  <g fill="#ffe7b3" opacity="0.82">
    <rect x="232" y="274" width="136" height="6" rx="3"/>
    <rect x="248" y="290" width="104" height="5" rx="2.5" opacity="0.85"/>
    <rect x="218" y="306" width="164" height="5" rx="2.5" opacity="0.72"/>
    <rect x="256" y="324" width="88" height="4.5" rx="2.2" opacity="0.65"/>
    <rect x="236" y="342" width="128" height="4" rx="2" opacity="0.52"/>
    <rect x="266" y="362" width="68" height="3.5" rx="1.75" opacity="0.44"/>
    <rect x="252" y="384" width="96" height="3" rx="1.5" opacity="0.35"/>
    <rect x="274" y="406" width="52" height="2.5" rx="1.25" opacity="0.28"/>
  </g>
</svg>`;

// 4. 200x200 (#sticker-br): Transparent background minimalist vintage circular stamp & starburst sticker
const DEMO_SVG_STICKER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <g fill="none" stroke="#c8553d">
    <circle cx="100" cy="100" r="84" stroke-width="4"/>
    <circle cx="100" cy="100" r="74" stroke-width="1.8" stroke-dasharray="5 5"/>
    <circle cx="100" cy="100" r="50" stroke-width="2"/>
  </g>
  <path d="M100 58 L109 88 L140 100 L109 112 L100 142 L91 112 L60 100 L91 88 Z" fill="#c8553d"/>
  <path d="M100 72 L105 94 L126 100 L105 106 L100 128 L95 106 L74 100 L95 94 Z" fill="#f7e3c6"/>
  <circle cx="100" cy="100" r="7" fill="#c8553d"/>
  <g fill="#c8553d">
    <circle cx="100" cy="34" r="3.5"/>
    <circle cx="100" cy="166" r="3.5"/>
    <circle cx="34" cy="100" r="3.5"/>
    <circle cx="166" cy="100" r="3.5"/>
    <circle cx="53" cy="53" r="2.5"/>
    <circle cx="147" cy="53" r="2.5"/>
    <circle cx="53" cy="147" r="2.5"/>
    <circle cx="147" cy="147" r="2.5"/>
  </g>
</svg>`;

const DEMO_IMAGE_URLS = [
    svgToDataUrl(DEMO_SVG_BG),
    svgToDataUrl(DEMO_SVG_TOP),
    svgToDataUrl(DEMO_SVG_POLAROID),
    svgToDataUrl(DEMO_SVG_STICKER),
];

const knownDemoMarkdowns = new Set();

/**
 * Return the 4 built-in demo images as [id, dataUrl] entries for importImages().
 * @returns {Array<[number, string]>}
 */
export function getDemoImages() {
    return DEMO_IMAGE_URLS.map((url, idx) => [idx + 1, url]);
}

/**
 * Build the 9-card image mode showcase Markdown covering all 9 image styles.
 * @param {(key: string) => string} t
 * @returns {string}
 */
export function getDemoMarkdown(t) {
    const cards = [
        `![#bg-gradient](img:1)\n\n# ${t('demoCards.card1Title')}\n\n${t('demoCards.card1Body')}`,
        `![#bg-dark](img:1)\n\n## ${t('demoCards.card5Title')}\n\n${t('demoCards.card5Body')}`,
        `![#bg-blur](img:1)\n\n## ${t('demoCards.card6Title')}\n\n${t('demoCards.card6Body')}`,
        `![#top-bleed](img:2)\n\n## ${t('demoCards.card2Title')}\n\n${t('demoCards.card2Body')}`,
        `![#top-inset](img:2)\n\n## ${t('demoCards.card7Title')}\n\n${t('demoCards.card7Body')}`,
        `## ${t('demoCards.card8Title')}\n\n![](img:2)\n\n${t('demoCards.card8Body')}`,
        `![#polaroid-tilt ${t('demoCards.card3Caption')}](img:3)\n\n${t('demoCards.card3Body')}`,
        `![#polaroid-straight ${t('demoCards.card9Caption')}](img:3)\n\n${t('demoCards.card9Body')}`,
        `![#sticker-br](img:4)\n\n## ${t('demoCards.card4Title')}\n\n${t('demoCards.card4Body')}`,
    ];
    const md = cards.join('\n\n===\n\n');
    knownDemoMarkdowns.add(md.trim());
    return md;
}

/**
 * Check whether the given editor content matches a built-in demo Markdown string
 * generated in the current or a previously active locale.
 * @param {string} value
 * @returns {boolean}
 */
export function isKnownDemoMarkdown(value) {
    const trimmed = stripFrontmatter(value || '').body.trim();
    return Boolean(trimmed) && knownDemoMarkdowns.has(trimmed);
}

/**
 * Load the 4-card image mode showcase into the editor with overwrite protection.
 * @param {object} options
 * @param {HTMLTextAreaElement | { value: string }} options.textarea
 * @param {(key: string) => string} options.t
 * @param {(entries: Array<[number, string]>) => void} options.importImages
 * @param {() => void} options.clearCurrentId
 * @param {() => void} options.refresh
 * @param {(msg: string) => void} options.showToast
 * @param {(msg: string) => boolean} [options.confirmFn=window.confirm]
 * @returns {boolean} True if demo was loaded, false if user cancelled
 */
export function loadImageModeDemo({
    textarea,
    t,
    importImages,
    clearCurrentId,
    refresh,
    showToast,
    confirmFn = window.confirm,
}) {
    const demoMd = getDemoMarkdown(t);
    const current = (textarea.value || '').trim();

    if (current && !isKnownDemoMarkdown(current)) {
        if (!confirmFn(t('demoCards.confirmLoad'))) {
            return false;
        }
    }

    clearCurrentId();
    importImages(getDemoImages());
    textarea.value = demoMd;
    refresh();
    showToast(t('demoCards.loaded'));
    return true;
}
