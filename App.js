import { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';

const HOLD_MS = 3000;
const SEGMENTS = 36;
const REVEAL_DELAY = 500; // hide countdown UI until pressed this long
const FADE_MS = 300; // then fade it in over this long
const STORAGE_KEY = 'button.timers.v1';

const DAY = 86400000;

const SEC = 1000;
const MIN = 60 * SEC;
const HOUR = 60 * MIN;
const WEEK = 7 * DAY;
const MONTH = 30.44 * DAY;
const YEAR = 365.25 * DAY;

const plural = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;

// Humanize an elapsed duration, drilling down one level of precision.
function relativeFromMs(ms) {
  if (ms < SEC) return 'Just now';

  if (ms < MIN) {
    return `${plural(Math.floor(ms / SEC), 'sec')} ago`;
  }
  if (ms < HOUR) {
    const m = Math.floor(ms / MIN);
    const s = Math.floor((ms % MIN) / SEC);
    return `${plural(m, 'min')} ${plural(s, 'sec')} ago`;
  }
  if (ms < DAY) {
    const h = Math.floor(ms / HOUR);
    const m = Math.floor((ms % HOUR) / MIN);
    return `${plural(h, 'hr')} ${plural(m, 'min')} ago`;
  }
  if (ms < WEEK) {
    const d = Math.floor(ms / DAY);
    const h = Math.floor((ms % DAY) / HOUR);
    const m = Math.floor((ms % HOUR) / MIN);
    return `${plural(d, 'day')} ${plural(h, 'hr')} ${plural(m, 'min')} ago`;
  }
  if (ms < MONTH) {
    const w = Math.floor(ms / WEEK);
    const d = Math.floor((ms % WEEK) / DAY);
    return `${plural(w, 'week')} ${plural(d, 'day')} ago`;
  }
  if (ms < YEAR) {
    const mo = Math.floor(ms / MONTH);
    const d = Math.floor((ms % MONTH) / DAY);
    return `${plural(mo, 'month')} ${plural(d, 'day')} ago`;
  }
  const y = Math.floor(ms / YEAR);
  const mo = Math.floor((ms % YEAR) / MONTH);
  const d = Math.floor((ms % MONTH) / DAY);
  return `${plural(y, 'year')} ${plural(mo, 'month')} ${plural(d, 'day')} ago`;
}

// Lightweight ticking clock. Only runs while `active` AND the app is
// foregrounded; otherwise no timers fire, so it costs nothing at rest.
function useNow(active, intervalMs = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;

    let id = null;
    const start = () => {
      if (!id) id = setInterval(() => setNow(Date.now()), intervalMs);
    };
    const stop = () => {
      if (id) {
        clearInterval(id);
        id = null;
      }
    };

    setNow(Date.now()); // snap to current time immediately
    start();

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setNow(Date.now()); // catch up after being backgrounded
        start();
      } else {
        stop();
      }
    });

    return () => {
      stop();
      sub.remove();
    };
  }, [active, intervalMs]);

  return now;
}

// Ring of segments that light up clockwise as `progress` (0..1) grows.
function CountdownRing({ progress }) {
  return (
    <View style={styles.ring} pointerEvents="none">
      {Array.from({ length: SEGMENTS }).map((_, i) => {
        const lit = i / SEGMENTS < progress;
        const angle = (i / SEGMENTS) * 360;
        return (
          <View
            key={i}
            style={[styles.segWrap, { transform: [{ rotate: `${angle}deg` }] }]}
          >
            <View style={[styles.seg, lit ? styles.segOn : styles.segOff]} />
          </View>
        );
      })}
    </View>
  );
}

export default function App() {
  const [tapStart, setTapStart] = useState(null);
  const [holdStart, setHoldStart] = useState(null);
  const [hold, setHold] = useState(0); // 0..1 hold progress
  const [hydrated, setHydrated] = useState(false);

  // Restore persisted start timestamps once, on launch.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) {
        try {
          const saved = JSON.parse(raw);
          if (typeof saved.tapStart === 'number') setTapStart(saved.tapStart);
          if (typeof saved.holdStart === 'number') setHoldStart(saved.holdStart);
        } catch {}
      }
      setHydrated(true);
    });
  }, []);

  // Persist start timestamps, debounced 1s. Only the start values change
  // (on tap / long-press), never the live tick — so this writes rarely.
  useEffect(() => {
    if (!hydrated) return;
    const id = setTimeout(() => {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ tapStart, holdStart }));
    }, 1000);
    return () => clearTimeout(id);
  }, [hydrated, tapStart, holdStart]);

  // Only tick the clock when at least one timer is running.
  const now = useNow(tapStart != null || holdStart != null);

  const tapMs = tapStart == null ? 0 : Math.max(0, now - tapStart);
  const holdMs = holdStart == null ? 0 : Math.max(0, now - holdStart);

  const holdRef = useRef(null);
  const pressStartRef = useRef(0);
  const uiOpacity = useRef(new Animated.Value(0)).current;

  const startHold = () => {
    clearInterval(holdRef.current);
    pressStartRef.current = Date.now();
    // Keep the countdown UI hidden, then fade it in after REVEAL_DELAY.
    uiOpacity.stopAnimation();
    uiOpacity.setValue(0);
    Animated.timing(uiOpacity, {
      toValue: 1,
      duration: FADE_MS,
      delay: REVEAL_DELAY,
      useNativeDriver: true,
    }).start();

    const start = Date.now();
    holdRef.current = setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / HOLD_MS);
      setHold(p);
      if (p >= 1) clearInterval(holdRef.current);
    }, 16);
  };

  const endHold = () => {
    clearInterval(holdRef.current);
    uiOpacity.stopAnimation();
    uiOpacity.setValue(0);
    setHold(0);
  };

  const holding = hold > 0 && hold < 1;
  const secondsLeft = Math.ceil((HOLD_MS / 1000) * (1 - hold));

  return (
    <View style={styles.container}>
      {/* Tap timer — set by a normal press */}
      <View style={styles.timerBlock}>
        <Text style={styles.timerLabel}>TAP TIMER</Text>
        <Text style={[styles.timer, tapStart != null && styles.tapActive]}>
          {tapStart == null ? '—' : relativeFromMs(tapMs)}
        </Text>
      </View>

      <View style={styles.buttonArea}>
        <Pressable
          hitSlop={8}
          onPress={() => {
            // Once held past the reveal threshold, releasing is a no-op for
            // the tap timer — same as letting the 3s long-press complete.
            if (Date.now() - pressStartRef.current >= REVEAL_DELAY) return;
            setTapStart(Date.now()); // reset & restart from now
          }}
          onLongPress={() => setHoldStart(Date.now())}
          onPressIn={startHold}
          onPressOut={endHold}
          delayLongPress={HOLD_MS}
        >
          {({ pressed }) => {
            const lift = pressed ? 4 : 16;
            return (
              <View style={[styles.housing, pressed && styles.housingPressed]}>
                <View style={styles.recess}>
                  <View style={styles.base} />
                  <View style={[styles.cap, { transform: [{ translateY: -lift }] }]}>
                    <View style={[styles.gloss, { opacity: pressed ? 0.3 : 0.55 }]} />
                    <View style={[styles.spec, { opacity: pressed ? 0.4 : 0.85 }]} />
                    <View style={styles.lowerShade} />
                    {holding && (
                      <Animated.Text style={[styles.holdNumber, { opacity: uiOpacity }]}>
                        {secondsLeft}
                      </Animated.Text>
                    )}
                  </View>
                </View>
              </View>
            );
          }}
        </Pressable>

        {hold > 0 && (
          <Animated.View
            style={[styles.ring, { opacity: uiOpacity }]}
            pointerEvents="none"
          >
            <CountdownRing progress={hold} />
          </Animated.View>
        )}
      </View>

      {/* Hold timer — set by a 3s long press */}
      <View style={styles.timerBlock}>
        <Text style={styles.timerLabel}>
          {holding ? `HOLD ${secondsLeft}` : 'HOLD TIMER'}
        </Text>
        <Text
          style={[
            styles.timer,
            holdStart != null && styles.holdActive,
          ]}
        >
          {holdStart == null ? '—' : relativeFromMs(holdMs)}
        </Text>
      </View>

      <StatusBar style="auto" />
    </View>
  );
}

const HOUSING = 210;
const RECESS = 176;
const BTN = 150;
const RING = 250;
const SEG_H = 16;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#15171c',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },

  timerBlock: { alignItems: 'center', gap: 4 },
  timerLabel: {
    color: '#7d8088',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 4,
  },
  timer: {
    fontSize: 24,
    fontWeight: '700',
    color: '#54585f',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  tapActive: { color: '#39d98a' },
  holdActive: { color: '#ffb43d' },

  buttonArea: {
    width: RING,
    height: RING,
    alignItems: 'center',
    justifyContent: 'center',
  },

  ring: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  segWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
  },
  seg: { width: 4, height: SEG_H, borderRadius: 2 },
  segOff: { backgroundColor: '#2a2d34' },
  segOn: {
    backgroundColor: '#ffb43d',
    shadowColor: '#ffb43d',
    shadowOpacity: 0.9,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
  },

  housing: {
    width: HOUSING,
    height: HOUSING,
    borderRadius: HOUSING / 2,
    backgroundColor: '#c8ccd2',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#9aa0a8',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.5,
    shadowRadius: 18,
    elevation: 14,
  },
  housingPressed: {
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  recess: {
    width: RECESS,
    height: RECESS,
    borderRadius: RECESS / 2,
    backgroundColor: '#160606',
    alignItems: 'center',
    justifyContent: 'center',
  },
  base: {
    position: 'absolute',
    width: BTN,
    height: BTN,
    borderRadius: BTN / 2,
    backgroundColor: '#7d0a06',
  },
  cap: {
    width: BTN,
    height: BTN,
    borderRadius: BTN / 2,
    backgroundColor: '#e21b13',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  gloss: {
    position: 'absolute',
    top: 14,
    alignSelf: 'center',
    width: BTN * 0.74,
    height: BTN * 0.42,
    borderRadius: BTN,
    backgroundColor: '#ff7d72',
  },
  spec: {
    position: 'absolute',
    top: 24,
    left: 36,
    width: 40,
    height: 22,
    borderRadius: 20,
    backgroundColor: '#ffffff',
  },
  lowerShade: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    width: BTN,
    height: BTN * 0.4,
    borderBottomLeftRadius: BTN / 2,
    borderBottomRightRadius: BTN / 2,
    backgroundColor: 'rgba(90,0,0,0.35)',
  },
  holdNumber: {
    fontSize: 80,
    fontWeight: '900',
    color: '#fff',
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
});
