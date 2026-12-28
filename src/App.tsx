import React, { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { PromptBuilder } from './components/PromptBuilder';
import { ImageViewer } from './components/ImageViewer';
import { ColourStudio } from './components/ColourStudio';
import { GalleryStrip } from './components/GalleryStrip';
import { SameDesignColorStrip } from './components/SameDesignColorStrip';
import { GalleryView } from './components/GalleryView';
import { MotifsView } from './components/MotifsView';
import { MarketplaceView } from './components/MarketplaceView';
import { ProductVerificationView } from './components/ProductVerificationView';
import { EvaluationDashboard } from './components/EvaluationDashboard';
import { ArtisansView } from './components/ArtisansView';
import { AboutView } from './components/AboutView';
import { ClientDesignerHub } from './components/ClientDesignerHub';
import { CompareView } from './components/CompareView';
import { CostEstimatorView } from './components/CostEstimatorView';
import { PolicyPagesView, PolicyPageId } from './components/PolicyPagesView';
import { MaskEditorModal } from './components/MaskEditorModal';
import { PatternTilingModal } from './components/PatternTilingModal';
import { GarmentPreviewModal } from './components/GarmentPreviewModal';
import { DesignDetailModal } from './components/DesignDetailModal';
import { AuthModal } from './components/AuthModal';
import { AdminDashboard } from './components/AdminDashboard';
import { OnboardingModal } from './components/OnboardingModal';

import { BorderConfig, ComparisonInspectionMode, SareeDesign, TraditionalMotif, User } from './types';
import { STARTER_DESIGNS } from './data/seed';
import { StorageRepo } from './services/storage';
import { DEFAULT_BORDER_CONFIG, recolourSaree, downloadImageAsFormat } from './services/colourEngine';
import { ApiService, GenerationUsage } from './services/api';
import { exportDesignSheetPdf } from './services/pdf';
import { Language } from './i18n/translations';
import { checkImageUrlValidAndNotBlack } from './components/SareeImage';

const ACTIVE_STATE_KEY = 'handloom_active_state_v2';

const TAB_TO_PATH: Record<string, string> = {
  home: '/',
  gallery: '/gallery',
  'colour-studio': '/colour-studio',
  compare: '/compare',
  'client-designer': '/client-designer',
  marketplace: '/marketplace',
  motifs: '/motifs',
  verification: '/verify',
  evaluation: '/analytics',
  artisans: '/artisans',
  'cost-estimator': '/cost-estimator',
  about: '/about',
  charter: '/charter',
  'fair-trade': '/fair-trade',
  'silk-mark': '/silk-mark',
  privacy: '/privacy',
  admin: '/admin',
};

const PATH_TO_TAB: Record<string, string> = Object.entries(TAB_TO_PATH).reduce(
  (acc, [tab, path]) => {
    acc[path] = tab;
    return acc;
  },
  {} as Record<string, string>
);

const POLICY_TABS = new Set<string>(['charter', 'fair-trade', 'silk-mark', 'privacy']);

function resolveRouteFromLocation(): { tab: string; verifyCode?: string } {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const codeParam = params.get('verify') || params.get('code') || undefined;
  if (codeParam) {
    return { tab: 'verification', verifyCode: codeParam.toUpperCase() };
  }
  const tab = PATH_TO_TAB[pathname] || 'home';
  return { tab };
}

function isValidImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  // Reject tiny/blank stub data URLs
  if (trimmed.startsWith('data:image/') && trimmed.length < 200) return false;
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('blob:')
  );
}

function verifyImageLoads(url: string): Promise<boolean> {
  return checkImageUrlValidAndNotBlack(url);
}

function stableBorderKey(cfg?: BorderConfig): string {
  const effective = cfg || DEFAULT_BORDER_CONFIG;
  return JSON.stringify({
    size: effective.size,
    pattern: effective.pattern,
    metallicFinish: effective.metallicFinish,
    contrastClothHex: (effective.contrastClothHex || '').toLowerCase(),
  });
}

export default function App() {
  // Navigation & Theme State (real URL routing)
  const initialRoute = resolveRouteFromLocation();
  const [activeTab, setActiveTab] = useState<string>(initialRoute.tab === 'admin' ? 'home' : initialRoute.tab);
  const [lang, setLang] = useState<Language>('en');
  const [isDark, setIsDark] = useState<boolean>(false);
  // Start strictly logged OUT — no pre-authenticated mock user
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Designs & Active Viewer State
  const [designs, setDesigns] = useState<SareeDesign[]>(STARTER_DESIGNS);
  const [currentDesign, setCurrentDesign] = useState<SareeDesign>(STARTER_DESIGNS[0]);
  const [displayImageUrl, setDisplayImageUrl] = useState<string>(STARTER_DESIGNS[0].originalImageUrl);
  const [isRecoloured, setIsRecoloured] = useState<boolean>(false);
  const [isProcessingColour, setIsProcessingColour] = useState<boolean>(false);
  const [lastProcessingTimeMs, setLastProcessingTimeMs] = useState<number | null>(null);

  // Colour Studio Parameters
  const [activeColorHex, setActiveColorHex] = useState<string>(STARTER_DESIGNS[0].currentColor.hex);
  const [activeColorName, setActiveColorName] = useState<string>(STARTER_DESIGNS[0].currentColor.name);
  const [tolerance, setTolerance] = useState<number>(45);
  const [intensity, setIntensity] = useState<number>(85);
  const [brightness, setBrightness] = useState<number>(0);
  const [preserveGold, setPreserveGold] = useState<boolean>(true);
  const [colourMode, setColourMode] = useState<'single' | 'body-border-pallu'>('single');
  const [borderHex, setBorderHex] = useState<string>('#7A1F2B');
  const [palluHex, setPalluHex] = useState<string>('#722F37');
  const [customMask, setCustomMask] = useState<Uint8Array | null>(null);
  const [borderConfig, setBorderConfig] = useState<BorderConfig>(DEFAULT_BORDER_CONFIG);
  const [inspectionMode, setInspectionMode] = useState<ComparisonInspectionMode>('off');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Generation State
  const [prompt, setPrompt] = useState<string>(STARTER_DESIGNS[0].prompt);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generationStep, setGenerationStep] = useState<number>(0);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [generationRefCodes, setGenerationRefCodes] = useState<string[]>([]);
  const [lastGeneratedProvider, setLastGeneratedProvider] = useState<string | null>(null);
  const [generationNotice, setGenerationNotice] = useState<string | null>(null);
  const [generationUsage, setGenerationUsage] = useState<GenerationUsage | null>(null);
  const [configNotice, setConfigNotice] = useState<string | null>(null);

  // Modals
  const [isMaskEditorOpen, setIsMaskEditorOpen] = useState<boolean>(false);
  const [isTilingModalOpen, setIsTilingModalOpen] = useState<boolean>(false);
  const [selectedTilingMotif, setSelectedTilingMotif] = useState<TraditionalMotif | null>(null);
  const [isDrapeModalOpen, setIsDrapeModalOpen] = useState<boolean>(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState<boolean>(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(false);
  const [selectedVerifyCode, setSelectedVerifyCode] = useState<string>(initialRoute.verifyCode || '');
  const [storageReady, setStorageReady] = useState<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  const navigateToTab = useCallback(
    (tab: string, options?: { verifyCode?: string; replace?: boolean }) => {
      if (tab === 'admin') {
        if (currentUser?.role !== 'Admin') {
          setAuthNotice('Administrator sign-in is required to open the Admin Console.');
          setIsAuthModalOpen(true);
          return;
        }
        setIsAdminModalOpen(true);
        return;
      }

      const targetPath = TAB_TO_PATH[tab] || '/';
      let fullPath = targetPath;
      if (tab === 'verification' && options?.verifyCode) {
        setSelectedVerifyCode(options.verifyCode.toUpperCase());
        fullPath = `${targetPath}?code=${encodeURIComponent(options.verifyCode.toUpperCase())}`;
      }

      setActiveTab(tab);
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (currentFull !== fullPath) {
        if (options?.replace) {
          window.history.replaceState({ tab }, '', fullPath);
        } else {
          window.history.pushState({ tab }, '', fullPath);
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [currentUser]
  );

  // Sync browser back/forward history
  useEffect(() => {
    const handlePopState = () => {
      const route = resolveRouteFromLocation();
      if (route.tab === 'admin') {
        if (currentUser?.role === 'Admin') {
          setIsAdminModalOpen(true);
        } else {
          setAuthNotice('Administrator sign-in is required to open the Admin Console.');
          setIsAuthModalOpen(true);
          setActiveTab('home');
        }
        return;
      }
      setActiveTab(route.tab);
      if (route.verifyCode) {
        setSelectedVerifyCode(route.verifyCode);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentUser]);

  // If someone landed directly on /admin logged out, show gate and redirect URL cleanly
  useEffect(() => {
    if (initialRoute.tab === 'admin' && currentUser?.role !== 'Admin') {
      window.history.replaceState({ tab: 'home' }, '', '/');
      setAuthNotice('Administrator sign-in is required to open the Admin Console.');
      setIsAuthModalOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initialize Storage, validate saved designs, restore matching active state, fetch live AI usage
  useEffect(() => {
    let cancelled = false;

    ApiService.checkHealth()
      .then((health) => {
        if (cancelled) return;
        if (health?.usage) setGenerationUsage(health.usage);
        if (health?.configStatus && !health.configStatus.configured && health.configStatus.message) {
          setConfigNotice(health.configStatus.message);
        } else if (health?.status === 'offline') {
          setConfigNotice(
            'Backend services are temporarily unavailable. Homepage, Gallery, and client-side Colour Studio recolouring remain usable.'
          );
        }
      })
      .catch(() => {
        // Keep studio working even if health check fails
      });

    StorageRepo.init()
      .then(async () => {
        const stored = await StorageRepo.getAllDesigns();
        if (cancelled) return;

        // Filter out broken/empty/stub designs and normalize legacy IndexedDB rows
        const normalizedStored = (stored || [])
          .filter((d) => d && typeof d.id === 'string' && isValidImageUrl(d.originalImageUrl))
          .map((d) => ({
            ...d,
            title: typeof d.title === 'string' && d.title.trim() ? d.title : 'Handloom Saree Design',
            prompt: typeof d.prompt === 'string' ? d.prompt : '',
            fabric: typeof d.fabric === 'string' && d.fabric.trim() ? d.fabric : 'Silk',
            region: typeof d.region === 'string' && d.region.trim() ? d.region : 'India',
            motifs: Array.isArray(d.motifs) ? d.motifs : [],
            variations: Array.isArray(d.variations) ? d.variations : [],
            authenticityScore: typeof d.authenticityScore === 'number' ? d.authenticityScore : 0,
            createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
            currentColor:
              d.currentColor && typeof d.currentColor.hex === 'string' && typeof d.currentColor.name === 'string'
                ? d.currentColor
                : { name: 'Wine', hex: '#722F37' },
          }));

        // Verify stored designs actually decode and are NOT legacy solid-black/blank images
        const checkedDesigns: SareeDesign[] = [];
        let purgedCount = 0;
        for (const d of normalizedStored) {
          const origOk = await checkImageUrlValidAndNotBlack(d.originalImageUrl);
          if (!origOk) {
            purgedCount += 1;
            StorageRepo.deleteDesign(d.id).catch(() => {});
            continue;
          }
          if (d.currentImageUrl && d.currentImageUrl !== d.originalImageUrl) {
            const currOk =
              isValidImageUrl(d.currentImageUrl) &&
              (await checkImageUrlValidAndNotBlack(d.currentImageUrl));
            if (!currOk) {
              const repaired = { ...d, currentImageUrl: d.originalImageUrl };
              checkedDesigns.push(repaired);
              StorageRepo.saveDesign(repaired).catch(() => {});
              continue;
            }
          }
          checkedDesigns.push(d);
        }
        if (cancelled) return;

        const list = checkedDesigns.length > 0 ? checkedDesigns : STARTER_DESIGNS;
        setDesigns(list);
        if (purgedCount > 0) {
          showToast(
            `Removed ${purgedCount} corrupted blank ${purgedCount === 1 ? 'image' : 'images'} from your saved gallery.`
          );
        }

        let restoredDesign = list[0];
        let restoredPrompt = restoredDesign.prompt;
        let restoredHex = restoredDesign.currentColor?.hex || '#722F37';
        let restoredName = restoredDesign.currentColor?.name || 'Wine';
        let restoredImg = isValidImageUrl(restoredDesign.currentImageUrl)
          ? restoredDesign.currentImageUrl!
          : restoredDesign.originalImageUrl;

        try {
          const raw = localStorage.getItem(ACTIVE_STATE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as {
              designId?: string;
              prompt?: string;
              colorHex?: string;
              colorName?: string;
            };
            const matched = list.find((d) => d.id === parsed.designId);
            if (matched) {
              restoredDesign = matched;
              restoredImg = isValidImageUrl(matched.currentImageUrl)
                ? matched.currentImageUrl!
                : matched.originalImageUrl;
              restoredPrompt = matched.prompt;
              restoredHex = matched.currentColor?.hex || restoredHex;
              restoredName = matched.currentColor?.name || restoredName;
            }
          }
        } catch {
          // ignore malformed localStorage
        }

        setCurrentDesign(restoredDesign);
        setDisplayImageUrl(restoredImg);
        setPrompt(restoredPrompt);
        setActiveColorHex(restoredHex);
        setActiveColorName(restoredName);
        setBorderConfig(restoredDesign.borderConfig || DEFAULT_BORDER_CONFIG);
        setIsRecoloured(
          Boolean(
            restoredDesign.currentImageUrl &&
              restoredDesign.currentImageUrl !== restoredDesign.originalImageUrl
          )
        );
        setStorageReady(true);
      })
      .catch(() => {
        if (!cancelled) setStorageReady(true);
      });

    try {
      const seenOnboarding = localStorage.getItem('handloom_onboarded');
      if (!seenOnboarding) {
        setIsOnboardingOpen(true);
        localStorage.setItem('handloom_onboarded', 'true');
      }
    } catch {
      // localStorage may be blocked in restricted browser contexts
    }

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist active design metadata so reload keeps prompt, design, and colour matched
  useEffect(() => {
    if (!storageReady) return;
    try {
      localStorage.setItem(
        ACTIVE_STATE_KEY,
        JSON.stringify({
          designId: currentDesign.id,
          prompt: currentDesign.prompt,
          colorHex: activeColorHex,
          colorName: activeColorName,
        })
      );
    } catch {
      // ignore quota errors
    }
  }, [storageReady, currentDesign.id, currentDesign.prompt, activeColorHex, activeColorName]);

  // Sync Dark Mode class
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  // Real-time client-side Canvas recolour & border rendering
  const applyColourChange = async (
    targetHex: string,
    targetName: string,
    overrideTolerance?: number,
    overrideIntensity?: number,
    overrideBrightness?: number,
    overridePreserveGold?: boolean,
    overrideBorderConfig?: BorderConfig,
    overrideIsRecoloured?: boolean,
    overrideCustomMask?: Uint8Array | null
  ) => {
    const effectiveBorder = overrideBorderConfig ?? borderConfig;
    const effectiveRecoloured = overrideIsRecoloured ?? true;
    const effectiveMask = overrideCustomMask !== undefined ? overrideCustomMask : customMask;

    if (!effectiveRecoloured && effectiveBorder.size === 'original') {
      setDisplayImageUrl(currentDesign.originalImageUrl);
      setIsRecoloured(false);
      setActiveColorHex(targetHex);
      setActiveColorName(targetName);
      setLastProcessingTimeMs(null);
      return;
    }

    setIsProcessingColour(true);
    try {
      const res = await recolourSaree(currentDesign.originalImageUrl, {
        targetHex,
        tolerance: overrideTolerance ?? tolerance,
        intensity: overrideIntensity ?? intensity,
        brightness: overrideBrightness ?? brightness,
        preserveGold: overridePreserveGold ?? preserveGold,
        mode: colourMode,
        borderHex,
        palluHex,
        customMask: effectiveMask,
        borderConfig: effectiveBorder,
        skipFabricRecolour: !effectiveRecoloured,
      });

      setDisplayImageUrl(res.dataUrl);
      setIsRecoloured(effectiveRecoloured);
      setActiveColorHex(targetHex);
      setActiveColorName(targetName);
      setLastProcessingTimeMs(res.processingTimeMs);
    } catch {
      showToast('Could not recolour this image. Please try resetting or selecting another design.');
    } finally {
      setIsProcessingColour(false);
    }
  };

  const handleColorSelect = (preset: { name: string; hex: string }) => {
    applyColourChange(preset.hex, preset.name, undefined, undefined, undefined, undefined, borderConfig, true);
  };

  const handleCustomColorChange = (hex: string) => {
    applyColourChange(hex, `Custom ${hex.toUpperCase()}`, undefined, undefined, undefined, undefined, borderConfig, true);
  };

  const handleBorderConfigChange = (nextBorder: BorderConfig) => {
    setBorderConfig(nextBorder);
    applyColourChange(
      activeColorHex,
      activeColorName,
      undefined,
      undefined,
      undefined,
      undefined,
      nextBorder,
      isRecoloured
    );
  };

  const handleResetOriginal = () => {
    setDisplayImageUrl(currentDesign.originalImageUrl);
    setIsRecoloured(false);
    setActiveColorHex(currentDesign.currentColor.hex);
    setActiveColorName(currentDesign.currentColor.name);
    setBorderConfig(DEFAULT_BORDER_CONFIG);
    setCustomMask(null);
    setTolerance(45);
    setIntensity(85);
    setBrightness(0);
    setPreserveGold(true);
    setInspectionMode('off');
    setLastProcessingTimeMs(null);
    showToast('Restored original design and default settings.');
  };

  // Hosted AI Generation — strict real error handling, zero fake fallbacks
  const handleGenerate = async (
    userPrompt: string,
    options: { aspectRatio: string; fusionRatio: number; negativePrompt: string }
  ) => {
    setIsGenerating(true);
    setGenerationError(null);
    setGenerationRefCodes([]);
    setGenerationNotice(null);
    setGenerationStep(1);

    try {
      setGenerationStep(2);
      const res = await ApiService.generateSareeImage(userPrompt, {
        aspectRatio: options.aspectRatio,
        traditionalFusionRatio: options.fusionRatio,
        negativePrompt: options.negativePrompt,
      });

      if (res.usage) {
        setGenerationUsage(res.usage);
      }

      if (!res.success || !res.imageUrl || !isValidImageUrl(res.imageUrl)) {
        setGenerationRefCodes(Array.isArray(res.refCodes) ? res.refCodes : []);
        setGenerationError(
          res.error || 'Generation is unavailable right now. Please retry in a moment.'
        );
        return;
      }

      setGenerationStep(3);
      const loadsCleanly = await verifyImageLoads(res.imageUrl);
      if (!loadsCleanly) {
        setGenerationRefCodes(['client:DECODE_FAILED']);
        setGenerationError('The generated image could not be decoded. Nothing was saved to your gallery.');
        return;
      }

      setGenerationStep(4);
      const detectedColor = res.colorName
        ? { name: res.colorName, hex: res.colorHex || '#722F37' }
        : { name: 'Original', hex: '#722F37' };

      const newDesign: SareeDesign = {
        id: 'des-' + Date.now(),
        title: `${res.fabric || 'Custom Silk'} Saree Concept`,
        prompt: userPrompt,
        originalImageUrl: res.imageUrl,
        currentImageUrl: res.imageUrl,
        currentColor: detectedColor,
        fabric: res.fabric || 'Handloom Silk',
        motifs: res.motifs && res.motifs.length > 0 ? res.motifs : ['Traditional Zari'],
        borderStyle: 'Woven Zari Border',
        palluStyle: 'Traditional Pallu',
        region: currentDesign.region || 'India',
        occasion: 'Festive',
        authenticityScore: 0,
        explanation: 'Generated concept image from the hosted image model. This is a digital visualization, not a certified handloom record.',
        createdAt: new Date().toISOString(),
        variations: [],
      };

      setLastGeneratedProvider(res.provider || null);
      setDesigns((prev) => [newDesign, ...prev]);
      setCurrentDesign(newDesign);
      setDisplayImageUrl(res.imageUrl);
      setPrompt(userPrompt);
      setActiveColorHex(detectedColor.hex);
      setActiveColorName(detectedColor.name);
      setBorderConfig(DEFAULT_BORDER_CONFIG);
      setCustomMask(null);
      setInspectionMode('off');
      setIsRecoloured(false);
      setLastProcessingTimeMs(null);
      try {
        await StorageRepo.saveDesign(newDesign);
        showToast('Generated new saree concept and added it to your gallery.');
      } catch {
        showToast('Generated saree concept. Click Save to Gallery to retry saving.');
      }
    } catch {
      setGenerationRefCodes(['client:UNEXPECTED']);
      setGenerationError('Generation is unavailable right now. Please retry in a moment.');
    } finally {
      setIsGenerating(false);
      setGenerationStep(0);
    }
  };

  // Valid PNG, JPEG, and PDF exports with real confirmation feedback
  const buildExportFilename = (ext: 'png' | 'jpeg') => {
    const colorSlug = activeColorName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom';
    const borderSlug = borderConfig.size !== 'original' ? `-border-${borderConfig.size}-${borderConfig.pattern}` : '';
    return `handloom-${colorSlug}${borderSlug}-${new Date().toISOString().slice(0, 10)}.${ext}`;
  };

  const handleDownloadPng = async () => {
    const result = await downloadImageAsFormat(displayImageUrl, buildExportFilename('png'), 'png');
    showToast(result.success ? `Downloaded ${result.filename}` : (result.error || 'PNG download failed.'));
  };

  const handleDownloadJpeg = async () => {
    const result = await downloadImageAsFormat(displayImageUrl, buildExportFilename('jpeg'), 'jpeg');
    showToast(result.success ? `Downloaded ${result.filename}` : (result.error || 'JPEG download failed.'));
  };

  const handleExportPdf = async () => {
    const result = await exportDesignSheetPdf(
      {
        ...currentDesign,
        currentColor: { name: activeColorName, hex: activeColorHex },
        borderConfig,
      },
      displayImageUrl
    );
    showToast(result.success ? `Downloaded ${result.filename}` : (result.error || 'PDF export failed.'));
  };

  const handleSaveToGallery = async () => {
    const nextColorHex = activeColorHex.toLowerCase();
    const nextBorderKey = stableBorderKey(borderConfig);

    const isUnchangedBase =
      !isRecoloured &&
      borderConfig.size === 'original' &&
      nextColorHex === currentDesign.currentColor.hex.toLowerCase() &&
      designs.some((d) => d.id === currentDesign.id);

    const alreadyInVariations = (currentDesign.variations || []).some(
      (v) =>
        v.colorHex.toLowerCase() === nextColorHex &&
        stableBorderKey(v.parameters?.borderConfig) === nextBorderKey
    );

    const alreadySavedAsCard = designs.some(
      (d) =>
        d.originalImageUrl === currentDesign.originalImageUrl &&
        d.currentColor.hex.toLowerCase() === nextColorHex &&
        stableBorderKey(d.borderConfig) === nextBorderKey
    );

    if (isUnchangedBase || alreadyInVariations || alreadySavedAsCard) {
      showToast('Already in your gallery.');
      return;
    }

    const variation = {
      id: 'var-' + Date.now(),
      colorName: activeColorName,
      colorHex: activeColorHex,
      imageUrl: displayImageUrl,
      timestamp: new Date().toISOString(),
      parameters: { tolerance, intensity, brightness, preserveGold, borderConfig },
    };

    const updatedDesign: SareeDesign = {
      ...currentDesign,
      currentImageUrl: displayImageUrl,
      currentColor: { name: activeColorName, hex: activeColorHex },
      borderConfig,
      variations: [...(currentDesign.variations || []), variation],
    };

    const existsInGallery = designs.some((d) => d.id === updatedDesign.id);
    setDesigns((prev) =>
      existsInGallery
        ? prev.map((d) => (d.id === updatedDesign.id ? updatedDesign : d))
        : [updatedDesign, ...prev]
    );
    setCurrentDesign(updatedDesign);
    try {
      await StorageRepo.saveDesign(updatedDesign);
      showToast(`Saved "${activeColorName}" ${existsInGallery ? 'variation ' : ''}to your gallery.`);
    } catch {
      showToast('Could not save to browser gallery storage. Please free space and retry.');
    }
  };

  const handleSelectDesignFromGallery = (design: SareeDesign) => {
    setCurrentDesign(design);
    setDisplayImageUrl(design.currentImageUrl || design.originalImageUrl);
    setActiveColorHex(design.currentColor.hex);
    setActiveColorName(design.currentColor.name);
    setBorderConfig(design.borderConfig || DEFAULT_BORDER_CONFIG);
    setCustomMask(null);
    setInspectionMode('off');
    setPrompt(design.prompt);
    setIsRecoloured(Boolean(design.currentImageUrl && design.currentImageUrl !== design.originalImageUrl));
    setLastProcessingTimeMs(null);
    navigateToTab('home');
  };

  const handleDeleteDesign = async (id: string) => {
    const updated = designs.filter((d) => d.id !== id);
    await StorageRepo.deleteDesign(id);
    if (updated.length === 0) {
      setDesigns(STARTER_DESIGNS);
      setCurrentDesign(STARTER_DESIGNS[0]);
      setDisplayImageUrl(STARTER_DESIGNS[0].originalImageUrl);
      setActiveColorHex(STARTER_DESIGNS[0].currentColor.hex);
      setActiveColorName(STARTER_DESIGNS[0].currentColor.name);
      setPrompt(STARTER_DESIGNS[0].prompt);
      setBorderConfig(DEFAULT_BORDER_CONFIG);
      setIsRecoloured(false);
    } else {
      setDesigns(updated);
      if (currentDesign.id === id) {
        const next = updated[0];
        setCurrentDesign(next);
        setDisplayImageUrl(next.currentImageUrl || next.originalImageUrl);
        setActiveColorHex(next.currentColor.hex);
        setActiveColorName(next.currentColor.name);
        setPrompt(next.prompt);
        setBorderConfig(next.borderConfig || DEFAULT_BORDER_CONFIG);
        setIsRecoloured(Boolean(next.currentImageUrl && next.currentImageUrl !== next.originalImageUrl));
      }
    }
    showToast('Design removed from local gallery.');
  };

  const handleToggleFavorite = async (id: string) => {
    const updated = designs.map((d) => (d.id === id ? { ...d, isFavorite: !d.isFavorite } : d));
    setDesigns(updated);
    const target = updated.find((d) => d.id === id);
    if (target) await StorageRepo.saveDesign(target);
  };

  const handleUseMotifInDesign = (motif: TraditionalMotif) => {
    const updated = `${prompt.replace(/\.$/, '')}, featuring traditional ${motif.name} motifs woven in gold zari.`;
    setPrompt(updated);
    navigateToTab('home');
  };

  const handleOpenTilingTool = (motif: TraditionalMotif) => {
    setSelectedTilingMotif(motif);
    setIsTilingModalOpen(true);
  };

  const handleApplyMask = (mask: Uint8Array) => {
    setCustomMask(mask);
    applyColourChange(activeColorHex, activeColorName, undefined, undefined, undefined, undefined, borderConfig, true, mask);
  };

  const handleSearchLog = (query: string) => {
    ApiService.recordSearch(query);
    StorageRepo.logSearch(query, currentUser);
  };

  const handleGenerateFromSearch = (query: string) => {
    const newPrompt = `${query}, traditional Indian silk saree draped on mannequin, plain warm-beige studio backdrop, realistic silk sheen, intricate gold zari border and pallu, authentic handloom craftsmanship.`;
    setPrompt(newPrompt);
    navigateToTab('home');
    handleGenerate(newPrompt, {
      aspectRatio: '3:4',
      fusionRatio: 15,
      negativePrompt: 'distorted border, modern graphics, faces, watermarks',
    });
  };

  const handleLogout = async () => {
    await ApiService.logout();
    setCurrentUser(null);
    setIsAdminModalOpen(false);
    showToast('Signed out.');
  };

  return (
    <div
      className={`min-h-screen flex flex-col w-full max-w-full overflow-x-clip ${
        isDark ? 'dark bg-[#1B1112] text-[#F5EBDD]' : 'bg-[#FAF5EE] text-[#2B1A14]'
      }`}
    >
      {/* Top Header */}
      <Header
        activeTab={activeTab}
        onTabChange={(tab) => navigateToTab(tab)}
        currentUser={currentUser}
        onOpenAuth={() => {
          setAuthNotice(null);
          setIsAuthModalOpen(true);
        }}
        onOpenAdmin={() => navigateToTab('admin')}
        lang={lang}
        onLangChange={setLang}
        isDark={isDark}
        onToggleDark={() => setIsDark(!isDark)}
      />

      {/* Non-blocking Server Configuration Banner (never exposes secrets) */}
      {configNotice && (
        <div
          role="status"
          className="bg-amber-50 dark:bg-[#2E1E16] border-b border-[#C9A24B]/60 text-[#4A1020] dark:text-[#F5EBDD] px-3 sm:px-6 lg:px-8 py-2.5"
        >
          <div className="max-w-7xl mx-auto flex items-start justify-between gap-3 text-xs">
            <p className="leading-relaxed min-w-0 break-words">
              <strong className="font-semibold">Setup Notice:</strong> {configNotice}
            </p>
            <button
              type="button"
              onClick={() => setConfigNotice(null)}
              className="shrink-0 px-2 py-0.5 rounded border border-[#C9A24B]/60 hover:bg-black/5 dark:hover:bg-white/10 font-semibold cursor-pointer"
              aria-label="Dismiss setup notice"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Container */}
      <main className="flex-1 w-full">
        {/* VIEW 1: HOME THREE-COLUMN WORKSPACE */}
        {activeTab === 'home' && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
              {/* Left Column */}
              <div className="lg:col-span-3 min-w-0">
                <PromptBuilder
                  prompt={prompt}
                  onPromptChange={setPrompt}
                  onGenerate={handleGenerate}
                  isGenerating={isGenerating}
                  generationStep={generationStep}
                  error={generationError}
                  refCodes={generationRefCodes}
                  lastProvider={lastGeneratedProvider}
                  onClearError={() => {
                    setGenerationError(null);
                    setGenerationRefCodes([]);
                  }}
                  notice={generationNotice}
                  onClearNotice={() => setGenerationNotice(null)}
                  usage={generationUsage}
                  lang={lang}
                />
              </div>

              {/* Centre Column */}
              <div className="lg:col-span-5 min-w-0">
                <ImageViewer
                  currentDesign={currentDesign}
                  displayImageUrl={displayImageUrl}
                  isRecoloured={isRecoloured}
                  activeColorName={activeColorName}
                  borderConfig={borderConfig}
                  onResetOriginal={handleResetOriginal}
                  onClear={() => {
                    handleResetOriginal();
                    setPrompt(STARTER_DESIGNS[0].prompt);
                  }}
                  onPrevVariation={() => {
                    const idx = designs.findIndex((d) => d.id === currentDesign.id);
                    if (idx > 0) handleSelectDesignFromGallery(designs[idx - 1]);
                  }}
                  onNextVariation={() => {
                    const idx = designs.findIndex((d) => d.id === currentDesign.id);
                    if (idx < designs.length - 1) handleSelectDesignFromGallery(designs[idx + 1]);
                  }}
                  onExplainDesign={() => setIsDetailModalOpen(true)}
                  onOpenVirtualDrape={() => setIsDrapeModalOpen(true)}
                  isProcessing={isProcessingColour}
                  inspectionMode={inspectionMode}
                  onInspectionModeChange={setInspectionMode}
                  designs={designs}
                  onSelectDesign={handleSelectDesignFromGallery}
                />
              </div>

              {/* Right Column */}
              <div className="lg:col-span-4 min-w-0">
                <ColourStudio
                  activeColorHex={activeColorHex}
                  activeColorName={activeColorName}
                  onColorSelect={handleColorSelect}
                  onCustomColorChange={handleCustomColorChange}
                  tolerance={tolerance}
                  onToleranceChange={(val) => {
                    setTolerance(val);
                    applyColourChange(activeColorHex, activeColorName, val);
                  }}
                  intensity={intensity}
                  onIntensityChange={(val) => {
                    setIntensity(val);
                    applyColourChange(activeColorHex, activeColorName, undefined, val);
                  }}
                  brightness={brightness}
                  onBrightnessChange={(val) => {
                    setBrightness(val);
                    applyColourChange(activeColorHex, activeColorName, undefined, undefined, val);
                  }}
                  preserveGold={preserveGold}
                  onTogglePreserveGold={() => {
                    const next = !preserveGold;
                    setPreserveGold(next);
                    applyColourChange(activeColorHex, activeColorName, undefined, undefined, undefined, next);
                  }}
                  mode={colourMode}
                  onModeChange={(m) => {
                    setColourMode(m);
                    applyColourChange(activeColorHex, activeColorName);
                  }}
                  borderHex={borderHex}
                  onBorderHexChange={(hex) => {
                    setBorderHex(hex);
                    applyColourChange(activeColorHex, activeColorName);
                  }}
                  palluHex={palluHex}
                  onPalluHexChange={(hex) => {
                    setPalluHex(hex);
                    applyColourChange(activeColorHex, activeColorName);
                  }}
                  borderConfig={borderConfig}
                  onBorderConfigChange={handleBorderConfigChange}
                  inspectionMode={inspectionMode}
                  onInspectionModeChange={setInspectionMode}
                  onResetOriginal={handleResetOriginal}
                  onOpenMaskEditor={() => setIsMaskEditorOpen(true)}
                  onDownloadPng={handleDownloadPng}
                  onDownloadJpeg={handleDownloadJpeg}
                  onSaveToGallery={handleSaveToGallery}
                  onExportPdf={handleExportPdf}
                  lastProcessingTimeMs={lastProcessingTimeMs}
                  lang={lang}
                />
              </div>
            </div>

            {/* Same Design in Different Colours Strip */}
            <SameDesignColorStrip
              currentDesign={currentDesign}
              activeColorHex={activeColorHex}
              onSelectColor={(hex, name) =>
                applyColourChange(hex, name, undefined, undefined, undefined, undefined, borderConfig, true)
              }
              onDownloadFeedback={showToast}
              onSaveVariation={(colorName, colorHex, imageUrl) => {
                const exists = designs.some(
                  (d) =>
                    d.originalImageUrl === currentDesign.originalImageUrl &&
                    d.currentColor.hex.toLowerCase() === colorHex.toLowerCase()
                );
                if (exists) {
                  showToast('Already in your gallery.');
                  return;
                }
                const varDesign: SareeDesign = {
                  id: 'var-' + Date.now(),
                  title: `${currentDesign.title} (${colorName})`,
                  prompt: currentDesign.prompt,
                  originalImageUrl: currentDesign.originalImageUrl,
                  currentImageUrl: imageUrl,
                  currentColor: { name: colorName, hex: colorHex },
                  fabric: currentDesign.fabric,
                  motifs: currentDesign.motifs,
                  borderStyle: currentDesign.borderStyle,
                  palluStyle: currentDesign.palluStyle,
                  region: currentDesign.region,
                  occasion: currentDesign.occasion,
                  authenticityScore: 0,
                  createdAt: new Date().toISOString(),
                  variations: [],
                };
                setDesigns((prev) => [varDesign, ...prev]);
                StorageRepo.saveDesign(varDesign);
                showToast(`Saved "${colorName}" variation to your gallery.`);
              }}
            />

            {/* Bottom Gallery Strip */}
            <GalleryStrip
              designs={designs}
              selectedDesignId={currentDesign.id}
              onSelectDesign={handleSelectDesignFromGallery}
              onViewAll={() => navigateToTab('gallery')}
              onDeleteDesign={handleDeleteDesign}
              onGenerateFromSearch={handleGenerateFromSearch}
            />
          </div>
        )}

        {/* VIEW 2: FULL GALLERY */}
        {activeTab === 'gallery' && (
          <GalleryView
            designs={designs}
            onSelectDesign={handleSelectDesignFromGallery}
            onDeleteDesign={handleDeleteDesign}
            onToggleFavorite={handleToggleFavorite}
            onSearchLog={handleSearchLog}
            onGenerateFromSearch={handleGenerateFromSearch}
          />
        )}

        {/* VIEW 3: COLOUR STUDIO DEDICATED VIEW */}
        {activeTab === 'colour-studio' && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              <div className="lg:col-span-7 min-w-0">
                <ImageViewer
                  currentDesign={currentDesign}
                  displayImageUrl={displayImageUrl}
                  isRecoloured={isRecoloured}
                  activeColorName={activeColorName}
                  borderConfig={borderConfig}
                  onResetOriginal={handleResetOriginal}
                  onClear={handleResetOriginal}
                  onExplainDesign={() => setIsDetailModalOpen(true)}
                  onOpenVirtualDrape={() => setIsDrapeModalOpen(true)}
                  isProcessing={isProcessingColour}
                  inspectionMode={inspectionMode}
                  onInspectionModeChange={setInspectionMode}
                  designs={designs}
                  onSelectDesign={handleSelectDesignFromGallery}
                />
              </div>
              <div className="lg:col-span-5 min-w-0">
                <ColourStudio
                  activeColorHex={activeColorHex}
                  activeColorName={activeColorName}
                  onColorSelect={handleColorSelect}
                  onCustomColorChange={handleCustomColorChange}
                  tolerance={tolerance}
                  onToleranceChange={(val) => {
                    setTolerance(val);
                    applyColourChange(activeColorHex, activeColorName, val);
                  }}
                  intensity={intensity}
                  onIntensityChange={(val) => {
                    setIntensity(val);
                    applyColourChange(activeColorHex, activeColorName, undefined, val);
                  }}
                  brightness={brightness}
                  onBrightnessChange={(val) => {
                    setBrightness(val);
                    applyColourChange(activeColorHex, activeColorName, undefined, undefined, val);
                  }}
                  preserveGold={preserveGold}
                  onTogglePreserveGold={() => {
                    const next = !preserveGold;
                    setPreserveGold(next);
                    applyColourChange(activeColorHex, activeColorName, undefined, undefined, undefined, next);
                  }}
                  mode={colourMode}
                  onModeChange={(m) => {
                    setColourMode(m);
                    applyColourChange(activeColorHex, activeColorName);
                  }}
                  borderHex={borderHex}
                  onBorderHexChange={(hex) => {
                    setBorderHex(hex);
                    applyColourChange(activeColorHex, activeColorName);
                  }}
                  palluHex={palluHex}
                  onPalluHexChange={(hex) => {
                    setPalluHex(hex);
                    applyColourChange(activeColorHex, activeColorName);
                  }}
                  borderConfig={borderConfig}
                  onBorderConfigChange={handleBorderConfigChange}
                  inspectionMode={inspectionMode}
                  onInspectionModeChange={setInspectionMode}
                  onResetOriginal={handleResetOriginal}
                  onOpenMaskEditor={() => setIsMaskEditorOpen(true)}
                  onDownloadPng={handleDownloadPng}
                  onDownloadJpeg={handleDownloadJpeg}
                  onSaveToGallery={handleSaveToGallery}
                  onExportPdf={handleExportPdf}
                  lastProcessingTimeMs={lastProcessingTimeMs}
                  lang={lang}
                />
              </div>
            </div>
          </div>
        )}

        {/* VIEW 4: SIDE-BY-SIDE COMPARE */}
        {activeTab === 'compare' && (
          <CompareView designs={designs} onNavigate={(tab) => navigateToTab(tab)} />
        )}

        {/* VIEW 5: MOTIFS LIBRARY */}
        {activeTab === 'motifs' && (
          <MotifsView
            onUseMotifInDesign={handleUseMotifInDesign}
            onOpenTilingTool={handleOpenTilingTool}
          />
        )}

        {/* VIEW 6: CLIENT & DESIGNER HUB */}
        {activeTab === 'client-designer' && (
          <ClientDesignerHub
            currentUser={currentUser}
            onRequestSignIn={() => {
              setAuthNotice('Sign in to view or submit custom saree commission briefs.');
              setIsAuthModalOpen(true);
            }}
            onViewInColourStudio={(imgUrl, hex, colorName) => {
              const matchedDesign = designs.find((d) => d.originalImageUrl === imgUrl) || currentDesign;
              setCurrentDesign(matchedDesign);
              setDisplayImageUrl(matchedDesign.originalImageUrl);
              setActiveColorHex(hex);
              setActiveColorName(colorName);
              setBorderConfig(DEFAULT_BORDER_CONFIG);
              setInspectionMode('off');
              setIsRecoloured(false);
              applyColourChange(hex, colorName, undefined, undefined, undefined, undefined, DEFAULT_BORDER_CONFIG, true);
              navigateToTab('colour-studio');
            }}
          />
        )}

        {/* VIEW 7: MARKETPLACE */}
        {activeTab === 'marketplace' && (
          <MarketplaceView
            currentUser={currentUser}
            onOpenVerification={(code) => {
              navigateToTab('verification', { verifyCode: code });
            }}
            onCustomizeInStudio={(prod) => {
              const existingDesign = designs.find((d) => d.originalImageUrl === prod.imageUrl);
              if (existingDesign) {
                setCurrentDesign(existingDesign);
                setDisplayImageUrl(existingDesign.currentImageUrl || existingDesign.originalImageUrl);
              } else {
                const newDesign: SareeDesign = {
                  id: 'prod-' + prod.id,
                  title: prod.name,
                  prompt: `${prod.name} (${prod.region}): ${prod.description}`,
                  originalImageUrl: prod.imageUrl,
                  currentImageUrl: prod.imageUrl,
                  currentColor: { name: prod.colorName || 'Heritage Tone', hex: prod.colorHex || '#722F37' },
                  fabric: prod.fabric,
                  motifs: prod.motifs || ['Traditional Zari'],
                  borderStyle: 'Traditional Zari Border',
                  palluStyle: 'Heritage Weft Pallu',
                  region: prod.region,
                  occasion: 'Festive & Ceremonial',
                  authenticityScore: 0,
                  explanation: `${prod.name} from the sample handloom catalog (${prod.region}). Loaded for colour and border exploration.`,
                  createdAt: new Date().toISOString(),
                  variations: [],
                };
                setDesigns((prev) => [newDesign, ...prev]);
                setCurrentDesign(newDesign);
                setDisplayImageUrl(prod.imageUrl);
              }
              setActiveColorHex(prod.colorHex || '#722F37');
              setActiveColorName(prod.colorName || 'Heritage Tone');
              setBorderConfig(DEFAULT_BORDER_CONFIG);
              setCustomMask(null);
              setInspectionMode('off');
              setIsRecoloured(false);
              setLastProcessingTimeMs(null);
              navigateToTab('home');
            }}
            onOpenClientDesignerHub={() => navigateToTab('client-designer')}
          />
        )}

        {/* VIEW 8: QR / CODE VERIFICATION */}
        {activeTab === 'verification' && (
          <ProductVerificationView initialCode={selectedVerifyCode} />
        )}

        {/* VIEW 9: ANALYTICS */}
        {activeTab === 'evaluation' && <EvaluationDashboard />}

        {/* VIEW 10: WEAVER STORIES / ARTISANS */}
        {activeTab === 'artisans' && <ArtisansView currentUser={currentUser} />}

        {/* VIEW 11: COST ESTIMATOR */}
        {activeTab === 'cost-estimator' && <CostEstimatorView />}

        {/* VIEW 12: ABOUT */}
        {activeTab === 'about' && <AboutView />}

        {/* VIEW 13: POLICY & CHARTER PAGES */}
        {POLICY_TABS.has(activeTab) && (
          <PolicyPagesView
            page={activeTab as PolicyPageId}
            onNavigate={(tab) => navigateToTab(tab)}
          />
        )}
      </main>

      {/* Modals & Dialogs */}
      <MaskEditorModal
        isOpen={isMaskEditorOpen}
        onClose={() => setIsMaskEditorOpen(false)}
        imageUrl={currentDesign.originalImageUrl}
        onApplyMask={handleApplyMask}
      />

      <PatternTilingModal
        isOpen={isTilingModalOpen}
        onClose={() => setIsTilingModalOpen(false)}
        motif={selectedTilingMotif}
        baseColorHex={activeColorHex}
      />

      <GarmentPreviewModal
        isOpen={isDrapeModalOpen}
        onClose={() => setIsDrapeModalOpen(false)}
        design={currentDesign}
        activeColorHex={activeColorHex}
      />

      <DesignDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        design={currentDesign}
        onExportFeedback={showToast}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          setAuthNotice(null);
        }}
        currentUser={currentUser}
        notice={authNotice}
        onLogin={(user) => {
          setCurrentUser(user);
          setAuthNotice(null);
          showToast(`Signed in as ${user.name} (${user.role}).`);
        }}
        onLogout={handleLogout}
      />

      {currentUser?.role === 'Admin' && (
        <AdminDashboard
          isOpen={isAdminModalOpen}
          onClose={() => setIsAdminModalOpen(false)}
          currentUser={currentUser}
          designs={designs}
          onDeleteDesign={handleDeleteDesign}
          onRequestAdminLogin={() => {
            setIsAdminModalOpen(false);
            setAuthNotice('Sign in with an Administrator account to access the Admin Console.');
            setIsAuthModalOpen(true);
          }}
        />
      )}

      <OnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
      />

      {/* Non-blocking Workspace Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-sm z-50 px-4 py-2.5 rounded-xl bg-[#4A1020] text-[#E3C77E] border border-[#C9A24B] shadow-xl text-xs font-semibold flex items-center justify-between gap-2 animate-fadeIn"
        >
          <span className="min-w-0 break-words">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-[#FAF5EE]/75 hover:text-white shrink-0"
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      )}

      {/* Global Footer */}
      <Footer onNavigate={(tab) => navigateToTab(tab)} />
    </div>
  );
}
