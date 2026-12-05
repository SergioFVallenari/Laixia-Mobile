// Source: BRANCH_Y_COLORES.md — panel claro/oscuro y login de Laixia.
export const colors = {
  background: '#F5F6FA', white: '#FFFFFF', ink: '#101425', muted: '#78829A',
  primary: '#7665E8', primaryHover: '#5542C3', primaryActive: '#4735AD',
  light: '#ECE8FF', border: '#E7EAF1', disabled: '#A3A8BA',
  success: '#197D5F', error: '#B83953', warning: '#966914', info: '#168B89',
  // Soft semantic backgrounds are derived from the documented state colors.
  successLight: 'rgba(25, 125, 95, 0.10)', warningLight: 'rgba(150, 105, 20, 0.10)',
  errorLight: 'rgba(184, 57, 83, 0.10)',
  surface: '#FFFFFF', button: '#7665E8', brand: '#7665E8', summaryText: '#4735AD',
};

export type ThemeColors = typeof colors;
export type ThemeMode = 'light' | 'dark';

export const darkColors: ThemeColors = {
  background: '#0B1020', surface: '#141A2C', white: '#FFFFFF',
  ink: '#EDF0FA', muted: '#A3AEC5', disabled: '#8490AA',
  primary: '#B49AFF', primaryHover: '#CBB7FF', primaryActive: '#9574EB',
  button: '#7650C7', brand: '#7665E8', summaryText: '#B49AFF',
  light: '#1B2135', border: '#30374E',
  success: '#5DDBB5', error: '#FF91A6', warning: '#F2C973', info: '#5DDBD5',
  successLight: 'rgba(93, 219, 181, 0.12)', warningLight: 'rgba(242, 201, 115, 0.12)',
  errorLight: 'rgba(255, 145, 166, 0.12)',
};

export function themeColors(mode: ThemeMode): ThemeColors {
  return mode === 'dark' ? darkColors : colors;
}

export const loginColors = {
  background: '#121326', panelStart: '#111426', panelEnd: '#151329',
  brand: '#8C69ED', buttonStart: '#7952E7', buttonEnd: '#754DE1',
  input: '#232238', border: '#3C3755', focus: '#9879EF',
  text: '#F8F8FC', muted: '#C1BDD5', link: '#C4AFFF', legal: '#9690AD',
  error: '#FF91A6',
};
