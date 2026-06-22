import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

const HOLD_MS = 3000;
const SEGMENTS = 36;

const DAY = 86400000;
const PRESETS = [
  { label: '5 minutes', ms: 5 * 60000 },
  { label: '1.5 hours', ms: 1.5 * 3600000 },
  { label: '24 hours', ms: 24 * 3600000 },
  { label: '2 weeks', ms: 14 * DAY },
  { label: '3 months', ms: 3 * 30.44 * DAY },
  { label: '5 years', ms: 5 * 365.25 * DAY },
];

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

// Ticking clock — re-renders every `intervalMs` so elapsed displays stay live.
function useNow(intervalMs = 100) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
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

function Dropdown({ value, onSelect }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.dropdownWrap}>
      <Pressable style={styles.dropdownBtn} onPress={() => setOpen((o) => !o)}>
        <Text style={styles.dropdownText}>{value ? value.label : 'Set start time…'}</Text>
        <Text style={styles.dropdownCaret}>{open ? '▲' : '▼'}</Text>
      </Pressable>
      {open && (
        <View style={styles.dropdownList}>
          {PRESETS.map((opt) => (
            <Pressable
              key={opt.label}
              style={({ pressed }) => [
                styles.dropdownItem,
                pressed && styles.dropdownItemPressed,
              ]}
              onPress={() => {
                onSelect(opt);
                setOpen(false);
              }}
            >
              <Text style={styles.dropdownItemText}>{opt.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export default function App() {
  const now = useNow();

  const [topStart, setTopStart] = useState(null);
  const [bottomStart, setBottomStart] = useState(null);
  const [preset, setPreset] = useState(null);
  const [hold, setHold] = useState(0); // 0..1 hold progress

  const topMs = topStart == null ? 0 : Math.max(0, now - topStart);
  const bottomMs = bottomStart == null ? 0 : Math.max(0, now - bottomStart);

  const holdRef = useRef(null);

  const startHold = () => {
    clearInterval(holdRef.current);
    const start = Date.now();
    holdRef.current = setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / HOLD_MS);
      setHold(p);
      if (p >= 1) clearInterval(holdRef.current);
    }, 16);
  };

  const endHold = () => {
    clearInterval(holdRef.current);
    setHold(0);
  };

  const holding = hold > 0 && hold < 1;
  const secondsLeft = Math.ceil((HOLD_MS / 1000) * (1 - hold));

  return (
    <View style={styles.container}>
      <Dropdown
        value={preset}
        onSelect={(opt) => {
          setPreset(opt);
          setTopStart(Date.now() - opt.ms); // pretend it started `opt.ms` ago
        }}
      />

      {/* Top timer — set by tap (now) or by the dropdown preset */}
      <View style={styles.timerBlock}>
        <Text style={styles.timerLabel}>TAP TIMER</Text>
        <Text style={[styles.timer, topStart != null && styles.timerActive]}>
          {topStart == null ? '—' : relativeFromMs(topMs)}
        </Text>
      </View>

      <View style={styles.buttonArea}>
        <Pressable
          hitSlop={8}
          onPress={() => {
            setPreset(null);
            setTopStart(Date.now()); // reset & restart from now
          }}
          onLongPress={() => setBottomStart(Date.now())}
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
                    {holding && <Text style={styles.holdNumber}>{secondsLeft}</Text>}
                  </View>
                </View>
              </View>
            );
          }}
        </Pressable>

        {hold > 0 && <CountdownRing progress={hold} />}
      </View>

      {/* Bottom timer — set by a 3s long press */}
      <View style={styles.timerBlock}>
        <Text style={styles.timerLabel}>
          {holding ? `HOLD ${secondsLeft}` : 'HOLD TIMER'}
        </Text>
        <Text
          style={[
            styles.timer,
            styles.timerBottom,
            bottomStart != null && styles.timerActiveBottom,
          ]}
        >
          {bottomStart == null ? '—' : relativeFromMs(bottomMs)}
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

  // Dropdown
  dropdownWrap: {
    position: 'absolute',
    top: 70,
    width: 240,
    zIndex: 100,
  },
  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#23262d',
    borderWidth: 1,
    borderColor: '#3a3e47',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  dropdownText: { color: '#e7e9ee', fontSize: 16, fontWeight: '600' },
  dropdownCaret: { color: '#7d8088', fontSize: 12 },
  dropdownList: {
    marginTop: 6,
    backgroundColor: '#23262d',
    borderWidth: 1,
    borderColor: '#3a3e47',
    borderRadius: 10,
    overflow: 'hidden',
  },
  dropdownItem: { paddingVertical: 12, paddingHorizontal: 16 },
  dropdownItemPressed: { backgroundColor: '#2f333c' },
  dropdownItemText: { color: '#cdd0d6', fontSize: 15 },

  timerBlock: { alignItems: 'center', gap: 4 },
  timerLabel: {
    color: '#7d8088',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 4,
  },
  timer: {
    fontSize: 40,
    fontWeight: '800',
    color: '#54585f',
    letterSpacing: 0.5,
  },
  timerActive: { color: '#39d98a' },
  timerBottom: { color: '#54585f' },
  timerActiveBottom: { color: '#ffb43d' },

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
