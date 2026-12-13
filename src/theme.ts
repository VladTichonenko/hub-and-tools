import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

export const canvas = '#0b0b25';
export const ink = '#f6f4fc';
export const mutedInk = '#c0bdd1';

export const portalBackground = {
  colors: ['#0d0d2b', '#0a0a21', '#0b0d30', '#1f234b'],
  locations: [0, 0.56, 0.83, 1],
  start: { x: 0.12, y: 0 },
  end: { x: 0.77, y: 1 },
} as const;

export function useUnits() {
  const { width } = useWindowDimensions();
  const scale = Math.min(width, 460) / 285;
  return useMemo(() => (size: number) => size * scale, [scale]);
}
