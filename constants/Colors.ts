export const Colors = {
  primary: {
    50: '#F7F3E9',
    100: '#EDE4D3',
    200: '#D4C4A8',
    300: '#BBA47D',
    400: '#A28B5F',
    500: '#8B7355',
    600: '#705D45',
    700: '#564635',
    800: '#3C2F25',
    900: '#221815',
  },
  secondary: {
    50: '#EEF4F9',
    100: '#D8E9F3',
    200: '#B5D3E7',
    300: '#8BB9DA',
    400: '#6B9BD1',
    500: '#5B8BC4',
    600: '#4A73A0',
    700: '#3A5B7C',
    800: '#2A4358',
    900: '#1A2B34',
  },
  accent: {
    50: '#FDF4F0',
    100: '#FAE9E1',
    200: '#F5D3C3',
    300: '#EFBDA5',
    400: '#E9A687',
    500: '#E39069',
    600: '#B67354',
    700: '#89563F',
    800: '#5C392A',
    900: '#2F1C15',
  },
  success: {
    50: '#F0F9F3',
    500: '#10B981',
    700: '#047857',
  },
  warning: {
    50: '#FFFBEB',
    500: '#F59E0B',
    700: '#B45309',
  },
  error: {
    50: '#FEF2F2',
    500: '#EF4444',
    700: '#B91C1C',
  },
  neutral: {
    50: '#F9FAFB',
    100: '#F3F4F6',
    200: '#E5E7EB',
    300: '#D1D5DB',
    400: '#9CA3AF',
    500: '#6B7280',
    600: '#4B5563',
    700: '#374151',
    800: '#1F2937',
    900: '#111827',
  }
};

export const theme = {
  colors: Colors,
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 40,
  },
  typography: {
    largeTitle: {
      fontSize: 32,
      fontWeight: '700' as const,
      lineHeight: 38,
    },
    title1: {
      fontSize: 28,
      fontWeight: '700' as const,
      lineHeight: 34,
    },
    title2: {
      fontSize: 22,
      fontWeight: '600' as const,
      lineHeight: 28,
    },
    title3: {
      fontSize: 20,
      fontWeight: '600' as const,
      lineHeight: 25,
    },
    body: {
      fontSize: 18,
      fontWeight: '400' as const,
      lineHeight: 27,
    },
    bodyLarge: {
      fontSize: 20,
      fontWeight: '400' as const,
      lineHeight: 30,
    },
    caption: {
      fontSize: 16,
      fontWeight: '400' as const,
      lineHeight: 24,
    },
  },
  borderRadius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
  }
};