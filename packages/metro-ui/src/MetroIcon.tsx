import React from 'react';
import {StyleSheet, View} from 'react-native';
import {theme} from './theme';

export type MetroIconName =
  | 'tv'
  | 'apps'
  | 'film'
  | 'series'
  | 'catalog'
  | 'search'
  | 'library'
  | 'guide'
  | 'person'
  | 'menu'
  | 'back'
  | 'settings'
  | 'play';

/** Fixed drawing coordinates keep strokes and alignment consistent at every size. */
export function MetroIcon({
  name,
  size = 44,
}: {
  name: MetroIconName;
  size?: number;
}) {
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={{width: size, height: size}}
    >
      <View
        style={[
          styles.canvas,
          {
            left: (size - 64) / 2,
            top: (size - 64) / 2,
            transform: [{scale: size / 64}],
          },
        ]}
      >
        {name === 'tv' && (
          <>
            <View style={styles.screen} />
            <View style={styles.stand} />
            <View style={styles.foot} />
          </>
        )}
        {name === 'apps' &&
          [0, 1, 2, 3].map((i) => (
            <View
              key={i}
              style={[
                styles.block,
                {left: 9 + (i % 2) * 25, top: 9 + Math.floor(i / 2) * 25},
              ]}
            />
          ))}
        {name === 'film' && (
          <>
            <View style={styles.film} />
            {[0, 1, 2, 3].map((i) => (
              <React.Fragment key={i}>
                <View
                  style={[styles.perforation, {top: 14 + i * 10, left: 13}]}
                />
                <View
                  style={[styles.perforation, {top: 14 + i * 10, right: 13}]}
                />
              </React.Fragment>
            ))}
          </>
        )}
        {name === 'series' && (
          <>
            <View style={styles.seriesBack} />
            <View style={styles.seriesFront} />
            <View style={styles.seriesLine} />
          </>
        )}
        {name === 'catalog' &&
          [0, 1, 2].map((i) => (
            <View
              key={i}
              style={[
                styles.catalogColumn,
                {
                  left: 9 + i * 17,
                  height: i === 1 ? 46 : 36,
                  top: i === 1 ? 9 : 19,
                },
              ]}
            />
          ))}
        {name === 'search' && (
          <>
            <View style={styles.lens} />
            <View style={styles.handle} />
          </>
        )}
        {name === 'library' &&
          [0, 1, 2].map((i) => (
            <View
              key={i}
              style={[
                styles.book,
                {
                  left: 8 + i * 17,
                  transform: [{rotate: i === 2 ? '-10deg' : '0deg'}],
                },
              ]}
            />
          ))}
        {name === 'guide' &&
          [0, 1, 2].map((i) => (
            <React.Fragment key={i}>
              <View style={[styles.guideDot, {top: 13 + i * 16}]} />
              <View style={[styles.guideLine, {top: 13 + i * 16}]} />
            </React.Fragment>
          ))}
        {name === 'person' && (
          <>
            <View style={styles.head} />
            <View style={styles.shoulders} />
          </>
        )}
        {name === 'play' && <View style={styles.play} />}
        {name === 'back' && <View style={styles.back} />}
        {name === 'menu' &&
          [0, 1, 2].map((i) => (
            <View key={i} style={[styles.menuLine, {top: 16 + i * 15}]} />
          ))}
        {name === 'settings' && (
          <>
            {Array.from({length: 8}, (_, i) => (
              <View
                key={i}
                style={[
                  StyleSheet.absoluteFill,
                  {transform: [{rotate: `${i * 45}deg`}]},
                ]}
              >
                <View style={styles.gearTooth} />
              </View>
            ))}
            <View style={styles.gearRing} />
            <View style={styles.gearCenter} />
          </>
        )}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  back: {
    position: 'absolute',
    top: 17,
    left: 23,
    width: 28,
    height: 28,
    borderLeftWidth: 3,
    borderBottomWidth: 3,
    borderColor: theme.colors.white,
    transform: [{rotate: '45deg'}],
  },
  menuLine: {
    position: 'absolute',
    left: 10,
    width: 44,
    height: 3,
    backgroundColor: theme.colors.white,
  },
  gearTooth: {
    position: 'absolute',
    left: 28,
    top: 5,
    width: 8,
    height: 14,
    backgroundColor: theme.colors.white,
  },
  gearRing: {
    position: 'absolute',
    left: 14,
    top: 14,
    width: 36,
    height: 36,
    borderWidth: 3,
    borderColor: theme.colors.white,
    borderRadius: 18,
  },
  gearCenter: {
    position: 'absolute',
    left: 25,
    top: 25,
    width: 14,
    height: 14,
    borderWidth: 3,
    borderColor: theme.colors.white,
    borderRadius: 7,
  },
  canvas: {position: 'absolute', width: 64, height: 64},
  screen: {
    position: 'absolute',
    top: 10,
    left: 5,
    width: 54,
    height: 35,
    borderWidth: 3,
    borderColor: theme.colors.white,
  },
  stand: {
    position: 'absolute',
    top: 45,
    left: 30,
    width: 4,
    height: 8,
    backgroundColor: theme.colors.white,
  },
  foot: {
    position: 'absolute',
    top: 52,
    left: 21,
    width: 22,
    height: 3,
    backgroundColor: theme.colors.white,
  },
  block: {
    position: 'absolute',
    width: 21,
    height: 21,
    backgroundColor: theme.colors.white,
  },
  film: {
    position: 'absolute',
    top: 9,
    left: 9,
    width: 46,
    height: 46,
    borderWidth: 3,
    borderColor: theme.colors.white,
  },
  perforation: {
    position: 'absolute',
    width: 4,
    height: 5,
    backgroundColor: theme.colors.white,
  },
  seriesBack: {
    position: 'absolute',
    top: 8,
    left: 15,
    width: 43,
    height: 32,
    borderWidth: 3,
    borderColor: theme.colors.white,
  },
  seriesFront: {
    position: 'absolute',
    top: 21,
    left: 5,
    width: 43,
    height: 32,
    borderWidth: 3,
    borderColor: theme.colors.white,
  },
  seriesLine: {
    position: 'absolute',
    left: 14,
    top: 58,
    width: 25,
    height: 2,
    backgroundColor: theme.colors.white,
  },
  catalogColumn: {
    position: 'absolute',
    width: 12,
    borderWidth: 3,
    borderColor: theme.colors.white,
  },
  lens: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 3,
    borderColor: theme.colors.white,
  },
  handle: {
    position: 'absolute',
    top: 43,
    left: 35,
    width: 25,
    height: 3,
    backgroundColor: theme.colors.white,
    transform: [{rotate: '45deg'}],
  },
  book: {
    position: 'absolute',
    top: 13,
    width: 12,
    height: 40,
    borderWidth: 3,
    borderColor: theme.colors.white,
  },
  guideDot: {
    position: 'absolute',
    left: 6,
    width: 7,
    height: 5,
    backgroundColor: theme.colors.white,
  },
  guideLine: {
    position: 'absolute',
    left: 22,
    width: 36,
    height: 5,
    backgroundColor: theme.colors.white,
  },
  head: {
    position: 'absolute',
    top: 5,
    left: 22,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: theme.colors.white,
  },
  shoulders: {
    position: 'absolute',
    top: 31,
    left: 11,
    width: 42,
    height: 28,
    borderTopLeftRadius: 21,
    borderTopRightRadius: 21,
    backgroundColor: theme.colors.white,
  },
  play: {
    position: 'absolute',
    top: 13,
    left: 20,
    borderTopWidth: 19,
    borderBottomWidth: 19,
    borderLeftWidth: 29,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: theme.colors.white,
  },
});
