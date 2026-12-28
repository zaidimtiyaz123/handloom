import React, { useState, useRef, useEffect } from 'react';
import {
  Home, Image as ImageIcon, Palette, Flower2, ShoppingBag, QrCode,
  BarChart3, Info, Sun, Moon, Shield, User as UserIcon,
  ChevronDown, Users, Handshake, Columns, Calculator
} from 'lucide-react';
import { User } from '../types';
import { Language, TRANSLATIONS } from '../i18n/translations';

interface HeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  currentUser: User | null;
  onOpenAuth: () => void;
  onOpenAdmin: () => void;
  lang: Language;
  onLangChange: (lang: Language) => void;
  isDark: boolean;
  onToggleDark: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  currentUser,
  onOpenAuth,
  onOpenAdmin,
  lang,
  onLangChange,
  isDark,
  onToggleDark,
}) => {
  const t = TRANSLATIONS[lang];
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moreDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (moreDropdownRef.current && !moreDropdownRef.current.contains(e.target as Node)) {
        setIsMoreOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMoreOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const primaryNavItems = [
    { id: 'home', label: t.navHome, icon: Home },
    { id: 'gallery', label: t.gallery, icon: ImageIcon },
    { id: 'colour-studio', label: t.navColourStudio, icon: Palette },
    { id: 'client-designer', label: t.navClientDesigner, icon: Handshake },
    { id: 'marketplace', label: t.navMarketplace, icon: ShoppingBag },
  ];

  const secondaryNavItems = [
    { id: 'motifs', label: t.motifs, icon: Flower2 },
    { id: 'verification', label: t.navQrVerify, icon: QrCode },
    { id: 'evaluation', label: t.navAnalytics, icon: BarChart3 },
    { id: 'compare', label: t.navCompare, icon: Columns },
    { id: 'cost-estimator', label: t.navCostEstimator, icon: Calculator },
    { id: 'artisans', label: t.navArtisans, icon: Users },
    { id: 'about', label: t.navAbout, icon: Info },
  ];

  const allNavItems = [...primaryNavItems, ...secondaryNavItems];
  const isSecondaryActive = secondaryNavItems.some((item) => item.id === activeTab);
  const isAdmin = currentUser?.role === 'Admin';

  return (
    <header className="sticky top-0 z-40 bg-[#4A1020] text-[#FAF5EE] shadow-md border-b border-[#C9A24B]/30 w-full overflow-visible">
      {/* Decorative Temple Border top strip */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#C9A24B] via-[#E3C77E] to-[#C9A24B] opacity-90" />

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 overflow-visible">
        <div className="flex items-center justify-between h-14 sm:h-16 lg:h-20 gap-2 overflow-visible">
          {/* Logo & Branding */}
          <button
            type="button"
            onClick={() => onTabChange('home')}
            className="flex items-center space-x-2 sm:space-x-3 cursor-pointer group min-w-0 text-left shrink"
          >
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full border border-[#C9A24B] bg-[#380C16] flex items-center justify-center p-1.5 shadow-inner group-hover:scale-105 transition-transform duration-200 shrink-0">
              <svg viewBox="0 0 48 48" className="w-full h-full text-[#C9A24B] fill-current">
                <path d="M24 6C24 6 15 15 15 24C15 30 19 35 24 38C29 35 33 30 33 24C33 15 24 6 24 6Z" fill="#C9A24B" fillOpacity="0.2" stroke="#E3C77E" strokeWidth="1.8" />
                <path d="M14 26C10 22 6 25 6 28C6 33 11 36 17 36C15 33 14 29 14 26Z" fill="#C9A24B" fillOpacity="0.3" stroke="#E3C77E" strokeWidth="1.6" />
                <path d="M34 26C38 22 42 25 42 28C42 33 37 36 31 36C33 33 34 29 34 26Z" fill="#C9A24B" fillOpacity="0.3" stroke="#E3C77E" strokeWidth="1.6" />
                <circle cx="24" cy="24" r="2.5" fill="#E3C77E" />
              </svg>
            </div>
            <div className="min-w-0">
              <span className="block font-serif text-[13px] sm:text-base lg:text-lg font-bold tracking-tight text-[#FAF5EE] group-hover:text-[#E3C77E] transition-colors truncate">
                <span className="sm:hidden">{t.shortTitle}</span>
                <span className="hidden sm:inline">{t.title}</span>
              </span>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center space-x-1 shrink-0 overflow-visible">
            {primaryNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`relative px-2.5 xl:px-3 py-1.5 rounded-lg text-xs xl:text-sm font-medium transition-all duration-150 flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'text-[#E3C77E] bg-[#380C16]'
                      : 'text-[#F5EBDD]/90 hover:text-[#E3C77E] hover:bg-[#380C16]/50'
                  }`}
                >
                  <Icon className="w-4 h-4 text-[#C9A24B] shrink-0" />
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-[#C9A24B] rounded-full" />
                  )}
                </button>
              );
            })}

            {/* "More" Dropdown Menu */}
            <div className="relative" ref={moreDropdownRef}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={isMoreOpen}
                onClick={() => setIsMoreOpen((prev) => !prev)}
                className={`relative px-2.5 xl:px-3 py-1.5 rounded-lg text-xs xl:text-sm font-medium transition-all duration-150 flex items-center space-x-1 whitespace-nowrap cursor-pointer ${
                  isSecondaryActive || isMoreOpen
                    ? 'text-[#E3C77E] bg-[#380C16]'
                    : 'text-[#F5EBDD]/90 hover:text-[#E3C77E] hover:bg-[#380C16]/50'
                }`}
              >
                <span>{t.navMore}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-[#C9A24B] transition-transform ${isMoreOpen ? 'rotate-180' : ''}`} />
                {isSecondaryActive && (
                  <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-[#C9A24B] rounded-full" />
                )}
              </button>

              {isMoreOpen && (
                <div
                  role="menu"
                  className="more-dropdown absolute right-0 top-full mt-2 w-56 bg-[#FAF5EE] rounded-xl shadow-2xl border-2 border-[#C9A24B] py-1.5 z-50 text-[#2B1A14]"
                >
                  {secondaryNavItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onTabChange(item.id);
                          setIsMoreOpen(false);
                        }}
                        className={`w-full px-3.5 py-2.5 text-left text-xs font-semibold flex items-center space-x-2.5 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#4A1020] text-[#E3C77E]'
                            : 'hover:bg-[#F5EBDD] text-[#4A1020]'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-[#C9A24B] shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          {/* Right Action Tools (NO AI Setup button, Admin only when signed in as Admin) */}
          <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => onLangChange(e.target.value as Language)}
              className="bg-[#380C16] text-[#FAF5EE] text-[11px] sm:text-xs font-semibold px-1.5 sm:px-2 py-1.5 rounded-lg border border-[#C9A24B]/40 focus:outline-none focus:ring-1 focus:ring-[#C9A24B] cursor-pointer"
            >
              <option value="en">EN</option>
              <option value="kn">KN</option>
              <option value="hi">HI</option>
            </select>

            <button
              type="button"
              onClick={onToggleDark}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-1.5 rounded-lg bg-[#380C16] text-[#E3C77E] hover:bg-[#2A0910] border border-[#C9A24B]/30 transition-colors cursor-pointer"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4 text-[#C9A24B]" />}
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="flex items-center space-x-1 text-xs font-medium px-2 sm:px-2.5 py-1.5 rounded-lg bg-[#380C16] text-[#E3C77E] hover:bg-[#2A0910] border border-[#C9A24B]/40 transition-colors cursor-pointer"
                title="Admin Console"
              >
                <Shield className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span className="hidden sm:inline">Admin</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center space-x-1 text-[11px] sm:text-xs font-semibold px-2 sm:px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#C9A24B] to-[#E3C77E] text-[#4A1020] hover:opacity-95 shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <UserIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{currentUser ? currentUser.name.split(' ')[0] : t.signInShort}</span>
            </button>
          </div>
        </div>

        {/* Mobile/Tablet scrollable nav strip */}
        <div className="lg:hidden flex items-center space-x-1.5 py-2 overflow-x-auto border-t border-[#C9A24B]/20">
          {allNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`whitespace-nowrap px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center space-x-1 shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#E3C77E] text-[#4A1020] font-semibold'
                    : 'bg-[#380C16]/70 text-[#FAF5EE] hover:bg-[#380C16]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
