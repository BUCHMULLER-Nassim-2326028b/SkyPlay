import { Platform, requireNativeComponent, UIManager } from 'react-native';
import type { ColorValue, ViewProps } from 'react-native';
import type { Hub } from '../configuration/strings';
import { HUBS } from './rail';

export const nativeCategoryBar =
  Platform.OS === 'android' &&
  UIManager.getViewManagerConfig('SkyPlayCategoryBar') != null;

export const NativeCategoryBar = nativeCategoryBar
  ? requireNativeComponent<
      ViewProps & {
        groupKeys?: readonly string[];
        entryIds?: readonly string[];
        activeGroup?: string;
        selectionRevision?: number;
        activeColor?: ColorValue;
        selectedColor?: ColorValue;
        inactiveColor?: ColorValue;
      }
    >('SkyPlayCategoryBar')
  : null;

export type CategorySelection = { group: Hub; revision: number };
export function parseCategorySelection(
  value: unknown,
): CategorySelection | null {
  if (!value || typeof value !== 'object') return null;
  const { group, revision } = value as Record<string, unknown>;
  if (
    typeof group !== 'string' ||
    !HUBS.some(hub => hub === group) ||
    typeof revision !== 'number' ||
    !Number.isSafeInteger(revision) ||
    revision < 0
  )
    return null;
  return { group: group as Hub, revision };
}
