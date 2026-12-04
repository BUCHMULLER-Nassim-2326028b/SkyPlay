import React, {useEffect, useRef} from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  TVFocusGuideView,
  View,
} from 'react-native';
import {
  FocusScope,
  MetroTile,
  Panorama,
  theme,
} from '@skyplay/metro-ui';
import type {FocusNavigator} from '@skyplay/metro-ui';
import type {IPTVSource} from '@skyplay/plugin-sdk';
import {Copy} from './Primitives';
import {fr} from '../configuration/strings';
import {navigationPanelStyles as panelStyles} from '../navigation/panelStyles';

export function TVSourceSidebar({
  enabled,
  selectedSourceId,
  accounts,
  loading,
  error,
  close,
  select,
  manage,
  retry,
}: {
  enabled: boolean;
  selectedSourceId?: string;
  accounts: IPTVSource[];
  loading: boolean;
  error: boolean;
  close: () => void;
  select: (sourceId: string | undefined, country: string) => void;
  manage: () => void;
  retry: () => void;
}) {
  const navigator = useRef<FocusNavigator>(null);
  const memory = useRef<Record<string, string>>({});
  const initialId = `tv-source-choice-${selectedSourceId ?? 'public'}`;
  const wanted = useRef<string | null>(initialId);
  useEffect(() => {
    if (!enabled) return;
    wanted.current =
      memory.current['tv-source-sidebar'] ?? initialId;
    if (navigator.current?.target(wanted.current))
      navigator.current.request(wanted.current);
  }, [enabled, initialId]);

  return (
    <View
      testID="tv-source-sidebar"
      style={panelStyles.overlay}
      pointerEvents={enabled ? 'auto' : 'none'}
      importantForAccessibility={enabled ? 'auto' : 'no-hide-descendants'}
      accessibilityViewIsModal
    >
      <Pressable
        android_disableSound
        testID="tv-source-sidebar-backdrop"
        focusable={false}
        accessible={false}
        onPress={close}
        style={panelStyles.videoBackdrop}
      />
      <View
        style={[
          panelStyles.panel,
          panelStyles.videoPanel,
          {alignSelf: 'flex-end'},
        ]}
      >
        <Panorama
          direction={1}
          axis="x"
          distance={44}
          duration={theme.motion.panel}
        >
          <FocusScope
            memory={memory}
            group="tv-source-sidebar"
            initial={initialId}
            direction={{current: 'down'}}
            enabled={enabled}
            navigatorRef={navigator}
            nativeGeometry
            autoRestore={false}
            acceptFocus={id => wanted.current === null || id === wanted.current}
            onFocus={() => {
              wanted.current = null;
            }}
            onGeometry={() => {
              if (wanted.current && navigator.current?.target(wanted.current)) {
                navigator.current.request(wanted.current);
              }
            }}
          >
            <TVFocusGuideView
              autoFocus={false}
              trapFocusLeft
              trapFocusRight
              trapFocusUp
              trapFocusDown
              style={panelStyles.inner}
            >
              <View style={panelStyles.heading}>
                <Copy style={panelStyles.title}>{fr.tvChooseSource}</Copy>
                <MetroTile
                  id="tv-source-sidebar-close"
                  sound={false}
                  variant="control"
                  label={fr.closeSources}
                  onPress={close}
                  style={panelStyles.close}
                >
                  <Copy style={{fontSize: 24}}>×</Copy>
                </MetroTile>
              </View>
              <Copy lines={2} style={panelStylesContext}>
                {fr.tvSourceHelp}
              </Copy>
              <ScrollView
                style={{flex: 1}}
                contentContainerStyle={{paddingVertical: 8}}
                showsVerticalScrollIndicator={false}
                focusable={false}
              >
                <SourceRow
                  id="tv-source-choice-public"
                  name={fr.tvPublicList}
                  country="FR"
                  selected={!selectedSourceId}
                  onPress={() => select(undefined, 'FR')}
                />
                {accounts.map(account => (
                  <SourceRow
                    key={account.id}
                    id={`tv-source-choice-${account.id}`}
                    name={account.name}
                    country={account.country}
                    selected={account.id === selectedSourceId}
                    onPress={() => select(account.id, account.country)}
                  />
                ))}
                {!loading && !error && accounts.length === 0 && (
                  <Copy style={panelStylesHint}>{fr.tvSourceEmpty}</Copy>
                )}
                {loading && (
                  <View style={panelStylesState}>
                    <ActivityIndicator color={theme.colors.accent} />
                    <Copy style={panelStylesHint}>{fr.tvSourceLoading}</Copy>
                  </View>
                )}
                {error && (
                  <View style={panelStylesState}>
                    <Copy style={panelStylesHint}>
                      {fr.tvSourceLoadError}
                    </Copy>
                    <MetroTile
                      id="tv-accounts-retry"
                      variant="control"
                      label={fr.retry}
                      onPress={retry}
                      style={panelStyles.row}
                    >
                      <Copy style={panelStyles.label}>{fr.retry}</Copy>
                    </MetroTile>
                  </View>
                )}
              </ScrollView>
              <View style={panelStyles.separator} />
              <MetroTile
                id="tv-manage-sources"
                variant="control"
                label={fr.tvLists}
                onPress={manage}
                style={panelStyles.row}
              >
                <Copy style={panelStyles.label}>{fr.tvLists}</Copy>
              </MetroTile>
            </TVFocusGuideView>
          </FocusScope>
        </Panorama>
      </View>
    </View>
  );
}

function SourceRow({
  id,
  name,
  country,
  selected,
  onPress,
}: {
  id: string;
  name: string;
  country: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <MetroTile
      id={id}
      variant="control"
      label={`${name}, ${country}${selected ? `, ${fr.tvSourceActive}` : ''}`}
      selected={selected}
      onPress={onPress}
      style={[panelStyles.row, selected && panelStyles.activeRow]}
    >
      <View style={sourceRow}>
        <Copy lines={1} style={panelStyles.label}>
          {name}
        </Copy>
        <Copy style={panelStylesHint}>{country}</Copy>
      </View>
    </MetroTile>
  );
}

const panelStylesContext = {
  fontSize: 16,
  color: theme.colors.muted,
  marginBottom: 16,
};
const panelStylesState = {
  paddingHorizontal: 12,
  paddingVertical: 10,
  gap: 12,
};
const panelStylesHint = {
  fontSize: 14,
  color: theme.colors.muted,
  paddingHorizontal: 16,
};
const sourceRow = {
  flex: 1,
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  justifyContent: 'space-between' as const,
};
