import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  findNodeHandle,
} from 'react-native';
import type {StyleProp, ViewStyle} from 'react-native';
import {theme} from './theme';
import {playInterfaceSound} from './InterfaceAudio';
import {useMotion} from './Motion';
import {hasHorizontalNeighbor, hasNeighborAbove} from './FocusGeometry';
import type {FocusDirection, FocusRect} from './FocusGeometry';
import {
  NativeFocusSurface,
  nativeFocusFeedback,
  nativeControlFeedback,
} from './NativeFocusSurface';

export type FocusMemory = {current: Record<string, string>};
/** One initial batch for the app session; page remounts cannot reopen it. */
export class StartupEntrance {
  private open = true;
  constructor(private readonly group: string) {}
  claim(group: string) {
    return this.open && group === this.group;
  }
  close() {
    this.open = false;
  }
}
export type TileRect = FocusRect;
type Target = React.ElementRef<typeof Pressable>;
export interface FocusNavigator {
  readonly group: string;
  hasNeighbor(id: string, direction: FocusDirection): boolean;
  target(id: string): Target | undefined;
  request(id?: string): boolean;
  resolve(
    id?: string,
    fallback?: string,
  ): {id: string; target: Target} | undefined;
  boundaries(
    left: Target | null,
    right: Target | null,
    bar?: Target | null,
  ): void;
}
class NativeFocusRegistry implements FocusNavigator {
  private targets = new Map<string, Target>();
  private primary = new Set<string>();
  private rects = new Map<string, FocusRect>();
  private notification: ReturnType<typeof setTimeout> | undefined;
  private boundaryTargets: {left: Target | null; right: Target | null} = {
    left: null,
    right: null,
  };
  private barTarget: Target | null = null;
  private links = new Map<string, {left: number; right: number; up: number}>();
  private entranceOrder = new Map<string, number>();
  entranceIndex(id: string) {
    const known = this.entranceOrder.get(id);
    if (known !== undefined) return known;
    const index = this.entranceOrder.size;
    this.entranceOrder.set(id, index);
    return index;
  }
  dispose() {
    clearTimeout(this.notification);
    this.notification = undefined;
    this.targets.clear();
    this.primary.clear();
    this.rects.clear();
    this.links.clear();
    this.entranceOrder.clear();
    this.boundaryTargets = {left: null, right: null};
    this.barTarget = null;
  }
  boundaries(
    left: Target | null,
    right: Target | null,
    bar: Target | null = this.barTarget,
  ) {
    if (this.nativeGeometry) return;
    this.boundaryTargets = {left, right};
    this.barTarget = bar;
    // One batched pass, and native writes only when a link actually changes.
    for (const [id, target] of this.targets) {
      const link = {
        up:
          this.rects.size === this.targets.size &&
          !hasNeighborAbove(this.rects, id) &&
          bar
            ? findNodeHandle(bar) ?? -1
            : -1,
        left:
          !this.hasNeighbor(id, 'left') && left
            ? findNodeHandle(left) ?? -1
            : -1,
        right:
          !this.hasNeighbor(id, 'right') && right
            ? findNodeHandle(right) ?? -1
            : -1,
      };
      const previous = this.links.get(id);
      if (
        previous?.left === link.left &&
        previous.right === link.right &&
        previous.up === link.up
      ) {
        continue;
      }
      this.links.set(id, link);
      target.setNativeProps({
        nextFocusLeft: link.left,
        nextFocusRight: link.right,
        nextFocusUp: link.up,
      });
    }
  }
  private notify() {
    if (this.notification !== undefined) {
      return;
    }
    this.notification = setTimeout(() => {
      this.notification = undefined;
      if (this.targets.size > 0) {
        this.changed();
        if (this.boundaryTargets.left || this.boundaryTargets.right) {
          this.boundaries(
            this.boundaryTargets.left,
            this.boundaryTargets.right,
          );
        }
      }
    }, 0);
  }
  constructor(
    readonly group: string,
    readonly rail: boolean,
    private changed: () => void,
    private nativeGeometry = false,
  ) {}
  register(id: string, target: Target, primary = true) {
    this.targets.set(id, target);
    if (primary) {
      this.primary.add(id);
    }
    this.measureTarget(id, target);
    this.notify();
    return () => {
      this.targets.delete(id);
      this.primary.delete(id);
      this.rects.delete(id);
      this.links.delete(id);
      queueMicrotask(() => {
        if (this.targets.size > 0) {
          this.notify();
        }
      });
    };
  }
  update(id: string, rect: FocusRect) {
    if (!this.targets.has(id)) {
      return;
    }
    const previous = this.rects.get(id);
    if (
      previous &&
      previous.x === rect.x &&
      previous.y === rect.y &&
      previous.width === rect.width &&
      previous.height === rect.height
    ) {
      return;
    }
    this.rects.set(id, rect);
    this.notify();
  }
  private measureTarget(id: string, target: Target) {
    if (this.nativeGeometry) return;
    target.measureInWindow((x, y, width, height) => {
      if (this.targets.get(id) === target && width > 0 && height > 0) {
        this.update(id, {x, y, width, height});
      }
    });
  }
  refresh() {
    for (const [id, target] of this.targets) {
      this.measureTarget(id, target);
    }
  }
  hasNeighbor(id: string, direction: FocusDirection) {
    if (this.rects.size !== this.targets.size) {
      return true;
    }
    return hasHorizontalNeighbor(this.rects, id, direction);
  }
  target(id: string) {
    return this.targets.get(id);
  }
  request(id?: string) {
    const entry = this.resolve(id);
    if (!entry) {
      return false;
    }
    entry.target.requestTVFocus?.();
    return true;
  }
  resolve(id?: string, fallback?: string) {
    const key =
      id && this.targets.has(id)
        ? id
        : fallback && this.targets.has(fallback)
        ? fallback
        : this.primary.values().next().value;
    const target = key ? this.targets.get(key) : undefined;
    return key && target ? {id: key, target} : undefined;
  }
}

type ScopeProps = {
  memory: FocusMemory;
  group: string;
  initial: string;
  direction: React.RefObject<string>;
  onFocus?: (id: string) => void;
  acceptFocus?: (id: string) => boolean;
  onActivate?: (id: string, rect?: TileRect) => void;
  transitionCancel?: {current: (() => void) | null};
  rail?: boolean;
  autoRestore?: boolean;
  interaction?: React.RefObject<number>;
  navigatorRef?: React.RefObject<FocusNavigator | null>;
  onGeometry?: () => void;
  enabled?: boolean;
  nativeGeometry?: boolean;
  startupEntrance?: StartupEntrance;
};
const FocusContext = createContext<
  (ScopeProps & {registry: NativeFocusRegistry}) | null
>(null);
export function FocusScope({
  children,
  ...props
}: React.PropsWithChildren<ScopeProps>) {
  const changed = useRef(props.onGeometry);
  changed.current = props.onGeometry;
  const registry = useMemo(
    () =>
      new NativeFocusRegistry(
        props.group,
        props.rail ?? false,
        () => changed.current?.(),
        props.nativeGeometry,
      ),
    [props.group, props.rail, props.nativeGeometry],
  );
  if (props.navigatorRef) {
    props.navigatorRef.current = registry;
  }
  const motion = useMotion();
  useEffect(() => () => registry.dispose(), [registry]);
  const restore = useRef(props.autoRestore);
  restore.current = props.autoRestore;
  const {group, memory, initial, interaction, navigatorRef} = props;
  useEffect(() => {
    if (navigatorRef) {
      navigatorRef.current = registry;
    }
    // Hub restoration belongs to the panorama completion, with no second timer.
    if (restore.current === false || props.enabled === false) {
      return;
    }
    const epoch = interaction?.current;
    const timer = setTimeout(
      () => {
        registry.refresh();
        if (restore.current === false || props.enabled === false) {
          return;
        }
        if (epoch !== interaction?.current) {
          return;
        }
        const wanted = memory.current[group];
        registry.request(wanted && registry.target(wanted) ? wanted : initial);
      },
      motion ? 360 : 0,
    );
    return () => clearTimeout(timer);
  }, [
    registry,
    group,
    memory,
    initial,
    props.enabled,
    interaction,
    navigatorRef,
    motion,
  ]);
  return (
    <FocusContext.Provider value={{...props, registry}}>
      {children}
    </FocusContext.Provider>
  );
}

export type MetroTileProps = React.PropsWithChildren<{
  id: string;
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  selected?: boolean;
  onFocused?: () => void;
  onBlurred?: () => void;
  variant?: 'tile' | 'control' | 'text';
  focusRole?: 'tile' | 'action' | 'filter' | 'tool';
  focusable?: boolean;
  intent?: 'content' | 'navigation' | 'command';
  rememberFocus?: boolean;
  registerFocus?: boolean;
  focusRef?: React.RefObject<Target | null>;
  sound?: 'select' | 'tile-select' | false;
}>;
export function MetroTile({
  id,
  label,
  onPress,
  children,
  style,
  selected,
  onFocused,
  onBlurred,
  variant = 'tile',
  focusRole = variant === 'tile'
    ? 'tile'
    : variant === 'text'
    ? 'tool'
    : 'action',
  focusable = true,
  intent = 'command',
  rememberFocus = true,
  registerFocus = rememberFocus,
  focusRef,
  sound = variant === 'tile' ? 'tile-select' : 'select',
}: MetroTileProps) {
  const scope = useContext(FocusContext);
  const motion = useMotion();
  const localRef = useRef<Target>(null);
  const nativeRef = focusRef ?? localRef;
  const rect = useRef<TileRect | undefined>(undefined);
  const activation = useRef<{cancel: () => void} | null>(null);
  const [focused, setFocused] = useState(false);
  const [turning, setTurning] = useState(false);
  const exitRotation = useRef(new Animated.Value(0)).current;
  const focusScale = useRef(new Animated.Value(1)).current;
  const outlineOpacity = useRef(new Animated.Value(0)).current;
  const outlineShown = useRef(false);
  const [outlineVisible, setOutlineVisible] = useState(false);
  const scaleTarget = useRef(1);
  const tileFocused = focused && variant === 'tile' && scope?.enabled !== false;
  const nativeFeedback =
    nativeFocusFeedback && (variant === 'tile' || nativeControlFeedback);
  const Surface = nativeFeedback ? NativeFocusSurface! : Animated.View;
  const entranceIndex =
    variant === 'tile' ? scope?.registry.entranceIndex(id) ?? 0 : 0;
  const startupEntrance = scope?.startupEntrance;
  const [entranceAllowed] = useState(
    () =>
      variant === 'tile' && startupEntrance?.claim(scope?.group ?? '') === true,
  );
  useEffect(() => {
    // All tiles in this committed batch have already claimed their entrance.
    // Keep each claim stable while closing the session to all future mounts.
    if (entranceAllowed) startupEntrance?.close();
  }, [entranceAllowed, startupEntrance]);
  useEffect(() => {
    if (nativeFeedback) return;
    if (!motion) {
      outlineOpacity.setValue(tileFocused ? 1 : 0);
      outlineShown.current = tileFocused;
      setOutlineVisible(tileFocused);
      return;
    }
    if (!tileFocused && !outlineShown.current) {
      return;
    }
    if (tileFocused) {
      outlineShown.current = true;
      setOutlineVisible(true);
    }
    let cancelled = false;
    const animation = Animated.timing(outlineOpacity, {
      toValue: tileFocused ? 1 : 0,
      duration: tileFocused ? 90 : 70,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    animation.start(({finished}) => {
      if (finished && !cancelled && !tileFocused) {
        outlineShown.current = false;
        setOutlineVisible(false);
      }
    });
    return () => {
      cancelled = true;
      animation.stop();
    };
  }, [tileFocused, motion, outlineOpacity, nativeFeedback]);
  useEffect(() => {
    if (nativeFeedback) return;
    const target = tileFocused ? 1.015 : 1;
    if (!motion) {
      scaleTarget.current = target;
      focusScale.setValue(target);
      return;
    }
    if (scaleTarget.current === target) {
      return;
    }
    scaleTarget.current = target;
    const animation = Animated.timing(focusScale, {
      toValue: target,
      duration: 110,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [tileFocused, motion, focusScale, nativeFeedback]);
  // Preference is decided on entry, not again on every blur/focus render.
  const [preferred, setPreferred] = useState(
    !!scope &&
      scope.autoRestore !== false &&
      (scope.memory.current[scope.group] ?? scope.initial) === id,
  );
  const registry = scope?.registry;
  const measure = (updateGeometry = false) =>
    nativeRef.current?.measureInWindow((x, y, width, height) => {
      if (width <= 0 || height <= 0) {
        return;
      }
      rect.current = {x, y, width, height};
      if (registerFocus && updateGeometry) {
        registry?.update(id, rect.current);
      }
    });
  useEffect(() => {
    const node = nativeRef.current;
    if (node && registerFocus && scope?.enabled !== false) {
      return registry?.register(id, node, rememberFocus);
    }
  }, [id, nativeRef, registry, rememberFocus, registerFocus, scope?.enabled]);
  useEffect(() => () => activation.current?.cancel(), []);
  const activate = () => {
    if (scope?.enabled === false || activation.current) {
      return;
    }
    if (sound) playInterfaceSound(sound);
    const rotates = intent === 'content';
    if (rotates) measure();
    const commit = () => {
      scope?.onActivate?.(id, rotates ? rect.current : undefined);
      onPress();
    };
    if (!rotates || !motion) {
      commit();
      return;
    }
    const exit = Animated.parallel([
      Animated.timing(exitRotation, {
        toValue: 48,
        duration: 160,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    setTurning(true);
    let cancelled = false;
    const clear = () => {
      if (scope?.transitionCancel?.current === cancel) {
        scope.transitionCancel.current = null;
      }
      activation.current = null;
      setTurning(false);
    };
    const cancel = () => {
      cancelled = true;
      clear();
      exit.stop();
      exitRotation.setValue(0);
    };
    activation.current = {cancel};
    if (scope?.transitionCancel) {
      scope.transitionCancel.current = cancel;
    }
    exit.start(({finished}) => {
      if (!finished || cancelled) {
        return;
      }
      clear();
      commit();
    });
  };
  return (
    <Surface
      {...(nativeFeedback
        ? {
            feedbackEnabled: focusable && scope?.enabled !== false,
            feedbackStyle: variant === 'tile' ? 'tile' : 'control',
            motionEnabled: motion,
            frameColor: theme.colors.focus,
            focusColor: theme.colors.blue,
            ...(nativeControlFeedback
              ? {
                  entranceActive: entranceAllowed,
                  entranceDelay: Math.min(
                    entranceIndex * theme.motion.tileEntranceStagger,
                    theme.motion.tileEntranceMaxDelay,
                  ),
                  entranceDuration: theme.motion.tileEntrance,
                  entranceOffset: theme.motion.tileEntranceOffset,
                }
              : {}),
          }
        : {})}
      style={[
        variant === 'tile' && styles.tile,
        style,
        {
          ...(nativeFeedback ? {} : {zIndex: tileFocused ? 100 : 0}),
          transform: [
            ...(nativeFeedback ? [] : [{scale: focusScale}]),
            ...(turning
              ? [
                  {perspective: theme.motion.perspective},
                  {
                    rotateY: exitRotation.interpolate({
                      inputRange: [0, 90],
                      outputRange: ['0deg', '90deg'],
                    }),
                  },
                ]
              : []),
          ],
        },
      ]}
    >
      <Pressable
        android_disableSound
        ref={nativeRef}
        testID={id}
        nativeID={
          'skyplay-focus-' +
          focusRole +
          '-' +
          (scope?.group ?? 'global') +
          '-' +
          id
        }
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{selected: !!selected}}
        hasTVPreferredFocus={preferred && scope?.enabled !== false}
        focusable={focusable && scope?.enabled !== false}
        tvParallaxProperties={{enabled: false}}
        onLayout={scope?.nativeGeometry ? undefined : () => measure(true)}
        onFocus={() => {
          if (scope?.enabled === false || scope?.acceptFocus?.(id) === false) {
            return;
          }
          setPreferred(false);
          if (!scope?.nativeGeometry) measure();
          if (registerFocus && !scope?.nativeGeometry) {
            registry?.refresh();
          }
          if (!nativeFeedback) setFocused(true);
          if (scope) {
            if (rememberFocus) {
              scope.memory.current[scope.group] = id;
            }
            scope.onFocus?.(id);
          }
          onFocused?.();
        }}
        onBlur={() => {
          activation.current?.cancel();
          if (!nativeFeedback) setFocused(false);
          onBlurred?.();
        }}
        onPressIn={intent === 'content' ? () => measure() : undefined}
        onPress={activate}
        style={[
          styles.pressable,
          focused && variant === 'control' && styles.controlFocus,
          focused && variant === 'text' && styles.controlFocus,
        ]}
      >
        {children}
      </Pressable>
      {!nativeFeedback && outlineVisible && variant === 'tile' && (
        <Animated.View
          testID={'focus-frame-' + id}
          pointerEvents="none"
          style={[styles.focusOutline, {opacity: outlineOpacity}]}
        />
      )}
    </Surface>
  );
}
const styles = StyleSheet.create({
  pressable: {flex: 1},
  tile: {backgroundColor: theme.colors.surface},
  controlFocus: {backgroundColor: theme.colors.blue},
  focusOutline: {
    position: 'absolute',
    top: -4,
    right: -4,
    bottom: -4,
    left: -4,
    borderWidth: 2,
    borderColor: theme.colors.focus,
  },
});
