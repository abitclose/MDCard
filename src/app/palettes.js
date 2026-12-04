const PALETTES = [
    // ══ 暗色调调色板 (0-4) ════════════════════════════════════════════════════
    { id: 'monochrome', bg: '#1A1A1A', head: '#F5F5F5', body: '#B0B0B0' },
    { id: 'night-read', bg: '#0b121f', head: '#fdf3d1', body: '#b8a88a' },
    { id: 'bamboo', bg: '#071712', head: '#f8f2ea', body: '#89bfb0' },
    { id: 'ink-wash', bg: '#181412', head: '#f2e9d8', body: '#b4a494' },
    { id: 'amber', bg: '#3a2008', head: '#fef0c5', body: '#cfa050' },

    // ══ 亮色调调色板 (5-9) ════════════════════════════════════════════════════
    { id: 'newsprint', bg: '#faf7f0', head: '#1A1A1A', body: '#666666' },
    { id: 'rice-paper', bg: '#faf5ed', head: '#3a2818', body: '#261c12' },
    { id: 'new-bamboo', bg: '#e4f4ef', head: '#071712', body: '#13241d' },
    { id: 'clear-sky', bg: '#eef4ff', head: '#162e6e', body: '#1a2844' },
    { id: 'cherry-pink', bg: '#fdf1f3', head: '#5c162e', body: '#421425' },
];

export const DEFAULT_PALETTE_IDX = 5;

/**
 * Return the stable semantic English id for a palette index, falling back to
 * the default palette when out of range.
 * @param {number} idx
 * @returns {string}
 */
export function getPaletteId(idx) {
    return PALETTES[idx]?.id || PALETTES[DEFAULT_PALETTE_IDX].id;
}

/**
 * Resolve a palette index from either a numeric index (0-9) or a semantic
 * English palette id (case-insensitive). Returns -1 if not found.
 * @param {string | number | null | undefined} val
 * @returns {number}
 */
export function findPaletteIndex(val) {
    if (val === null || val === undefined || val === '') return -1;
    const s = String(val).trim().toLowerCase();
    if (!s) return -1;
    if (/^\d+$/.test(s)) {
        const n = Number(s);
        return n >= 0 && n < PALETTES.length ? n : -1;
    }
    return PALETTES.findIndex(p => p.id === s);
}

export default PALETTES;
