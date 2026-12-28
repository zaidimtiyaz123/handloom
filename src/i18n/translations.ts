export type Language = 'en' | 'kn' | 'hi';

export interface TranslationDictionary {
  title: string;
  shortTitle: string;
  tagline: string;
  heroSub: string;
  navHome: string;
  navColourStudio: string;
  navClientDesigner: string;
  navMarketplace: string;
  navMore: string;
  navQrVerify: string;
  navAnalytics: string;
  navCompare: string;
  navCostEstimator: string;
  navArtisans: string;
  navAbout: string;
  signInShort: string;
  generateSaree: string;
  promptPlaceholder: string;
  generateBtn: string;
  enhanceBtn: string;
  colourStudio: string;
  colourStudioDesc: string;
  chooseColour: string;
  customColour: string;
  resetOriginal: string;
  beforeAfter: string;
  downloadPng: string;
  downloadJpeg: string;
  maskEditor: string;
  saveToGallery: string;
  gallery: string;
  viewAll: string;
  motifs: string;
  marketplace: string;
  verification: string;
  evaluation: string;
  about: string;
  login: string;
  logout: string;
  adminPortal: string;
  preserveGold: string;
  fabricTolerance: string;
  colourIntensity: string;
  brightness: string;
  howItWorks: string;
  step1: string;
  step2: string;
  step3: string;
  disclaimer: string;
  traditionalIndex: string;
  explainDesign: string;
  exportPdf: string;
  uploadReference: string;
  uploadHelp: string;
}

export const TRANSLATIONS: Record<Language, TranslationDictionary> = {
  en: {
    title: 'Digital Handloom Design Network',
    shortTitle: 'Handloom Studio',
    tagline: 'Traditional Weaves | Modern Technology | Your Style',
    heroSub: 'Generate • Explore • Compare',
    navHome: 'Home',
    navColourStudio: 'Colour Studio',
    navClientDesigner: 'Client & Designer',
    navMarketplace: 'Marketplace',
    navMore: 'More',
    navQrVerify: 'QR Verify',
    navAnalytics: 'Analytics',
    navCompare: 'Compare',
    navCostEstimator: 'Cost Estimator',
    navArtisans: 'Weaver Stories',
    navAbout: 'About',
    signInShort: 'Sign In',
    generateSaree: '1. Generate Your Saree Design',
    promptPlaceholder: 'Describe the saree fabric, colour, border, and motifs...',
    generateBtn: 'Generate Design',
    enhanceBtn: 'Enhance My Prompt',
    colourStudio: '2. Colour Studio',
    colourStudioDesc: 'Change the fabric colour directly in your browser. Gold zari highlights stay preserved while the body, edges, tassels, and border shift to your chosen shade.',
    chooseColour: 'Choose a Colour',
    customColour: 'Custom Colour Picker',
    resetOriginal: 'Reset Original',
    beforeAfter: 'Before / After Preview',
    downloadPng: 'Download PNG',
    downloadJpeg: 'Download JPEG',
    maskEditor: 'Mask Editor',
    saveToGallery: 'Save to Gallery',
    gallery: 'Gallery',
    viewAll: 'View All',
    motifs: 'Motif Library',
    marketplace: 'Handloom Marketplace',
    verification: 'QR Verification',
    evaluation: 'Analytics',
    about: 'About',
    login: 'Sign In / Account',
    logout: 'Sign Out',
    adminPortal: 'Admin Console',
    preserveGold: 'Preserve Zari / Gold Work',
    fabricTolerance: 'Fabric Tolerance',
    colourIntensity: 'Colour Saturation / Intensity',
    brightness: 'Brightness',
    howItWorks: 'How it works',
    step1: '1. Enter your saree description and click Generate.',
    step2: '2. Review the generated design in the central preview.',
    step3: '3. Use the Colour Studio to explore new fabric colours and borders.',
    disclaimer: 'Colour variations edit the active image inside your browser without regenerating it.',
    traditionalIndex: 'Design Details',
    explainDesign: 'Explain Design Heritage',
    exportPdf: 'Export Design Sheet (PDF)',
    uploadReference: 'Upload Reference',
    uploadHelp: 'Accepted: PNG, JPEG, WebP · Max 5 MB. Analysed on request and not saved to any public gallery.',
  },
  kn: {
    title: 'ಡಿಜಿಟಲ್ ಕೈಮಗ್ಗ ವಿನ್ಯಾಸ ಜಾಲತಾಣ',
    shortTitle: 'ಕೈಮಗ್ಗ ಸ್ಟುಡಿಯೋ',
    tagline: 'ಸಾಂಪ್ರದಾಯಿಕ ನೇಕಾರಿಕೆ | ಆಧುನಿಕ ತಂತ್ರಜ್ಞಾನ | ನಿಮ್ಮ ಶೈಲಿ',
    heroSub: 'ರಚಿಸಿ • ಅನ್ವೇಷಿಸಿ • ಹೋಲಿಸಿ',
    navHome: 'ಮುಖಪುಟ',
    navColourStudio: 'ಬಣ್ಣ ಸ್ಟುಡಿಯೋ',
    navClientDesigner: 'ಗ್ರಾಹಕ ಮತ್ತು ವಿನ್ಯಾಸಕ',
    navMarketplace: 'ಮಾರುಕಟ್ಟೆ',
    navMore: 'ಇನ್ನಷ್ಟು',
    navQrVerify: 'QR ಪರಿಶೀಲನೆ',
    navAnalytics: 'ವಿಶ್ಲೇಷಣೆ',
    navCompare: 'ಹೋಲಿಕೆ',
    navCostEstimator: 'ವೆಚ್ಚ ಅಂದಾಜು',
    navArtisans: 'ನೇಕಾರರ ಕಥೆಗಳು',
    navAbout: 'ಬಗ್ಗೆ',
    signInShort: 'ಲಾಗಿನ್',
    generateSaree: '೧. ಸೀರೆ ವಿನ್ಯಾಸವನ್ನು ರಚಿಸಿ',
    promptPlaceholder: 'ಸೀರೆಯ ಬಟ್ಟೆ, ಬಣ್ಣ, ಅಂಚು ಮತ್ತು ಕಲಾಕೃತಿಗಳನ್ನು ವಿವರಿಸಿ...',
    generateBtn: 'ವಿನ್ಯಾಸ ರಚಿಸಿ',
    enhanceBtn: 'ವಿವರಣೆಯನ್ನು ಸುಧಾರಿಸಿ',
    colourStudio: '೨. ಬಣ್ಣ ಸ್ಟುಡಿಯೋ',
    colourStudioDesc: 'ನಿಮ್ಮ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಬಟ್ಟೆಯ ಬಣ್ಣವನ್ನು ಬದಲಾಯಿಸಿ. ಜರಿ ಹೊಳಪು ಉಳಿಯುತ್ತದೆ; ಮೈ, ಅಂಚು ಮತ್ತು ಗೊಂಡೆಗಳು ಹೊಸ ಬಣ್ಣಕ್ಕೆ ಬದಲಾಗುತ್ತವೆ.',
    chooseColour: 'ಬಣ್ಣವನ್ನು ಆರಿಸಿ',
    customColour: 'ನಿಮ್ಮದೇ ಬಣ್ಣ ಆಯ್ಕೆ',
    resetOriginal: 'ಮೂಲಕ್ಕೆ ಮರಳಿ',
    beforeAfter: 'ಮೊದಲು / ನಂತರದ ನೋಟ',
    downloadPng: 'PNG ಡೌನ್‌ಲೋಡ್',
    downloadJpeg: 'JPEG ಡೌನ್‌ಲೋಡ್',
    maskEditor: 'ಮಾಸ್ಕ್ ಸಂಪಾದಕ',
    saveToGallery: 'ಗ್ಯಾಲರಿಗೆ ಉಳಿಸಿ',
    gallery: 'ಗ್ಯಾಲರಿ',
    viewAll: 'ಎಲ್ಲವನ್ನೂ ವೀಕ್ಷಿಸಿ',
    motifs: 'ಕಲಾಕೃತಿಗಳ ಗ್ರಂಥಾಲಯ',
    marketplace: 'ಕೈಮಗ್ಗ ಮಾರುಕಟ್ಟೆ',
    verification: 'QR ಪರಿಶೀಲನೆ',
    evaluation: 'ವಿಶ್ಲೇಷಣೆ',
    about: 'ಬಗ್ಗೆ',
    login: 'ಖಾತೆ ಲಾಗಿನ್',
    logout: 'ನಿರ್ಗಮಿಸಿ',
    adminPortal: 'ನಿರ್ವಾಹಕ ಕನ್ಸೋಲ್',
    preserveGold: 'ಚಿನ್ನದ ಜರಿಯನ್ನು ಸಂರಕ್ಷಿಸಿ',
    fabricTolerance: 'ಬಟ್ಟೆಯ ಸಹಿಷ್ಣುತೆ',
    colourIntensity: 'ಬಣ್ಣದ ಗಾಢತೆ',
    brightness: 'ಪ್ರಕಾಶಮಾನತೆ',
    howItWorks: 'ಕಾರ್ಯನಿರ್ವಹಣೆ',
    step1: '೧. ಸೀರೆಯ ವಿವರಣೆ ಬರೆದು "ವಿನ್ಯಾಸ ರಚಿಸಿ" ಒತ್ತಿರಿ.',
    step2: '೨. ರಚಿಸಿದ ಚಿತ್ರವನ್ನು ಮಧ್ಯದ ವೀಕ್ಷಕದಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.',
    step3: '೩. ಬಣ್ಣ ಸ್ಟುಡಿಯೋ ಮೂಲಕ ಹೊಸ ಬಣ್ಣ ಮತ್ತು ಅಂಚುಗಳನ್ನು ಪ್ರಯತ್ನಿಸಿ.',
    disclaimer: 'ಬಣ್ಣ ಬದಲಾವಣೆಗಳು ನಿಮ್ಮ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಮೂಲ ಚಿತ್ರವನ್ನು ಸಂಪಾದಿಸುತ್ತವೆ.',
    traditionalIndex: 'ವಿನ್ಯಾಸ ವಿವರಗಳು',
    explainDesign: 'ವಿನ್ಯಾಸದ ಪರಂಪರೆ ವಿವರಣೆ',
    exportPdf: 'PDF ಡೌನ್‌ಲೋಡ್',
    uploadReference: 'ಉಲ್ಲೇಖ ಚಿತ್ರ ಅಪ್‌ಲೋಡ್',
    uploadHelp: 'ಸ್ವೀಕೃತ: PNG, JPEG, WebP · ಗರಿಷ್ಠ 5 MB. ವಿನಂತಿಸಿದಾಗ ಮಾತ್ರ ವಿಶ್ಲೇಷಿಸಲಾಗುತ್ತದೆ ಮತ್ತು ಸಾರ್ವಜನಿಕವಾಗಿ ಉಳಿಸಲಾಗುವುದಿಲ್ಲ.',
  },
  hi: {
    title: 'डिजिटल हथकरघा डिज़ाइन नेटवर्क',
    shortTitle: 'हथकरघा स्टूडियो',
    tagline: 'पारंपरिक बुनाई | आधुनिक तकनीक | आपकी शैली',
    heroSub: 'रचें • खोजें • तुलना करें',
    navHome: 'होम',
    navColourStudio: 'रंग स्टूडियो',
    navClientDesigner: 'ग्राहक और डिज़ाइनर',
    navMarketplace: 'बाज़ार',
    navMore: 'अधिक',
    navQrVerify: 'QR सत्यापन',
    navAnalytics: 'विश्लेषण',
    navCompare: 'तुलना',
    navCostEstimator: 'लागत अनुमान',
    navArtisans: 'बुनकर कहानियाँ',
    navAbout: 'परिचय',
    signInShort: 'लॉग इन',
    generateSaree: '१. अपनी साड़ी का डिज़ाइन बनाएं',
    promptPlaceholder: 'साड़ी का कपड़ा, रंग, बॉर्डर और रूपांकन का वर्णन लिखें...',
    generateBtn: 'डिज़ाइन बनाएं',
    enhanceBtn: 'प्रॉम्प्ट सुधारें',
    colourStudio: '२. रंग स्टूडियो',
    colourStudioDesc: 'ब्राउज़र में ही कपड़े का रंग बदलें। ज़री की चमक सुरक्षित रहती है जबकि मुख्य भाग, किनारे, झालर और बॉर्डर नए रंग में बदलते हैं।',
    chooseColour: 'रंग चुनें',
    customColour: 'कस्टम रंग चयन',
    resetOriginal: 'मूल पर रीसेट करें',
    beforeAfter: 'पहले / बाद की तुलना',
    downloadPng: 'PNG डाउनलोड',
    downloadJpeg: 'JPEG डाउनलोड',
    maskEditor: 'मास्क एडिटर',
    saveToGallery: 'गैलरी में सहेजें',
    gallery: 'गैलरी',
    viewAll: 'सभी देखें',
    motifs: 'रूपांकन पुस्तकालय',
    marketplace: 'हथकरघा बाज़ार',
    verification: 'QR सत्यापन',
    evaluation: 'विश्लेषण',
    about: 'परिचय',
    login: 'लॉग इन / खाता',
    logout: 'लॉग आउट',
    adminPortal: 'प्रशासक कंसोल',
    preserveGold: 'ज़री / सुनहरा काम सुरक्षित रखें',
    fabricTolerance: 'कपड़ा सहनशीलता',
    colourIntensity: 'रंग की तीव्रता',
    brightness: 'चमक',
    howItWorks: 'यह कैसे काम करता है',
    step1: '१. साड़ी का विवरण लिखें और "डिज़ाइन बनाएं" दबाएं।',
    step2: '२. मध्य पूर्वावलोकन में डिज़ाइन देखें।',
    step3: '३. रंग स्टूडियो से नए रंग और बॉर्डर आज़माएं।',
    disclaimer: 'रंग परिवर्तन आपके ब्राउज़र में मौजूदा चित्र पर लागू होते हैं।',
    traditionalIndex: 'डिज़ाइन विवरण',
    explainDesign: 'डिज़ाइन विरासत समझाएं',
    exportPdf: 'PDF डाउनलोड करें',
    uploadReference: 'संदर्भ चित्र अपलोड करें',
    uploadHelp: 'स्वीकृत: PNG, JPEG, WebP · अधिकतम 5 MB। केवल अनुरोध पर विश्लेषित, किसी सार्वजनिक गैलरी में सहेजा नहीं जाता।',
  },
};
