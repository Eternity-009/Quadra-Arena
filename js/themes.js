/**
 * QUADRA ARENA — Extensible Theme Engine
 * Ships with 6 curated dark-premium themes and supports runtime theme registration
 * without rewriting any game components.
 */

const BUILTIN_THEMES = {
  midnight_royale: {
    id: 'midnight_royale',
    name: 'Midnight Royale',
    tagline: 'Deep navy, neon violet & electric cyan',
    swatches: ['#070b1a', '#8b5cf6', '#06b6d4'],
    vars: {
      '--bg-base': '#070b1a',
      '--bg-elevated': '#0f162e',
      '--bg-surface': 'rgba(18, 26, 54, 0.78)',
      '--bg-surface-strong': 'rgba(22, 32, 66, 0.94)',
      '--bg-glass': 'rgba(255, 255, 255, 0.04)',
      '--border-subtle': 'rgba(148, 163, 184, 0.14)',
      '--border-accent': 'rgba(139, 92, 246, 0.42)',
      '--text-primary': '#f8fafc',
      '--text-secondary': '#94a3b8',
      '--text-muted': '#64748b',
      '--accent-primary': '#8b5cf6',
      '--accent-primary-soft': 'rgba(139, 92, 246, 0.18)',
      '--accent-secondary': '#06b6d4',
      '--accent-secondary-soft': 'rgba(6, 182, 212, 0.18)',
      '--accent-tertiary': '#14b8a6',
      '--accent-danger': '#f43f5e',
      '--accent-gold': '#f59e0b',
      '--p1-color': '#a78bfa',
      '--p1-bg': 'rgba(139, 92, 246, 0.18)',
      '--p2-color': '#22d3ee',
      '--p2-bg': 'rgba(6, 182, 212, 0.18)',
      '--ambient-1': 'rgba(139, 92, 246, 0.16)',
      '--ambient-2': 'rgba(6, 182, 212, 0.14)',
      '--meta-theme': '#070b1a',
    },
  },
  imperial_blue: {
    id: 'imperial_blue',
    name: 'Imperial Blue',
    tagline: 'Sapphire steel, cobalt & sovereign gold',
    swatches: ['#061026', '#3b82f6', '#eab308'],
    vars: {
      '--bg-base': '#061026',
      '--bg-elevated': '#0c1c3d',
      '--bg-surface': 'rgba(14, 30, 64, 0.8)',
      '--bg-surface-strong': 'rgba(18, 38, 80, 0.94)',
      '--bg-glass': 'rgba(255, 255, 255, 0.045)',
      '--border-subtle': 'rgba(147, 197, 253, 0.16)',
      '--border-accent': 'rgba(59, 130, 246, 0.48)',
      '--text-primary': '#f8fafc',
      '--text-secondary': '#93c5fd',
      '--text-muted': '#6082b6',
      '--accent-primary': '#3b82f6',
      '--accent-primary-soft': 'rgba(59, 130, 246, 0.2)',
      '--accent-secondary': '#eab308',
      '--accent-secondary-soft': 'rgba(234, 179, 8, 0.18)',
      '--accent-tertiary': '#38bdf8',
      '--accent-danger': '#fb7185',
      '--accent-gold': '#facc15',
      '--p1-color': '#60a5fa',
      '--p1-bg': 'rgba(59, 130, 246, 0.2)',
      '--p2-color': '#facc15',
      '--p2-bg': 'rgba(234, 179, 8, 0.18)',
      '--ambient-1': 'rgba(59, 130, 246, 0.18)',
      '--ambient-2': 'rgba(234, 179, 8, 0.12)',
      '--meta-theme': '#061026',
    },
  },
  emerald_arena: {
    id: 'emerald_arena',
    name: 'Emerald Arena',
    tagline: 'Stadium obsidian, vivid emerald & lime',
    swatches: ['#051411', '#10b981', '#84cc16'],
    vars: {
      '--bg-base': '#051411',
      '--bg-elevated': '#0a221d',
      '--bg-surface': 'rgba(12, 38, 32, 0.8)',
      '--bg-surface-strong': 'rgba(15, 48, 41, 0.94)',
      '--bg-glass': 'rgba(255, 255, 255, 0.04)',
      '--border-subtle': 'rgba(110, 231, 183, 0.14)',
      '--border-accent': 'rgba(16, 185, 129, 0.45)',
      '--text-primary': '#f0fdf4',
      '--text-secondary': '#86efac',
      '--text-muted': '#4d8b74',
      '--accent-primary': '#10b981',
      '--accent-primary-soft': 'rgba(16, 185, 129, 0.2)',
      '--accent-secondary': '#84cc16',
      '--accent-secondary-soft': 'rgba(132, 204, 22, 0.18)',
      '--accent-tertiary': '#2dd4bf',
      '--accent-danger': '#f43f5e',
      '--accent-gold': '#fbbf24',
      '--p1-color': '#34d399',
      '--p1-bg': 'rgba(16, 185, 129, 0.2)',
      '--p2-color': '#a3e635',
      '--p2-bg': 'rgba(132, 204, 22, 0.18)',
      '--ambient-1': 'rgba(16, 185, 129, 0.17)',
      '--ambient-2': 'rgba(132, 204, 22, 0.11)',
      '--meta-theme': '#051411',
    },
  },
  sunset_inferno: {
    id: 'sunset_inferno',
    name: 'Sunset Inferno',
    tagline: 'Volcanic dusk, ember orange & crimson',
    swatches: ['#160912', '#f97316', '#f43f5e'],
    vars: {
      '--bg-base': '#160912',
      '--bg-elevated': '#25101e',
      '--bg-surface': 'rgba(42, 18, 34, 0.8)',
      '--bg-surface-strong': 'rgba(54, 23, 44, 0.94)',
      '--bg-glass': 'rgba(255, 255, 255, 0.04)',
      '--border-subtle': 'rgba(253, 186, 116, 0.15)',
      '--border-accent': 'rgba(249, 115, 22, 0.46)',
      '--text-primary': '#fff7ed',
      '--text-secondary': '#fdba74',
      '--text-muted': '#9c687c',
      '--accent-primary': '#f97316',
      '--accent-primary-soft': 'rgba(249, 115, 22, 0.2)',
      '--accent-secondary': '#f43f5e',
      '--accent-secondary-soft': 'rgba(244, 63, 94, 0.2)',
      '--accent-tertiary': '#fbbf24',
      '--accent-danger': '#ef4444',
      '--accent-gold': '#fde047',
      '--p1-color': '#fb923c',
      '--p1-bg': 'rgba(249, 115, 22, 0.2)',
      '--p2-color': '#fb7185',
      '--p2-bg': 'rgba(244, 63, 94, 0.2)',
      '--ambient-1': 'rgba(249, 115, 22, 0.16)',
      '--ambient-2': 'rgba(244, 63, 94, 0.14)',
      '--meta-theme': '#160912',
    },
  },
  arctic_crystal: {
    id: 'arctic_crystal',
    name: 'Arctic Crystal',
    tagline: 'Glacier slate, ice cyan & aurora teal',
    swatches: ['#07131c', '#38bdf8', '#2dd4bf'],
    vars: {
      '--bg-base': '#07131c',
      '--bg-elevated': '#0d202e',
      '--bg-surface': 'rgba(15, 35, 50, 0.8)',
      '--bg-surface-strong': 'rgba(20, 46, 66, 0.94)',
      '--bg-glass': 'rgba(224, 242, 254, 0.05)',
      '--border-subtle': 'rgba(186, 230, 253, 0.16)',
      '--border-accent': 'rgba(56, 189, 248, 0.45)',
      '--text-primary': '#f0f9ff',
      '--text-secondary': '#bae6fd',
      '--text-muted': '#648da8',
      '--accent-primary': '#38bdf8',
      '--accent-primary-soft': 'rgba(56, 189, 248, 0.2)',
      '--accent-secondary': '#2dd4bf',
      '--accent-secondary-soft': 'rgba(45, 212, 191, 0.18)',
      '--accent-tertiary': '#818cf8',
      '--accent-danger': '#fb7185',
      '--accent-gold': '#fcd34d',
      '--p1-color': '#7dd3fc',
      '--p1-bg': 'rgba(56, 189, 248, 0.2)',
      '--p2-color': '#5eead4',
      '--p2-bg': 'rgba(45, 212, 191, 0.2)',
      '--ambient-1': 'rgba(56, 189, 248, 0.16)',
      '--ambient-2': 'rgba(45, 212, 191, 0.14)',
      '--meta-theme': '#07131c',
    },
  },
  candy_nebula: {
    id: 'candy_nebula',
    name: 'Candy Nebula',
    tagline: 'Cosmic plum, magenta pulse & starlight mint',
    swatches: ['#140a21', '#ec4899', '#22d3ee'],
    vars: {
      '--bg-base': '#140a21',
      '--bg-elevated': '#211136',
      '--bg-surface': 'rgba(38, 19, 64, 0.8)',
      '--bg-surface-strong': 'rgba(48, 25, 80, 0.94)',
      '--bg-glass': 'rgba(255, 255, 255, 0.05)',
      '--border-subtle': 'rgba(244, 114, 182, 0.16)',
      '--border-accent': 'rgba(236, 72, 153, 0.48)',
      '--text-primary': '#fdf4ff',
      '--text-secondary': '#f0abfc',
      '--text-muted': '#9672ad',
      '--accent-primary': '#ec4899',
      '--accent-primary-soft': 'rgba(236, 72, 153, 0.2)',
      '--accent-secondary': '#22d3ee',
      '--accent-secondary-soft': 'rgba(34, 211, 238, 0.18)',
      '--accent-tertiary': '#c084fc',
      '--accent-danger': '#fb7185',
      '--accent-gold': '#fde047',
      '--p1-color': '#f472b6',
      '--p1-bg': 'rgba(236, 72, 153, 0.22)',
      '--p2-color': '#67e8f9',
      '--p2-bg': 'rgba(34, 211, 238, 0.2)',
      '--ambient-1': 'rgba(236, 72, 153, 0.18)',
      '--ambient-2': 'rgba(34, 211, 238, 0.14)',
      '--meta-theme': '#140a21',
    },
  },
  neon_brick_glow: {
    id: 'neon_brick_glow',
    name: 'Neon Brick Glow',
    tagline: 'Midnight brick wall, neon purple grid & laser gold',
    swatches: ['#0a071a', '#a855f7', '#38bdf8'],
    vars: {
      '--bg-base': '#070616',
      '--bg-elevated': '#100c26',
      '--bg-surface': 'rgba(16, 12, 38, 0.84)',
      '--bg-surface-strong': 'rgba(13, 10, 32, 0.96)',
      '--bg-glass': 'rgba(168, 85, 247, 0.06)',
      '--border-subtle': 'rgba(168, 85, 247, 0.28)',
      '--border-accent': 'rgba(192, 132, 252, 0.72)',
      '--text-primary': '#f8fafc',
      '--text-secondary': '#c4b5fd',
      '--text-muted': '#7c6aa6',
      '--accent-primary': '#a855f7',
      '--accent-primary-soft': 'rgba(168, 85, 247, 0.24)',
      '--accent-secondary': '#38bdf8',
      '--accent-secondary-soft': 'rgba(56, 189, 248, 0.22)',
      '--accent-tertiary': '#f43f5e',
      '--accent-danger': '#ff3b5c',
      '--accent-gold': '#fde047',
      '--p1-color': '#38bdf8',
      '--p1-bg': 'rgba(56, 189, 248, 0.12)',
      '--p2-color': '#ff3b5c',
      '--p2-bg': 'rgba(255, 59, 92, 0.12)',
      '--ambient-1': 'rgba(168, 85, 247, 0.24)',
      '--ambient-2': 'rgba(56, 189, 248, 0.18)',
      '--meta-theme': '#070616',
    },
  },
};

export class ThemeEngine {
  constructor() {
    this.registry = new Map(Object.entries(BUILTIN_THEMES));
    this.activeThemeId = 'midnight_royale';
    this.listeners = new Set();
  }

  /**
   * Register a custom theme at runtime without rewriting game components.
   */
  registerTheme(themeDef) {
    if (!themeDef || !themeDef.id || !themeDef.vars) {
      throw new Error('Theme definition must include id and vars.');
    }
    this.registry.set(themeDef.id, themeDef);
    return themeDef;
  }

  getThemes() {
    return Array.from(this.registry.values());
  }

  getTheme(id) {
    return this.registry.get(id) || this.registry.get('midnight_royale');
  }

  getActiveTheme() {
    return this.getTheme(this.activeThemeId);
  }

  applyTheme(themeId) {
    const theme = this.getTheme(themeId);
    this.activeThemeId = theme.id;

    if (typeof document !== 'undefined' && document.documentElement) {
      const root = document.documentElement;
      for (const [prop, val] of Object.entries(theme.vars)) {
        root.style.setProperty(prop, val);
      }
      root.dataset.theme = theme.id;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta && theme.vars['--meta-theme']) {
        meta.setAttribute('content', theme.vars['--meta-theme']);
      }
    }

    this.listeners.forEach((fn) => fn(theme));
    return theme;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}

export const themeEngine = new ThemeEngine();
