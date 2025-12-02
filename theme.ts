// Monochrome minimal theme
export const colors = {
  background: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#F8F8F8',
  border: '#E5E5E5',
  text: '#111111',
  textSecondary: '#555555',
  muted: '#999999',
  accent: '#000000',
  danger: '#D32F2F',
  success: '#2E7D32'
};

export const radius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 20
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32
};

export const shadow = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2
  }
};

export const typography = {
  title: { fontSize: 24, fontWeight: '600', color: colors.text },
  subtitle: { fontSize: 14, color: colors.textSecondary },
  label: { fontSize: 14, fontWeight: '500', color: colors.text },
  value: { fontSize: 22, fontWeight: '600', color: colors.text },
  small: { fontSize: 11, color: colors.muted }
};
