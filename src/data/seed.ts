import { SareeDesign } from '../types';

export const INITIAL_HERO_IMAGE = '/assets/aistudio/saree_base.jpeg';

// Starter presets share the same real base mannequin drape so Colour Studio recolours cleanly from source.
export const STARTER_DESIGNS: SareeDesign[] = [
  {
    id: 'des-maroon-01',
    title: 'Karnataka Temple Border Lotus Silk Saree',
    prompt: 'Deep wine-maroon silk saree with golden lotus motifs, Karnataka-inspired temple border, intricate pallu, fine zari weaving, traditional festive appearance.',
    originalImageUrl: INITIAL_HERO_IMAGE,
    currentImageUrl: INITIAL_HERO_IMAGE,
    currentColor: {
      name: 'Wine',
      hex: '#722F37',
    },
    fabric: 'Mysore Silk',
    motifs: ['Lotus (Kamala)', 'Temple Border'],
    borderStyle: 'Temple Border (Mokkulu)',
    palluStyle: 'Zari Pallu with Lotus Medallions',
    region: 'Karnataka',
    occasion: 'Festive & Wedding',
    authenticityScore: 0,
    explanation: 'Starter sample design. Use Colour Studio to explore shades and border styles directly on the saree drape.',
    isFavorite: true,
    createdAt: '2026-10-20T10:30:00Z',
    variations: [],
  },
];
