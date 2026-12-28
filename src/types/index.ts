export type BorderSize = 'original' | 'small' | 'medium' | 'large';
export type BorderPattern = 'temple-teeth' | 'chikki-paras' | 'peacock' | 'lotus' | 'paisley';
export type MetallicFinish = 'gold-24k' | 'antique-gold' | 'silver' | 'copper';
export type ComparisonInspectionMode = 'off' | 'split-slider' | 'side-by-side';

export interface BorderConfig {
  size: BorderSize;
  pattern: BorderPattern;
  metallicFinish: MetallicFinish;
  contrastClothHex?: string;
}

export interface SareeDesign {
  id: string;
  title: string;
  prompt: string;
  originalImageUrl: string;
  currentImageUrl: string;
  currentColor: {
    name: string;
    hex: string;
  };
  fabric: string;
  motifs: string[];
  borderStyle: string;
  borderConfig?: BorderConfig;
  palluStyle: string;
  region: string;
  occasion: string;
  authenticityScore: number;
  explanation?: string;
  isFavorite?: boolean;
  createdAt: string;
  variations: ColorVariation[];
}

export interface ColorVariation {
  id: string;
  colorName: string;
  colorHex: string;
  imageUrl: string;
  timestamp: string;
  parameters: {
    tolerance: number;
    intensity: number;
    brightness: number;
    preserveGold: boolean;
    borderConfig?: BorderConfig;
  };
}

export interface ColorPreset {
  name: string;
  hex: string;
  textColor?: string;
}

export interface TraditionalMotif {
  id: string;
  name: string;
  kannadaName?: string;
  hindiName?: string;
  category: string;
  description: string;
  culturalNote: string;
  symbolism: string;
  tags: string[];
  svgPath: string;
}

export interface Artisan {
  id: string;
  name: string;
  region: string;
  state: string;
  specialization: string;
  experienceYears: number;
  cooperative: string;
  bio: string;
  rating: number;
  awards: string[];
  avatarUrl: string;
  productsCount: number;
}

export interface MarketplaceProduct {
  id: string;
  code: string;
  name: string;
  fabric: string;
  weave: string;
  priceInr: number;
  artisanId: string;
  artisanName: string;
  region: string;
  imageUrl: string;
  available: boolean;
  customizable: boolean;
  description: string;
  registeredDate: string;
  qrVerified: boolean;
  colorHex?: string;
  colorName?: string;
  motifs?: string[];
}

export interface Order {
  id: string;
  productId: string;
  productName: string;
  artisanName: string;
  customerName: string;
  customerEmail: string;
  priceInr: number;
  status: 'Placed' | 'Design Approved' | 'Weaving' | 'Finishing' | 'Shipped';
  orderDate: string;
  estimatedDelivery: string;
  colorChosen: string;
  customNotes?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'Weaver' | 'Designer' | 'Customer' | 'Cooperative' | 'Admin';
  region?: string;
  avatarUrl?: string;
}

export interface LoginLog {
  id: string;
  userId: string;
  userName: string;
  email: string;
  role: string;
  timestamp: string;
  userAgent: string;
  ipAddress: string;
}

export interface SearchLog {
  id: string;
  userId: string;
  userName: string;
  query: string;
  timestamp: string;
  resultsCount: number;
}

export interface EvaluationMetric {
  date: string;
  generationsCount: number;
  successCount: number;
  failureCount: number;
  averageLatencyMs: number;
  recolourLatencyMs: number;
  userRating: number;
}

export interface CommissionDeal {
  id: string;
  clientName: string;
  clientEmail: string;
  artisanId: string;
  artisanName: string;
  artisanRegion: string;
  artisanAvatar?: string;
  sareeTitle: string;
  occasion: string;
  weaveCluster: string;
  fabricGrade: string;
  primaryHex: string;
  primaryColorName: string;
  borderHex?: string;
  palluHex?: string;
  zariType: string;
  dealAmountInr: number;
  platformCommissionRate: number; // e.g. 10 (%)
  platformCommissionEarned: number; // e.g. 4500
  artisanPayout: number; // e.g. 38250
  welfareContribution: number; // e.g. 2250
  status: 'In Discussion' | 'Proof Ready' | 'Deal Approved' | 'Loom Setup' | 'Weaving Active' | 'Payout Settled';
  clientNotes: string;
  designerNotes?: string;
  proofImageUrl?: string;
  deliveryDate: string;
  createdAt: string;
  updatedAt: string;
  paymentRef?: string;
  payoutRef?: string;
}

export interface AdminCommissionSummary {
  totalGmvInr: number;
  totalPlatformCommissionInr: number;
  totalArtisanPayoutsInr: number;
  totalWelfareFundInr: number;
  totalDealsCount: number;
  settledDealsCount: number;
  activeCommissionRatePercent: number;
}
