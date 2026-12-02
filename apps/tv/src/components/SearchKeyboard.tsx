import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MetroTile, theme } from '@skyplay/metro-ui';
import { Copy } from './Primitives';
import { fr } from '../configuration/strings';

export const SearchKeyboard = React.memo(function KeyboardGrid({
  firstKey,
  character,
  space,
  erase,
}: {
  firstKey: React.RefObject<View | null>;
  character: (value: string) => void;
  space: () => void;
  erase: () => void;
}) {
  return (
    <View testID="search-keyboard" style={styles.keyboard}>
      <View style={styles.actions}>
        <MetroTile
          id="search-space"
          label={fr.searchSpace}
          variant="control"
          focusRole="filter"
          rememberFocus={false}
          registerFocus
          onPress={space}
          style={styles.action}
        >
          <Copy style={styles.actionText}>{fr.searchSpace}</Copy>
        </MetroTile>
        <MetroTile
          id="search-delete"
          label={fr.searchDelete}
          variant="control"
          focusRole="filter"
          rememberFocus={false}
          registerFocus
          onPress={erase}
          style={styles.action}
        >
          <Copy style={styles.actionText}>{fr.searchDeleteSymbol}</Copy>
        </MetroTile>
      </View>
      <View style={styles.keys}>
        {Array.from(fr.searchCharacters).map((value, index) => (
          <MetroTile
            key={value}
            id={index === 0 ? 'explore-search' : `search-key-${value}`}
            focusRef={index === 0 ? firstKey : undefined}
            variant="control"
            focusRole="filter"
            rememberFocus={false}
            registerFocus
            label={fr.searchCharacter(value)}
            onPress={() => character(value)}
            style={styles.key}
          >
            <Copy style={styles.letter}>{value}</Copy>
          </MetroTile>
        ))}
      </View>
    </View>
  );
});
const styles = StyleSheet.create({
  keyboard: { gap: 6 },
  actions: { flexDirection: 'row', gap: 4 },
  action: { width: 130, height: 40, backgroundColor: theme.colors.surface },
  actionText: { fontSize: 17, textAlign: 'center', paddingTop: 8 },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  key: {
    width: (264 - 5 * 4) / 6,
    height: 38,
    backgroundColor: theme.colors.surface,
  },
  letter: {
    fontSize: 23,
    fontWeight: '300',
    textAlign: 'center',
    paddingTop: 3,
  },
});
