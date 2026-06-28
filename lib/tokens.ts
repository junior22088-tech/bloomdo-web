export const C = {
  cream: '#FAF6F0', sand: '#F0E8DC', fog: '#E8E2DA',
  rose: '#E8A598', roseSoft: '#F2C4BB', peach: '#F5C9A0',
  sage: '#A8C5A0', mint: '#B8D4C8', moss: '#7FA88A',
  lavender: '#C4B4D4', sky: '#B4C8DC',
  ink: '#3D3530', muted: '#8A7E78', ghost: '#B5ADA8',
  error: '#D4957A', white: '#FFFFFF',
} as const;

export const fn = {
  display: "'Fraunces', Georgia, serif",
  body: "'Bricolage Grotesque', system-ui, sans-serif",
  mono: "'Geist Mono', monospace",
} as const;

export const THRESHOLDS = { sprout: 20, budding: 50, blooming: 100, bloomed: 200 };
export const MAX_TASKS = 20;
export const NOW_LIMIT = 3;

export type Category = 'trabalho' | 'pessoal' | 'saude' | 'criativo';

export const CATEGORIES: Record<Category, { label: string; emoji: string }> = {
  trabalho: { label: 'Trabalho', emoji: '💼' },
  pessoal:  { label: 'Pessoal',  emoji: '🏠' },
  saude:    { label: 'Saúde',    emoji: '💚' },
  criativo: { label: 'Criativo', emoji: '🎨' },
};

export const PLANT_EMOJIS: Record<string, string> = {
  seed: '🫘', sprout: '🌱', budding: '🌷', blooming: '🌸', bloomed: '🌺',
};

export const PLANT_NAMES: Record<Category, string> = {
  trabalho: 'Orquídea', pessoal: 'Feto', saude: 'Brotinho', criativo: 'Faísca',
};

export function getPlantState(total: number): string {
  if (total >= 200) return 'bloomed';
  if (total >= 100) return 'blooming';
  if (total >= 50) return 'budding';
  if (total >= 20) return 'sprout';
  return 'seed';
}

export function calcReward(base = 15): number {
  return base + (Date.now() % 11);
}
