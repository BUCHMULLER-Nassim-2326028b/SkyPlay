import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { MetroIcon, MetroTile, theme } from '@skyplay/metro-ui';
import { Copy } from './Primitives';
import { fr } from '../configuration/strings';
import { ToolsSurface } from '../navigation/NativeTools';

/** Secondary routes share a quiet header, aligned with the content canvas. */
export function ScreenHeader({
  title,
  back,
  menu,
  search,
  sourcePicker,
  menuRef,
  nativeTools = false,
  hasCategoryRail = false,
  overVideo = false,
  style,
}: {
  title: string;
  back: () => void;
  menu: () => void;
  search?: () => void;
  sourcePicker?: () => void;
  menuRef: React.RefObject<View | null>;
  nativeTools?: boolean;
  hasCategoryRail?: boolean;
  overVideo?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[styles.header, hasCategoryRail && styles.withCategories, style]}
      testID="screen-header"
    >
      <View style={styles.identity}>
        <MetroTile
          id="header-back"
          sound={false}
          variant="text"
          rememberFocus={false}
          registerFocus
          label={fr.back}
          onPress={back}
          style={styles.command}
        >
          <View style={styles.commandContent}>
            <MetroIcon name="back" size={22} />
            <Copy
              style={[
                styles.commandLabel,
                overVideo && styles.overVideoText,
              ]}
            >
              {fr.back}
            </Copy>
          </View>
        </MetroTile>
        <Copy
          lines={1}
          style={[styles.context, overVideo && styles.overVideoText]}
        >
          {title}
        </Copy>
      </View>
      <ToolsSurface
        style={styles.commands}
        testID="screen-header-tools"
        nativeNavigation={nativeTools}
      >
        {search && (
          <MetroTile
            id="catalog-search"
            variant="text"
            rememberFocus={false}
            registerFocus
            label={fr.search}
            onPress={search}
            style={styles.command}
          >
            <View style={styles.commandContent}>
              <MetroIcon name="search" size={22} />
              <Copy
                style={[
                  styles.commandLabel,
                  overVideo && styles.overVideoText,
                ]}
              >
                {fr.search}
              </Copy>
            </View>
          </MetroTile>
        )}
        {sourcePicker && (
          <MetroTile
            id="tv-source-picker"
            variant="text"
            rememberFocus={false}
            registerFocus
            label={fr.tvChooseSource}
            onPress={sourcePicker}
            style={styles.command}
          >
            <View style={styles.commandContent}>
              <MetroIcon name="tv" size={22} />
              <Copy
                style={[
                  styles.commandLabel,
                  overVideo && styles.overVideoText,
                ]}
              >
                {fr.tvSourceSelector}
              </Copy>
            </View>
          </MetroTile>
        )}
        <MetroTile
          id="header-menu"
          sound={false}
          focusRef={menuRef}
          variant="text"
          rememberFocus={false}
          label={fr.navigation}
          onPress={menu}
          style={styles.command}
        >
          <View style={styles.commandContent}>
            <MetroIcon name="menu" size={22} />
            <Copy
              style={[
                styles.commandLabel,
                overVideo && styles.overVideoText,
              ]}
            >
              {fr.navigation}
            </Copy>
          </View>
        </MetroTile>
      </ToolsSurface>
    </View>
  );
}
const styles = StyleSheet.create({
  header: {
    height: theme.layout.headerHeight,
    alignSelf: 'stretch',
    marginBottom: theme.layout.headerContentGap,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 24,
  },
  withCategories: { marginBottom: 0 },
  identity: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  context: {
    fontSize: 17,
    fontWeight: '300',
    color: theme.colors.dim,
    flexShrink: 1,
  },
  overVideoText: {
    color: theme.colors.text,
    textShadowColor: 'rgba(0, 0, 0, 0.9)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  commands: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.layout.commandGap,
  },
  command: { height: theme.layout.commandHeight, justifyContent: 'center' },
  commandContent: {
    flex: 1,
    justifyContent: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.layout.commandIconGap,
    paddingHorizontal: theme.layout.commandPadding,
  },
  commandLabel: { fontSize: 16, fontWeight: '300', lineHeight: 26 },
});
