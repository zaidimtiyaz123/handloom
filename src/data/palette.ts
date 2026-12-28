import { ColorPreset } from '../types';

export const COLOR_PRESETS: ColorPreset[] = [
  { name: 'Maroon', hex: '#7A1F2B', textColor: '#FFFFFF' },
  { name: 'Wine', hex: '#722F37', textColor: '#FFFFFF' },
  { name: 'Red', hex: '#D32030', textColor: '#FFFFFF' },
  { name: 'Royal Blue', hex: '#1F4FBF', textColor: '#FFFFFF' },
  { name: 'Navy Blue', hex: '#1B2A5C', textColor: '#FFFFFF' },
  { name: 'Emerald Green', hex: '#1F6B45', textColor: '#FFFFFF' },
  { name: 'Bottle Green', hex: '#0F4D2E', textColor: '#FFFFFF' },
  { name: 'Purple', hex: '#5B2A86', textColor: '#FFFFFF' },
  { name: 'Pink', hex: '#F08CB4', textColor: '#2B1A14' },
  { name: 'Mustard', hex: '#D9A520', textColor: '#2B1A14' },
  { name: 'Black', hex: '#1C1C1C', textColor: '#FFFFFF' },
  { name: 'Cream', hex: '#F1E4CE', textColor: '#2B1A14' },
];

export interface TraditionalPairing {
  bodyColor: string;
  bodyHex: string;
  borderPalluColor: string;
  borderPalluHex: string;
  name: string;
  occasion: string;
  culturalNote: string;
}

export const TRADITIONAL_PAIRINGS: TraditionalPairing[] = [
  {
    name: 'Kanjeevaram Classic',
    bodyColor: 'Emerald Green',
    bodyHex: '#1F6B45',
    borderPalluColor: 'Wine Red',
    borderPalluHex: '#722F37',
    occasion: 'Muhurtham & Weddings',
    culturalNote: 'Symbolises prosperity, life fertility and royal auspiciousness.'
  },
  {
    name: 'Mysore Rajadhiraja',
    bodyColor: 'Royal Blue',
    bodyHex: '#1F4FBF',
    borderPalluColor: 'Maroon Zari',
    borderPalluHex: '#7A1F2B',
    occasion: 'Navaratri & Royal Festivals',
    culturalNote: 'Dignified royal duo worn during Mysore Dasara court festivities.'
  },
  {
    name: 'Haldi Sandhya',
    bodyColor: 'Mustard Yellow',
    bodyHex: '#D9A520',
    borderPalluColor: 'Ruby Red',
    borderPalluHex: '#D32030',
    occasion: 'Haldi & Dawn Puja',
    culturalNote: 'Celebrates turmeric warmth and purifying sun energy.'
  },
  {
    name: 'Ganga-Jamuna Ilkal',
    bodyColor: 'Wine',
    bodyHex: '#722F37',
    borderPalluColor: 'Bottle Green',
    borderPalluHex: '#0F4D2E',
    occasion: 'Traditional Gatherings',
    culturalNote: 'Northern Karnataka temple aesthetic with contrast borders.'
  },
  {
    name: 'Shankha Shweta',
    bodyColor: 'Cream',
    bodyHex: '#F1E4CE',
    borderPalluColor: 'Temple Red',
    borderPalluHex: '#7A1F2B',
    occasion: 'Temple Darshan & Ceremonies',
    culturalNote: 'Pure raw silk ground with sacred vermilion contrast.'
  }
];
