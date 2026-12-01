import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  AccessibilityInfo,
  Animated,
  AppState,
  Easing,
  StyleSheet,
  View,
} from 'react-native';
import type {StyleProp, ViewStyle} from 'react-native';
import {theme} from './theme';

const MotionContext = createContext(true);
export const slideEasing = Easing.bezier(0.2, 0, 0.2, 1);
export const useMotion = () => useContext(MotionContext);
export function MotionProvider({
  children,
  reduced = false,
}: React.PropsWithChildren<{reduced?: boolean}>) {
  const [systemReduced, setSystemReduced] = useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) {
        setSystemReduced(value);
      }
    });
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setSystemReduced,
    );
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  return (
    <MotionContext.Provider value={!reduced && !systemReduced}>
      {children}
    </MotionContext.Provider>
  );
}

/** Native-driven pivot around a left-hand hinge, interrupted safely on unmount. */
export function Turnstile({
  children,
  direction = 1,
  origin = {x: 0, y: 240},
}: React.PropsWithChildren<{
  direction?: number;
  origin?: {x: number; y: number};
}>) {
  const value = useRef(new Animated.Value(0)).current;
  const motion = useMotion();
  useEffect(() => {
    value.setValue(motion ? 0 : 1);
    const animation = Animated.timing(value, {
      toValue: 1,
      duration: theme.motion.turnstile,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    if (motion) {
      animation.start();
    }
    return () => animation.stop();
  }, [value, motion]);
  return (
    <Animated.View
      style={[
        styles.fill,
        {
          transformOrigin: [origin.x, origin.y, 0],
          transform: [
            {perspective: theme.motion.perspective},
            {
              rotateY: value.interpolate({
                inputRange: [0, 1],
                outputRange: [`${direction * -32}deg`, '0deg'],
              }),
            },
            {
              scale: value.interpolate({
                inputRange: [0, 1],
                outputRange: [0.94, 1],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Hubs slide into place. Screen-to-screen rotation is handled separately. */
export function Panorama({
  children,
  direction,
}: React.PropsWithChildren<{direction: number}>) {
  const value = useRef(new Animated.Value(0)).current;
  const motion = useMotion();
  useEffect(() => {
    value.setValue(motion ? 0 : 1);
    const animation = Animated.timing(value, {
      toValue: 1,
      duration: theme.motion.panorama,
      easing: slideEasing,
      useNativeDriver: true,
    });
    if (motion) {
      animation.start();
    }
    return () => animation.stop();
  }, [value, motion]);
  return (
    <View style={styles.fill}>
      <Animated.View
        style={[
          styles.fill,
          {
            transform: [
              {
                translateX: value.interpolate({
                  inputRange: [0, 1],
                  outputRange: [direction * 64, 0],
                }),
              },
            ],
          },
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );
}

/** A small successive slide, without rotating the menu's tile groups. */
export function MetroStagger({
  children,
  style,
  delay = 0,
}: React.PropsWithChildren<{style?: StyleProp<ViewStyle>; delay?: number}>) {
  const count = React.Children.count(children);
  const values = useRef<Animated.Value[]>([]).current;
  while (values.length < count) {
    values.push(new Animated.Value(1));
  }
  const motion = useMotion();
  useEffect(() => {
    const active = values.slice(0, count);
    active.forEach((value) => value.setValue(motion ? 0 : 1));
    if (!motion) {
      return;
    }
    const animation = Animated.sequence([
      Animated.delay(delay),
      Animated.stagger(
        28,
        active.map((value) =>
          Animated.timing(value, {
            toValue: 1,
            duration: 260,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ),
      ),
    ]);
    animation.start();
    return () => animation.stop();
  }, [count, delay, motion, values]);
  return (
    <View style={style}>
      {React.Children.map(children, (child, index) => (
        <Animated.View
          style={{
            transform: [
              {
                translateX: values[index]!.interpolate({
                  inputRange: [0, 1],
                  outputRange: [24, 0],
                }),
              },
            ],
          }}
        >
          {child}
        </Animated.View>
      ))}
    </View>
  );
}

export function LiveTile({
  front,
  back,
  paused = false,
}: {
  front: React.ReactNode;
  back: React.ReactNode;
  paused?: boolean;
}) {
  const motion = useMotion();
  const slide = useRef(new Animated.Value(0)).current;
  const [height, setHeight] = useState(0);
  const [foreground, setForeground] = useState(
    AppState.currentState === 'active',
  );
  const cycle = useRef({
    face: 'front' as 'front' | 'back',
    moving: false,
    remaining: 4200,
  });
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setForeground(state === 'active'),
    );
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (!motion) {
      slide.setValue(0);
      cycle.current = {face: 'front', moving: false, remaining: 4200};
      return;
    }
    if (paused || !foreground || height <= 0) {
      return;
    }
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let animation: Animated.CompositeAnimation | undefined;
    let deadline = Date.now();
    const run = () => {
      if (!active) {
        return;
      }
      const phase = cycle.current;
      deadline = Date.now() + phase.remaining;
      if (!phase.moving) {
        timer = setTimeout(() => {
          phase.moving = true;
          phase.remaining = 520;
          run();
        }, phase.remaining);
        return;
      }
      const target = phase.face === 'front' ? 1 : 0;
      animation = Animated.timing(slide, {
        toValue: target,
        duration: phase.remaining,
        easing: Easing.bezier(0.22, 0.8, 0.2, 1),
        useNativeDriver: true,
      });
      animation.start(({finished}) => {
        if (!active || !finished) {
          return;
        }
        phase.face = target === 1 ? 'back' : 'front';
        phase.moving = false;
        phase.remaining = target === 1 ? 3400 : 4200;
        run();
      });
    };
    run();
    return () => {
      active = false;
      cycle.current.remaining = Math.max(0, deadline - Date.now());
      if (timer) {
        clearTimeout(timer);
      }
      animation?.stop();
    };
  }, [motion, paused, foreground, height, slide]);
  return (
    <View
      style={styles.liveViewport}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
    >
      <Animated.View
        style={[
          styles.face,
          {
            transform: [
              {
                translateY: slide.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -height],
                }),
              },
            ],
          },
        ]}
      >
        {front}
      </Animated.View>
      <Animated.View
        style={[
          styles.face,
          {
            opacity: height > 0 ? 1 : 0,
            transform: [
              {
                translateY: slide.interpolate({
                  inputRange: [0, 1],
                  outputRange: [height, 0],
                }),
              },
            ],
          },
        ]}
      >
        {back}
      </Animated.View>
    </View>
  );
}
const styles = StyleSheet.create({
  fill: {flex: 1},
  liveViewport: {flex: 1, overflow: 'hidden'},
  face: {...StyleSheet.absoluteFillObject},
});
