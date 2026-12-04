import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, Image } from 'react-native';
import {theme} from '@skyplay/metro-ui';
import type { Media } from '@skyplay/plugin-sdk';
import {artworkQueue} from './imageQueue';

const ArtworkVisibility = createContext<boolean | {tickets: Set<object>}>(true);
export function ArtworkScope({value, children}: React.PropsWithChildren<{value: boolean | 'preview'}>) {
  const scope = useMemo(() => value === 'preview' ? {tickets: new Set<object>()} : value, [value]);
  return <ArtworkVisibility.Provider value={scope}>{children}</ArtworkVisibility.Provider>;
}
const failedImages = new Map<string, number>();
function RemoteArtwork({uri: preferred, fallbackUris = [], muted, fit = 'cover'}: {uri: string; fallbackUris?: string[]; muted?: boolean; fit?: 'cover' | 'contain'}) {
  const [failed, retry] = useState(() => new Set<string>());
  const candidates = [...new Set([preferred, ...fallbackUris])];
  const uri = candidates.find(value => !failed.has(value) && (failedImages.get(value) ?? 0) < Date.now());
  const scope = useContext(ArtworkVisibility);
  const ticket = useRef({});
  const [previewAllowed, setPreviewAllowed] = useState(false);
  useEffect(() => {
    if (typeof scope === 'boolean') {setPreviewAllowed(false); return;}
    const token = ticket.current;
    if (scope.tickets.size < 3) {scope.tickets.add(token); setPreviewAllowed(true);} else setPreviewAllowed(false);
    return () => {scope.tickets.delete(token);};
  }, [scope]);
  const visible = scope === true || (scope !== false && previewAllowed);
  const [ready, setReady] = useState<string>();
  const release = useRef<(() => void) | null>(null);
  useEffect(() => {
    setReady(undefined);
    if (!visible || !uri) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cancel = artworkQueue.request(done => {
      release.current = () => {clearTimeout(timer); done();};
      if (alive) setReady(uri);
      timer = setTimeout(done, 15000);
    });
    return () => {alive = false; clearTimeout(timer); cancel(); release.current = null;};
  }, [uri, visible]);
  if (!visible || !uri || ready !== uri) return <View style={{flex: 1, backgroundColor: theme.colors.surface}} />;
  const complete = release.current;
  return <Image source={{uri}} resizeMode={fit} resizeMethod="resize" fadeDuration={0}
    onError={() => {complete?.(); failedImages.set(uri, Date.now() + 600000); if (failedImages.size > 512) failedImages.delete(failedImages.keys().next().value!); retry(old => new Set(old).add(uri));}}
    onLoadEnd={() => complete?.()} style={{width: '100%', height: '100%', opacity: muted ? 0.5 : 1}} />;
}

// Original geometric illustrations drawn with native primitives. No remote images,
// fonts or third-party assets: the complete catalog remains available offline.
const palettes = {
  orbit: { sky: '#15263E', light: '#E8C697', land: '#54728A', glow: '#345A79' },
  dunes: { sky: '#735344', light: '#F8DCAC', land: '#C58D62', glow: '#986F52' },
  forest: {
    sky: '#163B3B',
    light: '#B9C9A6',
    land: '#285957',
    glow: '#467975',
  },
  city: { sky: '#211D42', light: '#E8A6C8', land: '#453B6A', glow: '#745081' },
  ocean: { sky: '#194C64', light: '#D5E4E5', land: '#3E8296', glow: '#6DA9B3' },
  moon: { sky: '#303858', light: '#EFDBBE', land: '#535D80', glow: '#727A9B' },
};
export const Artwork = React.memo(function ArtworkView(props: {kind: Media['artwork']; muted?: boolean; fit?: 'cover' | 'contain'}) {
  if (!props.kind) return <View style={{flex: 1, backgroundColor: theme.colors.surface}} />;
  if (typeof props.kind === 'object') return <RemoteArtwork uri={props.kind.uri} fallbackUris={props.kind.fallbackUris} muted={props.muted} fit={props.fit} />;
  return <GeometricArtwork kind={props.kind} muted={props.muted} />;
});
const GeometricArtwork = React.memo(function ArtworkDrawing({
  kind,
  muted = false,
}: {
  kind: keyof typeof palettes;
  muted?: boolean;
}) {
  const palette = palettes[kind];
  const [size, setSize] = useState({ width: 480, height: 270 });
  const scale = Math.max(size.width / 480, size.height / 270);
  return (
    <View
      onLayout={event => {
        const { width, height } = event.nativeEvent.layout;
        if (width > 0 && height > 0) {
          setSize(previous =>
            previous.width === width && previous.height === height
              ? previous
              : { width, height },
          );
        }
      }}
      testID={`artwork-${kind}`}
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: palette.sky,
          overflow: 'hidden',
          opacity: muted ? 0.22 : 1,
        },
      ]}
    >
      <View
        style={{
          position: 'absolute',
          width: 480,
          height: 270,
          left: (size.width - 480) / 2,
          top: (size.height - 270) / 2,
          transform: [{ scale }],
        }}
      >
        {Array.from({ length: 26 }, (_, index) => (
          <View
            key={index}
            style={{
              position: 'absolute',
              width: index % 4 === 0 ? 2 : 1,
              height: index % 4 === 0 ? 2 : 1,
              backgroundColor: palette.light,
              opacity: 0.25 + (index % 4) * 0.15,
              left: `${(index * 37 + 13) % 100}%`,
              top: `${(index * 23 + 4) % 72}%`,
            }}
          />
        ))}
        <View
          style={{
            position: 'absolute',
            width: 290,
            height: 290,
            borderRadius: 145,
            backgroundColor: palette.glow,
            opacity: 0.3,
            top: '-12%',
            right: '-4%',
          }}
        />
        {(kind === 'orbit' || kind === 'moon') && (
          <>
            <View
              style={{
                position: 'absolute',
                width: 210,
                height: 210,
                borderRadius: 105,
                backgroundColor: palette.light,
                top: '9%',
                right: '13%',
              }}
            />
            <View
              style={{
                position: 'absolute',
                width: 205,
                height: 205,
                borderRadius: 103,
                backgroundColor: palette.sky,
                top: '4%',
                right: '9%',
              }}
            />
            <View
              style={{
                position: 'absolute',
                width: '140%',
                height: 20,
                backgroundColor: palette.land,
                top: '61%',
                left: '-20%',
                opacity: 0.7,
                transform: [{ rotate: '-23deg' }],
              }}
            />
            <View
              style={{
                position: 'absolute',
                width: 18,
                height: 52,
                borderWidth: 2,
                borderColor: palette.light,
                top: '37%',
                left: '32%',
                transform: [{ rotate: '28deg' }],
              }}
            />
            <View
              style={{
                position: 'absolute',
                width: 62,
                height: 15,
                backgroundColor: palette.land,
                top: '43%',
                left: '27%',
                transform: [{ rotate: '28deg' }],
              }}
            />
          </>
        )}
        {(kind === 'dunes' || kind === 'ocean') && (
          <>
            <View
              style={{
                position: 'absolute',
                width: 75,
                height: 75,
                borderRadius: 40,
                backgroundColor: palette.light,
                top: '14%',
                right: '21%',
              }}
            />
            {[0, 1, 2].map(i => (
              <View
                key={i}
                style={{
                  position: 'absolute',
                  width: '150%',
                  height: '90%',
                  backgroundColor: i === 1 ? palette.glow : palette.land,
                  top: `${47 + i * 18}%`,
                  left: `${-35 + i * 10}%`,
                  transform: [{ rotate: `${i % 2 === 0 ? -12 : 14}deg` }],
                }}
              />
            ))}
          </>
        )}
        {kind === 'forest' &&
          Array.from({ length: 13 }, (_, i) => (
            <View
              key={i}
              style={{
                position: 'absolute',
                left: `${i * 9 - 5}%`,
                top: `${20 + (i % 4) * 9}%`,
                width: 0,
                height: 0,
                borderLeftWidth: 50 + (i % 3) * 10,
                borderRightWidth: 50 + (i % 3) * 10,
                borderBottomWidth: 240,
                borderLeftColor: 'transparent',
                borderRightColor: 'transparent',
                borderBottomColor: i % 2 === 0 ? palette.land : palette.glow,
                opacity: 0.8,
              }}
            />
          ))}
        {kind === 'city' &&
          Array.from({ length: 14 }, (_, i) => (
            <View
              key={i}
              style={{
                position: 'absolute',
                width: 34,
                height: `${30 + ((i * 17) % 50)}%`,
                bottom: 0,
                left: `${i * 8}%`,
                backgroundColor: i % 2 ? palette.land : palette.glow,
                borderTopColor: palette.light,
                borderTopWidth: i % 3 === 0 ? 2 : 0,
              }}
            >
              {[0, 1, 2, 3].map(j => (
                <View
                  key={j}
                  style={{
                    width: 4,
                    height: 3,
                    backgroundColor: palette.light,
                    opacity: 0.7,
                    margin: 8,
                  }}
                />
              ))}
            </View>
          ))}
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: '38%',
            backgroundColor: palettes[kind].sky,
            opacity: 0.36,
          }}
        />
      </View>
    </View>
  );
});
