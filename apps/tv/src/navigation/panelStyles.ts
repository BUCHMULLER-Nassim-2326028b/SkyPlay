import { StyleSheet } from 'react-native';
import { theme } from '@skyplay/metro-ui';

export const navigationPanelStyles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 1000 },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.overlay,
    opacity: 0.78,
  },
  videoBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.overlay,
    opacity: 0.18,
  },
  panel: { width: 420, height: 720, backgroundColor: theme.colors.background },
  videoPanel: { backgroundColor: theme.colors.videoSurface },
  inner: { flex: 1, paddingHorizontal: 36, paddingTop: 40, paddingBottom: 32 },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 28,
  },
  title: { fontSize: 34, fontWeight: '300' },
  close: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    height: 54,
    marginBottom: 5,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  activeRow: {
    borderLeftColor: theme.colors.accent,
    backgroundColor: theme.colors.surface,
  },
  label: {
    fontSize: 25,
    fontWeight: '300',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  separator: {
    height: 1,
    backgroundColor: theme.colors.line,
    marginTop: 15,
    marginBottom: 18,
  },
});
