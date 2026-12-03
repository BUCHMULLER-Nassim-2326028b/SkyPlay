import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { MetroTile, theme } from '@skyplay/metro-ui';
import { Button, Copy } from './Primitives';
import { fr } from '../configuration/strings';

export function ManagementTabs({
  items,
  active,
  select,
}: {
  items: Array<{ id: string; label: string; value: string }>;
  active: string;
  select: (value: string) => void;
}) {
  return (
    <View style={management.tabs}>
      {items.map(item => (
        <MetroTile
          key={item.id}
          id={item.id}
          variant="control"
          label={item.label}
          selected={active === item.value}
          onPress={() => select(item.value)}
          style={[
            management.tab,
            active === item.value && management.activeTab,
          ]}
        >
          <Copy
            style={[
              management.tabLabel,
              active !== item.value && management.dim,
            ]}
          >
            {item.label}
          </Copy>
        </MetroTile>
      ))}
    </View>
  );
}

export function ManagementList({
  items,
  selected,
  select,
  empty,
}: {
  items: Array<{ id: string; key: string; name: string; caption: string }>;
  selected?: string;
  select: (key: string) => void;
  empty: string;
}) {
  const list = useRef<ScrollView>(null);
  return (
    <ScrollView
      ref={list}
      testID="management-list"
      style={management.list}
      contentContainerStyle={management.listContent}
      focusable={false}
      removeClippedSubviews={false}
      showsVerticalScrollIndicator={false}
    >
      {!items.length && <Copy style={management.hint}>{empty}</Copy>}
      {items.map((item, index) => (
        <MetroTile
          key={item.key}
          id={item.id}
          label={`${item.name}, ${item.caption}`}
          variant="control"
          selected={selected === item.key}
          style={[
            management.row,
            selected === item.key && management.activeRow,
          ]}
          onPress={() => select(item.key)}
          onFocused={() => {
            select(item.key);
            list.current?.scrollTo({
              y: Math.max(0, index * 94 - 94),
              animated: false,
            });
          }}
        >
          <View style={management.rowCopy}>
          <Copy lines={1} style={management.rowTitle}>
            {item.name}
          </Copy>
          <Copy lines={1} style={management.caption}>
            {item.caption}
          </Copy>
          </View>
        </MetroTile>
      ))}
    </ScrollView>
  );
}

/** Permissions cannot change the measured height or displace activation controls. */
export function DomainPermissions({
  domains,
  id,
}: {
  domains: string[];
  id: string;
}) {
  const [page, setPage] = useState(0);
  const count = Math.ceil(domains.length / 6);
  const visible = domains.slice(page * 6, page * 6 + 6);
  return (
    <View testID="domain-permissions" style={management.permissions}>
      <View style={management.permissionsHeader}>
        <Copy style={management.sectionTitle}>{fr.addonDomainsHeading}</Copy>
        {count > 1 && (
          <Button
            id={`${id}-domains-next`}
            title={fr.addonDomainPage(page + 1, count)}
            onPress={() => setPage(value => (value + 1) % count)}
          />
        )}
      </View>
      <View
        testID="domain-page"
        accessibilityLiveRegion="polite"
        style={management.domainGrid}
      >
        {visible.map(domain => (
          <Copy key={domain} lines={1} style={management.domain}>
            {domain}
          </Copy>
        ))}
        {!domains.length && (
          <Copy style={management.hint}>{fr.noPermissions}</Copy>
        )}
      </View>
    </View>
  );
}

export const management = StyleSheet.create({
  page: {
    flex: 1,
    minHeight: 0,
    width: 1104,
    alignSelf: 'center',
    paddingBottom: 8,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: { fontSize: 38, fontWeight: '200' },
  hint: { fontSize: 15, lineHeight: 21, color: theme.colors.muted },
  tabs: { flexDirection: 'row', gap: 20, marginVertical: 16 },
  tab: {
    height: 46,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: { borderBottomColor: theme.colors.accent },
  tabLabel: { fontSize: 23, fontWeight: '300' },
  dim: { color: theme.colors.dim },
  body: { flex: 1, minHeight: 0, flexDirection: 'row', gap: 28 },
  list: { width: 310, flexGrow: 0, minHeight: 0 },
  listContent: { gap: 10, padding: 6, paddingBottom: 12 },
  row: {
    height: 84,
    paddingHorizontal: 16,
    justifyContent: 'center',
    gap: 6,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
    backgroundColor: theme.colors.surface,
  },
  activeRow: {
    borderLeftColor: theme.colors.accent,
    backgroundColor: theme.colors.surfaceLight,
  },
  rowTitle: { fontSize: 23, fontWeight: '300' },
  rowCopy: {flex: 1, justifyContent: 'center', gap: 6},
  caption: { fontSize: 14, color: theme.colors.muted },
  detail: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    borderTopWidth: 2,
    borderTopColor: theme.colors.accent,
    paddingTop: 16,
    gap: 12,
  },
  detailTitle: { fontSize: 34, fontWeight: '200' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sectionTitle: { fontSize: 20, fontWeight: '300' },
  permissions: {
    flex: 1,
    minHeight: 0,
    marginTop: 4,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.line,
  },
  permissionsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  domainGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  domain: {
    width: '50%',
    fontSize: 14,
    color: theme.colors.muted,
    paddingRight: 12,
  },
  notice: {
    minHeight: 24,
    marginTop: 8,
    fontSize: 14,
    color: theme.colors.muted,
  },
});
