export type Palette = {
  background: string;
  text: string;
  surface: string;
  border: string;
  primary: string;
  primaryDark: string;
  secondary: string;
  accent: string;
  mutedText: string;
  success: string;
  error: string;
  cardShadow: string;
  // New gradient and glow colors
  gradientStart: string;
  gradientEnd: string;
  gradientMiddle: string;
  glow: string;
  glowSecondary: string;
  surfaceElevated: string;
  overlay: string;
};

export function getPalette(params: { colorScheme: 'light' | 'dark'; highContrast: boolean }): Palette {
  if (params.highContrast) {
    return {
      background: '#000000',
      text: '#FFFFFF',
      surface: '#0A0A0A',
      border: '#FFFFFF',
      primary: '#00D4FF',
      primaryDark: '#00A8CC',
      secondary: '#FF6B9D',
      accent: '#FFD700',
      mutedText: '#FFFFFF',
      success: '#00FF88',
      error: '#FF4444',
      cardShadow: 'rgba(0, 212, 255, 0.3)',
      gradientStart: '#000000',
      gradientEnd: '#0A0A0A',
      gradientMiddle: '#050505',
      glow: 'rgba(0, 212, 255, 0.5)',
      glowSecondary: 'rgba(255, 107, 157, 0.5)',
      surfaceElevated: '#1A1A1A',
      overlay: 'rgba(0, 0, 0, 0.85)',
    };
  }

  if (params.colorScheme === 'dark') {
    return {
      background: '#0A0E1A',
      text: '#F8FAFC',
      surface: '#151B2E',
      border: '#2D3654',
      primary: '#6366F1',
      primaryDark: '#4F46E5',
      secondary: '#EC4899',
      accent: '#F59E0B',
      mutedText: '#94A3B8',
      success: '#10B981',
      error: '#EF4444',
      cardShadow: 'rgba(99, 102, 241, 0.15)',
      gradientStart: '#0A0E1A',
      gradientEnd: '#1E1B4B',
      gradientMiddle: '#131629',
      glow: 'rgba(99, 102, 241, 0.4)',
      glowSecondary: 'rgba(236, 72, 153, 0.4)',
      surfaceElevated: '#1E2642',
      overlay: 'rgba(10, 14, 26, 0.9)',
    };
  }

  // Light mode - modern, vibrant
  return {
    background: '#F8FAFF',
    text: '#0F172A',
    surface: '#FFFFFF',
    border: '#E2E8F0',
    primary: '#6366F1',
    primaryDark: '#4F46E5',
    secondary: '#EC4899',
    accent: '#F59E0B',
    mutedText: '#64748B',
    success: '#10B981',
    error: '#EF4444',
    cardShadow: 'rgba(99, 102, 241, 0.12)',
    gradientStart: '#F8FAFF',
    gradientEnd: '#EEF2FF',
    gradientMiddle: '#F1F5FE',
    glow: 'rgba(99, 102, 241, 0.25)',
    glowSecondary: 'rgba(236, 72, 153, 0.25)',
    surfaceElevated: '#FFFFFF',
    overlay: 'rgba(248, 250, 255, 0.95)',
  };
}
