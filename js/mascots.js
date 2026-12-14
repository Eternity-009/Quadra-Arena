/* ============================================================================
 * QUADRA ARENA — 68 Collectible Hand-Crafted Cute & Anime Emote Packs
 * 7 Packs: Kawaii Anime (14 bespoke Japanese/anime chibis) · Masked Heroes ·
 * Mythic Legends · Wild Beasts · Cyber Mechs · Royal Arena · Cosmic
 * 100% original layered vector artwork — zero copyrighted assets, zero raw emojis
 * ============================================================================ */

export const MASCOT_PACKS = [
  { id: 'kawaii_anime', name: 'Kawaii & Anime' },
  { id: 'mythic', name: 'Mythic Legends' },
  { id: 'heroes', name: 'Masked Heroes' },
  { id: 'beasts', name: 'Wild Beasts' },
  { id: 'mechs', name: 'Cyber Mechs' },
  { id: 'royals', name: 'Royal Arena' },
  { id: 'cosmic', name: 'Cosmic' },
];

export const MASCOT_SKINS = [
  { id: 'classic', name: 'Original', requiredWins: 0, unlockHint: 'Unlocked' },
  { id: 'neon', name: 'Neon Pulse', requiredWins: 2, unlockHint: '2 wins' },
  { id: 'golden', name: 'Grandmaster Gold', requiredWins: 5, unlockHint: '5 wins' },
  { id: 'prism', name: 'Prism Holo', requiredWins: 10, unlockHint: '10 wins' },
];

/* ---------- BESPOKE HAND-DRAWN KAWAII JAPANESE & ANIME CHIBIS ---------- */

function animeEye(cx, cy, color = '#1e1b4b', r = 4.6) {
  return `
    <ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${(r * 1.15).toFixed(1)}" fill="${color}"/>
    <ellipse cx="${cx}" cy="${(cy + r * 0.25).toFixed(1)}" rx="${(r * 0.65).toFixed(1)}" ry="${(r * 0.55).toFixed(1)}" fill="rgba(255,255,255,0.28)"/>
    <circle cx="${(cx - r * 0.35).toFixed(1)}" cy="${(cy - r * 0.35).toFixed(1)}" r="${(r * 0.42).toFixed(1)}" fill="#ffffff"/>
    <circle cx="${(cx + r * 0.32).toFixed(1)}" cy="${(cy + r * 0.28).toFixed(1)}" r="${(r * 0.22).toFixed(1)}" fill="#ffffff"/>
  `;
}

function kawaiiBlush(y = 42.5, spread = 14) {
  return `
    <ellipse cx="${32 - spread}" cy="${y}" rx="4.6" ry="2.6" fill="#fb7185" opacity="0.58"/>
    <ellipse cx="${32 + spread}" cy="${y}" rx="4.6" ry="2.6" fill="#fb7185" opacity="0.58"/>
  `;
}

const KAWAII_ANIME_CHARS = [
  {
    id: 'sakura_chan',
    name: 'Sakura',
    pack: 'kawaii_anime',
    primary: '#f472b6',
    secondary: '#fbcfe8',
    draw: (uid) => `
      <defs>
        <radialGradient id="sk-bg-${uid}" cx="35%" cy="25%" r="75%"><stop offset="0%" stop-color="#fdf2f8"/><stop offset="100%" stop-color="#f472b6"/></radialGradient>
        <linearGradient id="sk-hair-${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f9a8d4"/><stop offset="100%" stop-color="#db2777"/></linearGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#sk-bg-${uid})" stroke="#f9a8d4" stroke-width="2"/>
      <!-- Back bob hair -->
      <path d="M11 33 C11 13, 53 13, 53 33 L51 47 C46 50, 18 50, 13 47 Z" fill="url(#sk-hair-${uid})"/>
      <!-- Face -->
      <ellipse cx="32" cy="36" rx="16.5" ry="15" fill="#fff1e6"/>
      <!-- Anime bangs -->
      <path d="M14 31 C16 18, 48 18, 50 31 C45 27, 42 29, 39 24 C36 29, 31 29, 28 24 C25 29, 20 27, 14 31 Z" fill="url(#sk-hair-${uid})"/>
      <!-- Hair highlight -->
      <path d="M22 21 Q32 17 42 21" stroke="#fbcfe8" stroke-width="2.2" stroke-linecap="round" fill="none" opacity="0.8"/>
      <!-- Eyes + blush + smile -->
      ${animeEye(24.5, 36.5, '#be185d', 4.3)}
      ${animeEye(39.5, 36.5, '#be185d', 4.3)}
      ${kawaiiBlush(42, 11.5)}
      <path d="M28.5 43.2 Q32 46.8 35.5 43.2" stroke="#9d174d" stroke-width="2.1" stroke-linecap="round" fill="none"/>
      <!-- Sakura flower hairclip -->
      <g transform="translate(46 21)">
        <circle cx="0" cy="-3.5" r="2.7" fill="#fff1f2"/><circle cx="3.3" cy="-1" r="2.7" fill="#fbcfe8"/>
        <circle cx="2" cy="3" r="2.7" fill="#fff1f2"/><circle cx="-2" cy="3" r="2.7" fill="#fbcfe8"/>
        <circle cx="-3.3" cy="-1" r="2.7" fill="#fff1f2"/><circle cx="0" cy="0" r="1.9" fill="#facc15"/>
      </g>
    `,
  },
  {
    id: 'neko_mimi',
    name: 'Neko Mimi',
    pack: 'kawaii_anime',
    primary: '#38bdf8',
    secondary: '#fde68a',
    draw: (uid) => `
      <defs>
        <radialGradient id="nk-bg-${uid}" cx="35%" cy="25%" r="75%"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="100%" stop-color="#38bdf8"/></radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#nk-bg-${uid})" stroke="#7dd3fc" stroke-width="2"/>
      <!-- Cat ears -->
      <path d="M13 28 L15 11 L27 20 Z" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M16 24 L17 15 L23.5 20 Z" fill="#fda4af"/>
      <path d="M51 28 L49 11 L37 20 Z" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M48 24 L47 15 L40.5 20 Z" fill="#fda4af"/>
      <!-- Cute round neko head -->
      <ellipse cx="32" cy="36" rx="18" ry="15.5" fill="#fffbeb"/>
      <!-- Forehead stripes -->
      <path d="M29 21 L29 25 M32 20.5 L32 26 M35 21 L35 25" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/>
      ${animeEye(24, 35.5, '#0369a1', 4.5)}
      ${animeEye(40, 35.5, '#0369a1', 4.5)}
      ${kawaiiBlush(41, 12.5)}
      <!-- :3 cat mouth -->
      <path d="M28 42 Q30 44.5 32 42 Q34 44.5 36 42" stroke="#78350f" stroke-width="2" stroke-linecap="round" fill="none"/>
      <polygon points="32,39.2 30.2,37.4 33.8,37.4" fill="#fb7185"/>
      <!-- Whiskers -->
      <path d="M12 37 L17 38 M12 41 L17 40.5 M52 37 L47 38 M52 41 L47 40.5" stroke="#d97706" stroke-width="1.4" stroke-linecap="round" opacity="0.7"/>
      <!-- Golden collar bell -->
      <path d="M22 50 Q32 54 42 50" stroke="#f43f5e" stroke-width="3" stroke-linecap="round" fill="none"/>
      <circle cx="32" cy="52.5" r="3.4" fill="#facc15" stroke="#b45309" stroke-width="1.2"/>
    `,
  },
  {
    id: 'shinobi_kai',
    name: 'Shinobi',
    pack: 'kawaii_anime',
    primary: '#6366f1',
    secondary: '#38bdf8',
    draw: (uid) => `
      <defs>
        <radialGradient id="sh-bg-${uid}" cx="35%" cy="25%" r="75%"><stop offset="0%" stop-color="#312e81"/><stop offset="100%" stop-color="#0f172a"/></radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#sh-bg-${uid})" stroke="#818cf8" stroke-width="2"/>
      <!-- Spiky anime hair -->
      <path d="M12 31 L9 20 L18 22 L20 10 L29 18 L34 8 L40 18 L49 12 L47 22 L55 21 L51 32 Z" fill="#1e1b4b" stroke="#6366f1" stroke-width="1.2" stroke-linejoin="round"/>
      <!-- Face -->
      <ellipse cx="32" cy="37" rx="16" ry="14" fill="#ffedd5"/>
      <!-- Headband -->
      <rect x="14.5" y="24" width="35" height="6.5" rx="3" fill="#4f46e5"/>
      <rect x="23" y="24.8" width="18" height="4.8" rx="1.8" fill="#cbd5e1" stroke="#475569" stroke-width="0.9"/>
      <path d="M29 27.2 L32 25.6 L35 27.2 L32 28.8 Z" fill="#0f172a"/>
      <!-- Expressive anime eyes -->
      ${animeEye(24.5, 36.5, '#0ea5e9', 4.2)}
      ${animeEye(39.5, 36.5, '#0ea5e9', 4.2)}
      <path d="M20 31.5 L28.5 33 M44 31.5 L35.5 33" stroke="#1e1b4b" stroke-width="2" stroke-linecap="round"/>
      <!-- Ninja scarf mask -->
      <path d="M16 42 Q32 45 48 42 L46 50 Q32 54 18 50 Z" fill="#312e81" stroke="#818cf8" stroke-width="1.2"/>
      <path d="M22 46 Q32 48 42 46" stroke="#38bdf8" stroke-width="1.5" fill="none" opacity="0.7"/>
    `,
  },
  {
    id: 'shiba_kun',
    name: 'Shiba Inu',
    pack: 'kawaii_anime',
    primary: '#f59e0b',
    secondary: '#fef3c7',
    draw: (uid) => `
      <defs>
        <radialGradient id="sb-bg-${uid}" cx="35%" cy="25%" r="75%"><stop offset="0%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#f59e0b"/></radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#sb-bg-${uid})" stroke="#fde68a" stroke-width="2"/>
      <!-- Ears -->
      <polygon points="14,29 14,12 27,20" fill="#d97706" stroke="#92400e" stroke-width="1.4" stroke-linejoin="round"/>
      <polygon points="16,25 16.5,16 23.5,20.5" fill="#fef3c7"/>
      <polygon points="50,29 50,12 37,20" fill="#d97706" stroke="#92400e" stroke-width="1.4" stroke-linejoin="round"/>
      <polygon points="48,25 47.5,16 40.5,20.5" fill="#fef3c7"/>
      <!-- Fluffy Shiba head -->
      <ellipse cx="32" cy="36" rx="19" ry="16" fill="#f59e0b"/>
      <!-- Cream cheek fur -->
      <path d="M15 37 C15 29, 25 28, 32 33 C39 28, 49 29, 49 37 C49 48, 41 52, 32 52 C23 52, 15 48, 15 37 Z" fill="#fffbeb"/>
      <!-- Iconic Shiba oval cream brows -->
      <ellipse cx="25" cy="27.5" rx="2.8" ry="1.8" fill="#fef3c7"/>
      <ellipse cx="39" cy="27.5" rx="2.8" ry="1.8" fill="#fef3c7"/>
      ${animeEye(24, 34.5, '#451a03', 3.9)}
      ${animeEye(40, 34.5, '#451a03', 3.9)}
      ${kawaiiBlush(40, 12.5)}
      <!-- Nose & happy tongue -->
      <ellipse cx="32" cy="39" rx="3" ry="2.1" fill="#1c1917"/>
      <path d="M28.5 42.2 Q30.5 44.5 32 42 Q33.5 44.5 35.5 42.2" stroke="#451a03" stroke-width="1.9" stroke-linecap="round" fill="none"/>
      <path d="M30 43.4 Q32 48.5 34 43.4 Z" fill="#fb7185"/>
    `,
  },
  {
    id: 'mochi_usagi',
    name: 'Usagi',
    pack: 'kawaii_anime',
    primary: '#f9a8d4',
    secondary: '#ffffff',
    draw: (uid) => `
      <defs>
        <radialGradient id="us-bg-${uid}" cx="35%" cy="25%" r="75%"><stop offset="0%" stop-color="#fce7f3"/><stop offset="100%" stop-color="#ec4899"/></radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#us-bg-${uid})" stroke="#fbcfe8" stroke-width="2"/>
      <!-- Tall bunny ears -->
      <ellipse cx="23" cy="18" rx="5.2" ry="12.5" transform="rotate(-10 23 18)" fill="#ffffff" stroke="#f9a8d4" stroke-width="1.4"/>
      <ellipse cx="23" cy="18.5" rx="2.6" ry="8.5" transform="rotate(-10 23 18.5)" fill="#fbcfe8"/>
      <ellipse cx="41" cy="18" rx="5.2" ry="12.5" transform="rotate(10 41 18)" fill="#ffffff" stroke="#f9a8d4" stroke-width="1.4"/>
      <ellipse cx="41" cy="18.5" rx="2.6" ry="8.5" transform="rotate(10 41 18.5)" fill="#fbcfe8"/>
      <!-- Mochi face -->
      <ellipse cx="32" cy="39" rx="17.5" ry="14" fill="#ffffff"/>
      ${animeEye(24.5, 37.5, '#831843', 4.3)}
      ${animeEye(39.5, 37.5, '#831843', 4.3)}
      ${kawaiiBlush(42.5, 11.5)}
      <path d="M30.4 40.5 L32 42 L33.6 40.5" stroke="#f43f5e" stroke-width="2" stroke-linecap="round" fill="none"/>
      <path d="M29 44 Q32 46.5 35 44" stroke="#9d174d" stroke-width="1.9" stroke-linecap="round" fill="none"/>
    `,
  },
  {
    id: 'kitsune_miko',
    name: 'Kitsune',
    pack: 'kawaii_anime',
    primary: '#f43f5e',
    secondary: '#ffffff',
    draw: (uid) => `
      <defs>
        <radialGradient id="kt-bg-${uid}" cx="35%" cy="25%" r="75%"><stop offset="0%" stop-color="#ffe4e6"/><stop offset="100%" stop-color="#e11d48"/></radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#kt-bg-${uid})" stroke="#fda4af" stroke-width="2"/>
      <!-- Shrine fox ears -->
      <polygon points="13,30 14,10 27,21" fill="#ffffff" stroke="#f43f5e" stroke-width="1.4" stroke-linejoin="round"/>
      <polygon points="14.5,11.5 19,15 15,19" fill="#e11d48"/>
      <polygon points="51,30 50,10 37,21" fill="#ffffff" stroke="#f43f5e" stroke-width="1.4" stroke-linejoin="round"/>
      <polygon points="49.5,11.5 45,15 49,19" fill="#e11d48"/>
      <!-- Fox face -->
      <path d="M14 35 C14 23, 50 23, 50 35 C50 45, 39 52, 32 53 C25 52, 14 45, 14 35 Z" fill="#ffffff"/>
      <!-- Red spirit markings -->
      <path d="M32 23 L34.5 27.5 L32 30 L29.5 27.5 Z" fill="#e11d48"/>
      <path d="M17 33 L21 35 M47 33 L43 35" stroke="#e11d48" stroke-width="2.2" stroke-linecap="round"/>
      ${animeEye(24.5, 37, '#b45309', 4.1)}
      ${animeEye(39.5, 37, '#b45309', 4.1)}
      ${kawaiiBlush(42.5, 10.5)}
      <path d="M29 44.5 Q32 47 35 44.5" stroke="#881337" stroke-width="2" stroke-linecap="round" fill="none"/>
    `,
  },
  {
    id: 'hoshi_maho',
    name: 'Hoshi',
    pack: 'kawaii_anime',
    primary: '#a855f7',
    secondary: '#fde047',
    draw: (uid) => `
      <defs>
        <radialGradient id="hs-bg-${uid}" cx="35%" cy="25%" r="75%"><stop offset="0%" stop-color="#f3e8ff"/><stop offset="100%" stop-color="#9333ea"/></radialGradient>
        <linearGradient id="hs-hair-${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#c084fc"/><stop offset="100%" stop-color="#6d28d9"/></linearGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#hs-bg-${uid})" stroke="#d8b4fe" stroke-width="2"/>
      <!-- Twin-tails -->
      <ellipse cx="12" cy="38" rx="6" ry="12" fill="url(#hs-hair-${uid})"/>
      <ellipse cx="52" cy="38" rx="6" ry="12" fill="url(#hs-hair-${uid})"/>
      <circle cx="32" cy="28" r="17" fill="url(#hs-hair-${uid})"/>
      <!-- Face -->
      <ellipse cx="32" cy="36.5" rx="15.5" ry="14" fill="#fff1e6"/>
      <!-- Bangs -->
      <path d="M16 32 C19 20, 45 20, 48 32 C42 28, 37 29, 32 24 C27 29, 22 28, 16 32 Z" fill="url(#hs-hair-${uid})"/>
      <!-- Star tiara -->
      <polygon points="32,12 34.2,17 39.5,17.5 35.4,21 36.7,26 32,23.2 27.3,26 28.6,21 24.5,17.5 29.8,17" fill="#facc15" stroke="#b45309" stroke-width="1"/>
      ${animeEye(25, 37, '#6b21a8', 4.3)}
      ${animeEye(39, 37, '#6b21a8', 4.3)}
      ${kawaiiBlush(42.5, 10.5)}
      <path d="M29 44 Q32 47 35 44" stroke="#7e22ce" stroke-width="2" stroke-linecap="round" fill="none"/>
    `,
  },
  {
    id: 'onigiri_san',
    name: 'Onigiri',
    pack: 'kawaii_anime',
    primary: '#34d399',
    secondary: '#ffffff',
    draw: (uid) => `
      <defs>
        <radialGradient id="on-bg-${uid}" cx="35%" cy="25%" r="75%"><stop offset="0%" stop-color="#d1fae5"/><stop offset="100%" stop-color="#10b981"/></radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#on-bg-${uid})" stroke="#6ee7b7" stroke-width="2"/>
      <!-- Rice ball triangle -->
      <path d="M32 11 C39 11, 52 34, 52 44 C52 50, 45 52, 32 52 C19 52, 12 50, 12 44 C12 34, 25 11, 32 11 Z" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>
      <!-- Nori seaweed wrap -->
      <path d="M21 41 L43 41 L45 51.2 C41 52, 23 52, 19 51.2 Z" fill="#1e293b"/>
      ${animeEye(24.5, 32, '#0f172a', 3.9)}
      ${animeEye(39.5, 32, '#0f172a', 3.9)}
      ${kawaiiBlush(36.5, 11.5)}
      <path d="M29.2 35.5 Q32 38.5 34.8 35.5" stroke="#0f172a" stroke-width="2" stroke-linecap="round" fill="none"/>
      <!-- Sparkle -->
      <path d="M47 16 L48.5 19.5 L52 21 L48.5 22.5 L47 26 L45.5 22.5 L42 21 L45.5 19.5 Z" fill="#fde047"/>
    `,
  },
  {
    id: 'daruma_luck',
    name: 'Daruma',
    pack: 'kawaii_anime',
    primary: '#ef4444',
    secondary: '#facc15',
    draw: (uid) => `
      <defs>
        <radialGradient id="dr-bg-${uid}" cx="35%" cy="25%" r="75%"><stop offset="0%" stop-color="#fef2f2"/><stop offset="100%" stop-color="#b91c1c"/></radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#dr-bg-${uid})" stroke="#fca5a5" stroke-width="2"/>
      <!-- Iconic Daruma body -->
      <ellipse cx="32" cy="34" rx="21" ry="20" fill="#dc2626" stroke="#991b1b" stroke-width="1.5"/>
      <!-- Face window -->
      <ellipse cx="32" cy="32" rx="14.5" ry="11.5" fill="#fffbeb" stroke="#facc15" stroke-width="2"/>
      <!-- Sweeping crane brows -->
      <path d="M20 27 Q24 23 29 27.5" stroke="#0f172a" stroke-width="2.6" stroke-linecap="round" fill="none"/>
      <path d="M44 27 Q40 23 35 27.5" stroke="#0f172a" stroke-width="2.6" stroke-linecap="round" fill="none"/>
      ${animeEye(25.5, 33, '#0f172a', 3.8)}
      ${animeEye(38.5, 33, '#0f172a', 3.8)}
      <!-- Mustache & gold belly crest -->
      <path d="M24 39 Q28 36.5 32 39 Q36 36.5 40 39" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round" fill="none"/>
      <path d="M24 47 L40 47 M27 50 L37 50" stroke="#facc15" stroke-width="2.4" stroke-linecap="round"/>
    `,
  },
  {
    id: 'kuma_boba',
    name: 'Kuma',
    pack: 'kawaii_anime',
    primary: '#d97706',
    secondary: '#fde68a',
    draw: (uid) => `
      <defs>
        <radialGradient id="km-bg-${uid}" cx="35%" cy="25%" r="75%"><stop offset="0%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#b45309"/></radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#km-bg-${uid})" stroke="#fcd34d" stroke-width="2"/>
      <!-- Round teddy ears -->
      <circle cx="17" cy="20" r="7.2" fill="#92400e"/><circle cx="17" cy="20" r="3.8" fill="#fde68a"/>
      <circle cx="47" cy="20" r="7.2" fill="#92400e"/><circle cx="47" cy="20" r="3.8" fill="#fde68a"/>
      <!-- Bear face -->
      <ellipse cx="32" cy="35" rx="18.5" ry="16" fill="#b45309"/>
      <ellipse cx="32" cy="40.5" rx="8.5" ry="6.2" fill="#fef3c7"/>
      ${animeEye(23.5, 33.5, '#1c1917', 4.1)}
      ${animeEye(40.5, 33.5, '#1c1917', 4.1)}
      ${kawaiiBlush(39, 13)}
      <ellipse cx="32" cy="38.5" rx="2.8" ry="2" fill="#451a03"/>
      <path d="M29 42 Q32 44.5 35 42" stroke="#451a03" stroke-width="1.9" stroke-linecap="round" fill="none"/>
    `,
  },
  {
    id: 'matcha_kero',
    name: 'Kero',
    pack: 'kawaii_anime',
    primary: '#4ade80',
    secondary: '#bbf7d0',
    draw: (uid) => `
      <defs>
        <radialGradient id="kr-bg-${uid}" cx="35%" cy="25%" r="75%"><stop offset="0%" stop-color="#dcfce7"/><stop offset="100%" stop-color="#16a34a"/></radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#kr-bg-${uid})" stroke="#86efac" stroke-width="2"/>
      <!-- Sprout leaf on top -->
      <path d="M32 22 C32 16, 36 13, 39 14 C38 18, 35 20, 32 22 Z" fill="#15803d"/>
      <!-- Perched big frog eyes -->
      <circle cx="21" cy="25" r="8" fill="#4ade80"/>
      <circle cx="43" cy="25" r="8" fill="#4ade80"/>
      <!-- Wide kawaii face -->
      <ellipse cx="32" cy="37" rx="20" ry="14" fill="#4ade80"/>
      <ellipse cx="32" cy="42" rx="13" ry="7" fill="#dcfce7" opacity="0.75"/>
      ${animeEye(21, 25, '#052e16', 4.4)}
      ${animeEye(43, 25, '#052e16', 4.4)}
      ${kawaiiBlush(37, 13.5)}
      <path d="M25 38 Q32 43.5 39 38" stroke="#14532d" stroke-width="2.2" stroke-linecap="round" fill="none"/>
    `,
  },
  {
    id: 'ronin_chibi',
    name: 'Ronin',
    pack: 'kawaii_anime',
    primary: '#3b82f6',
    secondary: '#facc15',
    draw: (uid) => `
      <defs>
        <radialGradient id="rn-bg-${uid}" cx="35%" cy="25%" r="75%"><stop offset="0%" stop-color="#1e3a8a"/><stop offset="100%" stop-color="#0f172a"/></radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#rn-bg-${uid})" stroke="#60a5fa" stroke-width="2"/>
      <!-- Kabuto helmet -->
      <path d="M12 31 C12 16, 52 16, 52 31 L54 37 L10 37 Z" fill="#1e293b" stroke="#60a5fa" stroke-width="1.5"/>
      <!-- Golden crescent moon crest -->
      <path d="M20 14 Q32 24 44 14 Q32 29 20 14 Z" fill="#facc15" stroke="#b45309" stroke-width="0.8"/>
      <!-- Face -->
      <ellipse cx="32" cy="39" rx="15" ry="12" fill="#ffedd5"/>
      ${animeEye(25, 38, '#1d4ed8', 4.1)}
      ${animeEye(39, 38, '#1d4ed8', 4.1)}
      <path d="M21 33.5 L29 35 M43 33.5 L35 35" stroke="#0f172a" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M28 45 Q32 47.5 36 45" stroke="#7c2d12" stroke-width="2" stroke-linecap="round" fill="none"/>
    `,
  },
  {
    id: 'boba_cup',
    name: 'Boba',
    pack: 'kawaii_anime',
    primary: '#c084fc',
    secondary: '#fde68a',
    draw: (uid) => `
      <defs>
        <radialGradient id="bb-bg-${uid}" cx="35%" cy="25%" r="75%"><stop offset="0%" stop-color="#fae8ff"/><stop offset="100%" stop-color="#a855f7"/></radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#bb-bg-${uid})" stroke="#e9d5ff" stroke-width="2"/>
      <!-- Straw -->
      <rect x="29.5" y="9" width="5" height="14" rx="2" fill="#f43f5e"/>
      <!-- Cup body -->
      <path d="M18 22 L46 22 L42 52 C41.5 54, 22.5 54, 22 52 Z" fill="#fef3c7" stroke="#d97706" stroke-width="1.5"/>
      <!-- Lid -->
      <rect x="16" y="19" width="32" height="5" rx="2.5" fill="#ffffff" stroke="#c084fc" stroke-width="1.3"/>
      <!-- Tapioca pearls -->
      <circle cx="25" cy="48" r="2.5" fill="#292524"/><circle cx="32" cy="49" r="2.5" fill="#292524"/><circle cx="39" cy="48" r="2.5" fill="#292524"/>
      ${animeEye(25.5, 34, '#292524', 3.6)}
      ${animeEye(38.5, 34, '#292524', 3.6)}
      ${kawaiiBlush(38.5, 10.5)}
      <path d="M29.5 38 Q32 40.5 34.5 38" stroke="#292524" stroke-width="1.9" stroke-linecap="round" fill="none"/>
    `,
  },
  {
    id: 'maneki_neko',
    name: 'Maneki',
    pack: 'kawaii_anime',
    primary: '#fb7185',
    secondary: '#facc15',
    draw: (uid) => `
      <defs>
        <radialGradient id="mn-bg-${uid}" cx="35%" cy="25%" r="75%"><stop offset="0%" stop-color="#fff1f2"/><stop offset="100%" stop-color="#f43f5e"/></radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#mn-bg-${uid})" stroke="#fda4af" stroke-width="2"/>
      <!-- White lucky cat ears -->
      <polygon points="14,28 15,12 27,20" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.3"/>
      <polygon points="16.5,24 17,15.5 23.5,20" fill="#fb7185"/>
      <polygon points="50,28 49,12 37,20" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.3"/>
      <polygon points="47.5,24 47,15.5 40.5,20" fill="#fb7185"/>
      <!-- Head -->
      <ellipse cx="32" cy="35" rx="18" ry="15" fill="#ffffff"/>
      <!-- Happy crescent smiling eyes -->
      <path d="M20 34 Q24 29 28 34" stroke="#1e293b" stroke-width="2.6" stroke-linecap="round" fill="none"/>
      <path d="M36 34 Q40 29 44 34" stroke="#1e293b" stroke-width="2.6" stroke-linecap="round" fill="none"/>
      ${kawaiiBlush(39, 12)}
      <path d="M29 39.5 Q32 42 35 39.5" stroke="#be123c" stroke-width="2" stroke-linecap="round" fill="none"/>
      <!-- Red collar + gold lucky coin -->
      <path d="M20 48 Q32 52 44 48" stroke="#e11d48" stroke-width="3.5" stroke-linecap="round" fill="none"/>
      <ellipse cx="32" cy="51.5" rx="5.5" ry="4" fill="#facc15" stroke="#b45309" stroke-width="1.2"/>
    `,
  },
];

/* ---------- OTHER 6 COLLECTIBLE PACKS (UPGRADED CUTE 3D SHADING) ---------- */

const OTHER_SPECS = [
  // Pack 2: Mythic Legends
  ['unicorn', 'Unicorn', 'mythic', 'unicorn', '#ec4899', '#38bdf8', '#fde047'],
  ['octopus', 'Octopus', 'mythic', 'octopus', '#06b6d4', '#818cf8', '#f0fdfa'],
  ['dragon', 'Dragon', 'mythic', 'horns', '#10b981', '#facc15', '#064e3b'],
  ['phoenix', 'Phoenix', 'mythic', 'bird', '#f97316', '#fde047', '#dc2626'],
  ['kraken', 'Kraken', 'mythic', 'octopus', '#0d9488', '#34d399', '#ccfbf1'],
  ['griffin', 'Griffin', 'mythic', 'bird', '#d97706', '#fef3c7', '#78350f'],
  ['pegasus', 'Pegasus', 'mythic', 'unicorn', '#6366f1', '#e0e7ff', '#38bdf8'],
  ['yeti', 'Frost Yeti', 'mythic', 'bear', '#38bdf8', '#f8fafc', '#0284c7'],
  ['hydra', 'Hydra', 'mythic', 'horns', '#7c3aed', '#34d399', '#1e1b4b'],

  // Pack 3: Masked Heroes
  ['night_bat', 'Night Bat', 'heroes', 'bat', '#334155', '#facc15', '#0f172a'],
  ['web_striker', 'Web Striker', 'heroes', 'web', '#ef4444', '#ffffff', '#1d4ed8'],
  ['iron_titan', 'Iron Titan', 'heroes', 'visor', '#dc2626', '#facc15', '#38bdf8'],
  ['shield_star', 'Star Shield', 'heroes', 'star', '#2563eb', '#f8fafc', '#ef4444'],
  ['thunder_god', 'Storm Lord', 'heroes', 'wings', '#3b82f6', '#fde047', '#1e293b'],
  ['emerald_hulk', 'Titan Smash', 'heroes', 'fierce', '#16a34a', '#a855f7', '#052e16'],
  ['shadow_panther', 'Shadow Claw', 'heroes', 'cat', '#1e1b4b', '#a855f7', '#e2e8f0'],
  ['flash_bolt', 'Bolt Runner', 'heroes', 'bolt', '#dc2626', '#facc15', '#fef08a'],
  ['cyber_ninja', 'Neon Ninja', 'heroes', 'ninja', '#0f172a', '#22d3ee', '#f43f5e'],

  // Pack 4: Wild Beasts
  ['tiger', 'Tiger', 'beasts', 'cat', '#f97316', '#1e293b', '#fef3c7'],
  ['fox', 'Fox', 'beasts', 'fox', '#fb7185', '#ffffff', '#881337'],
  ['panda', 'Panda', 'beasts', 'bear', '#f8fafc', '#1e293b', '#10b981'],
  ['lion', 'Lion', 'beasts', 'crown', '#f59e0b', '#92400e', '#fef08a'],
  ['wolf', 'Alpha Wolf', 'beasts', 'fox', '#64748b', '#38bdf8', '#f8fafc'],
  ['shark', 'Cyber Shark', 'beasts', 'fierce', '#0284c7', '#e0f2fe', '#0f172a'],
  ['owl', 'Night Owl', 'beasts', 'bird', '#7c3aed', '#facc15', '#ede9fe'],
  ['koala', 'Koala', 'beasts', 'bear', '#94a3b8', '#f8fafc', '#1e293b'],
  ['cobra', 'King Cobra', 'beasts', 'horns', '#16a34a', '#facc15', '#052e16'],

  // Pack 5: Cyber Mechs
  ['cyber_bot', 'Mecha-01', 'mechs', 'visor', '#06b6d4', '#f8fafc', '#0f172a'],
  ['neon_droid', 'Neon Droid', 'mechs', 'visor', '#a855f7', '#22d3ee', '#1e1b4b'],
  ['pixel_ghost', 'Arcade Ghost', 'mechs', 'ghost', '#f43f5e', '#ffffff', '#881337'],
  ['retro_alien', '8-Bit Alien', 'mechs', 'alien', '#22c55e', '#052e16', '#bbf7d0'],
  ['laser_core', 'Laser Core', 'mechs', 'star', '#ef4444', '#fde047', '#1e293b'],
  ['turbo_helm', 'Turbo Helm', 'mechs', 'visor', '#f59e0b', '#38bdf8', '#0f172a'],
  ['quantum_ai', 'Quantum AI', 'mechs', 'gem', '#3b82f6', '#22d3ee', '#eff6ff'],
  ['cyber_skull', 'Glitch Bot', 'mechs', 'ninja', '#8b5cf6', '#f43f5e', '#0f172a'],
  ['mecha_rex', 'Mecha Rex', 'mechs', 'fierce', '#14b8a6', '#facc15', '#042f2e'],

  // Pack 6: Royal Arena
  ['golden_king', 'Arena King', 'royals', 'crown', '#f59e0b', '#fef08a', '#78350f'],
  ['crystal_queen', 'Frost Queen', 'royals', 'crown', '#38bdf8', '#f0f9ff', '#1e3a8a'],
  ['dark_knight', 'Dark Knight', 'royals', 'visor', '#475569', '#a78bfa', '#0f172a'],
  ['crimson_samurai', 'Shogun', 'royals', 'horns', '#dc2626', '#facc15', '#1c1917'],
  ['pharaoh', 'Pharaoh', 'royals', 'wings', '#eab308', '#0ea5e9', '#1e293b'],
  ['viking', 'Viking Chief', 'royals', 'horns', '#ea580c', '#e2e8f0', '#431407'],
  ['valkyrie', 'Valkyrie', 'royals', 'wings', '#ec4899', '#fef08a', '#4c0519'],
  ['jester', 'Wild Jester', 'royals', 'star', '#9333ea', '#facc15', '#f43f5e'],
  ['wizard', 'Grand Mage', 'royals', 'gem', '#4f46e5', '#38bdf8', '#fde047'],

  // Pack 7: Cosmic
  ['star_comet', 'Nova Star', 'cosmic', 'star', '#facc15', '#f97316', '#fef9c3'],
  ['astro_cadet', 'Astro Cadet', 'cosmic', 'visor', '#e2e8f0', '#38bdf8', '#0f172a'],
  ['void_reaper', 'Void Orb', 'cosmic', 'ghost', '#6d28d9', '#22d3ee', '#09090b'],
  ['solar_flare', 'Solar Flare', 'cosmic', 'bolt', '#f97316', '#fef08a', '#dc2626'],
  ['lunar_spirit', 'Lunar Spirit', 'cosmic', 'gem', '#a5b4fc', '#f8fafc', '#312e81'],
  ['nebula_cat', 'Nebula Cat', 'cosmic', 'cat', '#c026d3', '#38bdf8', '#fae8ff'],
  ['crystal_golem', 'Prism Gem', 'cosmic', 'gem', '#06b6d4', '#a78bfa', '#ecfeff'],
  ['plasma_orb', 'Plasma Core', 'cosmic', 'bolt', '#ec4899', '#38bdf8', '#1e1b4b'],
  ['galaxy_eye', 'Galaxy Eye', 'cosmic', 'alien', '#4f46e5', '#22d3ee', '#facc15'],
];

function drawCuteArchetype(arch, p, s, a) {
  switch (arch) {
    case 'bat':
      return `
        <path d="M16 26 L18 11 L26 21 L38 21 L46 11 L48 26 Z" fill="${a}" stroke="${s}" stroke-width="1.3"/>
        <ellipse cx="32" cy="36" rx="16" ry="13" fill="${a}"/>
        <polygon points="20,32 28,35 20,37" fill="${s}"/>
        <polygon points="44,32 36,35 44,37" fill="${s}"/>
        <path d="M27 43 Q32 45.5 37 43" stroke="#e2e8f0" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    case 'web':
      return `
        <path d="M32 6 V58 M8 32 H56 M14 14 L50 50 M50 14 L14 50" stroke="rgba(0,0,0,0.22)" stroke-width="1.2"/>
        <path d="M16 29 C17 22, 26 23, 29 31 C27 36, 18 37, 16 29 Z" fill="${s}" stroke="#0f172a" stroke-width="2.2"/>
        <path d="M48 29 C47 22, 38 23, 35 31 C37 36, 46 37, 48 29 Z" fill="${s}" stroke="#0f172a" stroke-width="2.2"/>`;
    case 'visor':
      return `
        <path d="M18 17 H46 L50 32 L46 47 H18 L14 32 Z" fill="${a}" opacity="0.5"/>
        <rect x="14" y="25" width="36" height="11" rx="5.5" fill="${s}" stroke="#0f172a" stroke-width="1.5"/>
        <rect x="19" y="28" width="26" height="4" rx="2" fill="${a}"/>
        <circle cx="24" cy="30" r="1.6" fill="#fff"/><circle cx="40" cy="30" r="1.6" fill="#fff"/>`;
    case 'star':
      return `
        <polygon points="32,12 37.5,24.5 51,26 41,35 43.8,48.5 32,42 20.2,48.5 23,35 13,26 26.5,24.5" fill="${s}" stroke="${a}" stroke-width="1.8" stroke-linejoin="round"/>
        ${animeEye(27.5, 32, '#0f172a', 2.8)}${animeEye(36.5, 32, '#0f172a', 2.8)}
        <path d="M29.5 37 Q32 39 34.5 37" stroke="#0f172a" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
    case 'wings':
      return `
        <path d="M8 22 L20 26 L14 34 L22 36 L14 42" stroke="${s}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M56 22 L44 26 L50 34 L42 36 L50 42" stroke="${s}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        ${animeEye(25, 33, '#0f172a', 3.6)}${animeEye(39, 33, '#0f172a', 3.6)}
        <path d="M27 42 Q32 45 37 42" stroke="${s}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
    case 'bolt':
      return `
        <polygon points="36,10 19,35 31,35 27,54 46,28 34,28" fill="${s}" stroke="#0f172a" stroke-width="1.6" stroke-linejoin="round"/>`;
    case 'ninja':
      return `
        <rect x="11" y="25" width="42" height="12" rx="6" fill="#0f172a"/>
        ${animeEye(24, 31, s, 3.6)}${animeEye(40, 31, s, 3.6)}
        <path d="M13 21 H51" stroke="${a}" stroke-width="3.2" stroke-linecap="round"/>`;
    case 'unicorn':
      return `
        <polygon points="32,7 26,24 38,24" fill="${a}" stroke="#fff" stroke-width="1.2"/>
        <ellipse cx="32" cy="37" rx="16.5" ry="13.5" fill="#fff1f2"/>
        ${animeEye(24.5, 34, '#831843', 4)}${animeEye(39.5, 34, '#831843', 4)}
        ${kawaiiBlush(39.5, 11)}
        <ellipse cx="32" cy="43" rx="7" ry="4" fill="${p}" opacity="0.25"/>
        <path d="M29 43 Q32 45.5 35 43" stroke="#9d174d" stroke-width="1.9" fill="none" stroke-linecap="round"/>`;
    case 'octopus':
      return `
        <ellipse cx="32" cy="30" rx="17" ry="15" fill="${p}"/>
        <path d="M15 41 Q15 51 22 48 Q26 53 32 49 Q38 53 42 48 Q49 51 49 41" stroke="${a}" stroke-width="4.2" fill="none" stroke-linecap="round"/>
        ${animeEye(24.5, 30, '#0f172a', 4.3)}${animeEye(39.5, 30, '#0f172a', 4.3)}
        ${kawaiiBlush(35.5, 11.5)}
        <path d="M28.5 36.5 Q32 40 35.5 36.5" stroke="#0f172a" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    case 'horns':
      return `
        <path d="M15 26 L11 11 L24 20 Z M49 26 L53 11 L40 20 Z" fill="${s}" stroke="#0f172a" stroke-width="1.3" stroke-linejoin="round"/>
        ${animeEye(24, 34, '#0f172a', 4)}${animeEye(40, 34, '#0f172a', 4)}
        <path d="M20 29 L28 31 M44 29 L36 31" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>
        <path d="M25 44 L29 41 L32 44 L35 41 L39 44" stroke="${s}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
    case 'bird':
      return `
        <path d="M12 29 L22 21 L24 33 Z M52 29 L42 21 L40 33 Z" fill="${s}"/>
        ${animeEye(24.5, 32, '#0f172a', 3.9)}${animeEye(39.5, 32, '#0f172a', 3.9)}
        <polygon points="32,45 26.5,36 37.5,36" fill="${s}" stroke="#0f172a" stroke-width="1.2"/>`;
    case 'fox':
      return `
        <polygon points="13,28 16,11 28,22" fill="${p}" stroke="${s}" stroke-width="1.3"/>
        <polygon points="51,28 48,11 36,22" fill="${p}" stroke="${s}" stroke-width="1.3"/>
        <path d="M14 35 C14 25, 50 25, 50 35 L32 51 Z" fill="${s}"/>
        ${animeEye(24.5, 34.5, '#0f172a', 3.9)}${animeEye(39.5, 34.5, '#0f172a', 3.9)}
        ${kawaiiBlush(40, 10)}
        <circle cx="32" cy="44" r="3" fill="${a}"/>`;
    case 'bear':
      return `
        <circle cx="17" cy="19" r="7.5" fill="${s}"/><circle cx="47" cy="19" r="7.5" fill="${s}"/>
        <ellipse cx="32" cy="36" rx="17" ry="14.5" fill="${p}"/>
        <ellipse cx="32" cy="41.5" rx="8.5" ry="6" fill="#ffffff"/>
        ${animeEye(23.5, 34, '#0f172a', 4)}${animeEye(40.5, 34, '#0f172a', 4)}
        ${kawaiiBlush(39.5, 12)}
        <circle cx="32" cy="39.5" r="2.7" fill="#0f172a"/>
        <path d="M29 43 Q32 45.2 35 43" stroke="#0f172a" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    case 'cat':
      return `
        <polygon points="14,28 17,12 28,22" fill="${p}" stroke="${s}" stroke-width="1.3"/>
        <polygon points="50,28 47,12 36,22" fill="${p}" stroke="${s}" stroke-width="1.3"/>
        ${animeEye(24, 34, '#0f172a', 4.1)}${animeEye(40, 34, '#0f172a', 4.1)}
        ${kawaiiBlush(40, 12)}
        <path d="M28 41.5 Q30 44 32 41.5 Q34 44 36 41.5" stroke="#0f172a" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    case 'crown':
      return `
        <polygon points="16,25 19,11 27,19 32,9 37,19 45,11 48,25" fill="${s}" stroke="#0f172a" stroke-width="1.3" stroke-linejoin="round"/>
        ${animeEye(24.5, 36, '#0f172a', 4)}${animeEye(39.5, 36, '#0f172a', 4)}
        ${kawaiiBlush(41.5, 11.5)}
        <path d="M28 44 Q32 47 36 44" stroke="#0f172a" stroke-width="2.1" fill="none" stroke-linecap="round"/>`;
    case 'ghost':
      return `
        <path d="M16 49 V30 A16 16 0 0 1 48 30 V49 L42 44 L36 49 L32 44 L28 49 L22 44 Z" fill="${s}"/>
        ${animeEye(25, 31, '#0f172a', 4)}${animeEye(39, 31, '#0f172a', 4)}
        ${kawaiiBlush(36.5, 10.5)}`;
    case 'alien':
      return `
        <line x1="23" y1="18" x2="18" y2="10" stroke="${s}" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="18" cy="10" r="2.8" fill="${a}"/>
        <line x1="41" y1="18" x2="46" y2="10" stroke="${s}" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="46" cy="10" r="2.8" fill="${a}"/>
        ${animeEye(24, 34, '#0f172a', 4.6)}${animeEye(40, 34, '#0f172a', 4.6)}
        <path d="M28 43 Q32 46 36 43" stroke="#0f172a" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    case 'gem':
      return `
        <polygon points="32,10 50,28 32,54 14,28" fill="${s}" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>
        <polygon points="32,10 41,28 32,54 23,28" fill="${p}" opacity="0.5"/>
        <circle cx="32" cy="28" r="4.5" fill="#fff" opacity="0.85"/>`;
    case 'fierce':
    default:
      return `
        ${animeEye(24, 33, '#0f172a', 4.1)}${animeEye(40, 33, '#0f172a', 4.1)}
        <path d="M18 27 L28 30 M46 27 L36 30" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M23 43 Q32 47 41 43" stroke="${s}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  }
}

export const MASCOTS = {};

for (const ch of KAWAII_ANIME_CHARS) {
  MASCOTS[ch.id] = {
    id: ch.id,
    name: ch.name,
    code: ch.name.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'QA',
    pack: ch.pack,
    primary: ch.primary,
    secondary: ch.secondary,
    renderSvg: (uid) => ch.draw(uid),
  };
}

for (const [id, name, pack, arch, primary, secondary, accent] of OTHER_SPECS) {
  MASCOTS[id] = {
    id,
    name,
    code: name.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'QA',
    pack,
    primary,
    secondary,
    accent,
    renderSvg: (uid) => `
      <defs>
        <radialGradient id="g-${uid}" cx="32%" cy="24%" r="76%">
          <stop offset="0%" stop-color="${primary}" stop-opacity="1"/>
          <stop offset="68%" stop-color="${primary}" stop-opacity="0.9"/>
          <stop offset="100%" stop-color="#090d1f" stop-opacity="1"/>
        </radialGradient>
        <linearGradient id="gl-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.48"/>
          <stop offset="55%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#g-${uid})" stroke="${secondary}" stroke-width="2.2"/>
      <ellipse cx="32" cy="17" rx="20" ry="10" fill="url(#gl-${uid})"/>
      ${drawCuteArchetype(arch, primary, secondary, accent)}
    `,
  };
}

export const MASCOT_LIST = Object.values(MASCOTS);

export function getMascotsByPack(packId) {
  return MASCOT_LIST.filter((m) => m.pack === packId);
}

export function getMascot(id) {
  return MASCOTS[id] || MASCOTS.sakura_chan;
}

let uidSeq = 0;

export function renderMascotHTML(mascotId, { size = 48, skinId = 'classic', className = '' } = {}) {
  const m = getMascot(mascotId);
  const uid = `m${++uidSeq}`;
  let filter = 'drop-shadow(0 4px 8px rgba(0,0,0,0.45))';
  if (skinId === 'neon') filter = `drop-shadow(0 0 8px ${m.primary}) drop-shadow(0 0 14px ${m.secondary})`;
  else if (skinId === 'golden') filter = 'drop-shadow(0 0 10px rgba(250,204,21,0.85)) saturate(1.25)';
  else if (skinId === 'prism') filter = 'drop-shadow(0 0 10px rgba(34,211,238,0.85)) hue-rotate(16deg) saturate(1.25)';

  return `<svg class="mascot-svg ${className}" width="${size}" height="${size}" viewBox="0 0 64 64" style="filter:${filter};flex-shrink:0;" aria-label="${m.name}" role="img">${m.renderSvg(uid)}</svg>`;
}
