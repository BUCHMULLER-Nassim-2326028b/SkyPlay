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
        focusScope?: string;
        activeGroup?: string;
        selectionRevision?: number;
        activeColor?: ColorValue;
        selectedColor?: ColorValue;
        inactiveColor?: ColorValue;
      }
    >('SkyPlayCategoryBar')
  : null;

export type CategorySelection = { group: Hub; revision: number };
export function parseCategorySelectionFor<T extends string>(
  value: unknown,
  groups: readonly T[],
): { group: T; revision: number } | null {
  if (!value || typeof value !== 'object') return null;
  const { group, revision } = value as Record<string, unknown>;
  if (
    typeof group !== 'string' ||
    typeof revision !== 'number' ||
    !Number.isSafeInteger(revision) ||
    revision < 0
  )
    return null;
  const acceptedGroup = groups.find(candidate => candidate === group);
  return acceptedGroup === undefined
    ? null
    : { group: acceptedGroup, revision };
}

export function parseCategorySelection(
  value: unknown,
): CategorySelection | null {
  return parseCategorySelectionFor(value, HUBS);
}
