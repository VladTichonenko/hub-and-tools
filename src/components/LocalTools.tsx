import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';
import { ink, mutedInk, useUnits } from '../theme';
import { formatBalance, type Operation, useWorkspace } from '../workspace';

const chartWidth = 124;
const chartHeight = 44;
const chartPadding = 4;
const visibleOperations = 8;
const openingCurveEndY = 3;
const openingCurve = 'M0 34 C5 34 7 31 10 32 S16 19 20 26 S25 16 29 22 S35 25 38 12 S43 18 46 19 S50 8 53 16 S57 27 62 21 S67 15 70 20 S75 24 78 26 S82 12 86 19 S90 26 94 18 S98 8 101 14 S106 7 110 8 S114 5 117 8 S120 6 124 3';
const formatBalanceChange = new Intl.NumberFormat('en-US', {
  style: 'percent',
  notation: 'compact',
  signDisplay: 'exceptZero',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function activityPlot(history: readonly number[]) {
  const withOpeningCurve = history.length <= visibleOperations;
  const recent = history.slice(-(visibleOperations + 1));
  const baseline = recent[0];
  const changes = recent.map((balance) => balance - baseline);
  const scale = Math.max(1, baseline * 0.02, ...changes.map(Math.abs));
  const startX = withOpeningCurve ? chartWidth : 0;
  const step = chartWidth / visibleOperations;
  const points = changes.map((change, index) => ({
    x: startX + index * step,
    y: openingCurveEndY - (change / scale) * (chartHeight - 2 * chartPadding),
  }));
  const segments = points.slice(1).map((next, index) => {
    const previous = points[index];
    const middle = (previous.x + next.x) / 2;
    return `C${middle} ${previous.y} ${middle} ${next.y} ${next.x} ${next.y}`;
  });

  const lastX = points[points.length - 1].x;
  const values = points.map(({ y }) => y);
  const padding = withOpeningCurve ? openingCurveEndY : chartPadding;
  const top = withOpeningCurve ? Math.min(0, Math.min(...values) - padding) : Math.min(...values) - padding;
  const bottom = withOpeningCurve
    ? Math.max(chartHeight, Math.max(...values) + padding)
    : Math.max(...values) + padding;
  const line = [withOpeningCurve ? openingCurve : `M0 ${points[0].y}`, ...segments].join(' ');

  return {
    line,
    area: `${line} L${lastX} ${bottom} L0 ${bottom} Z`,
    viewBox: `${lastX - chartWidth} ${top} ${chartWidth} ${bottom - top}`,
  };
}

function ActivityChart({ history }: { history: readonly number[] }) {
  const u = useUnits();
  const plot = useMemo(() => activityPlot(history), [history]);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Balance activity chart"
      style={[styles.chart, { height: u(42), top: u(65) }]}
    >
      <Svg width="100%" height="100%" viewBox={plot.viewBox} preserveAspectRatio="none">
        <Defs>
          <SvgGradient id="activity-fill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#36cdcc" stopOpacity="0.34" />
            <Stop offset="1" stopColor="#36cdcc" stopOpacity="0" />
          </SvgGradient>
        </Defs>
        <Path d={plot.area} fill="url(#activity-fill)" />
        <Path d={plot.line} fill="none" stroke="#44c1ca" strokeWidth={1.4} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

export function BalanceCard({ onAction }: { onAction: (action: Operation) => void }) {
  const u = useUnits();
  const { balance, balanceHistory } = useWorkspace();
  const previousBalance = balanceHistory[balanceHistory.length - 2];
  const change = balance - (previousBalance ?? balance);
  const ratio = previousBalance === undefined ? 0 : previousBalance === 0 ? null : change / previousBalance;
  let changeLabel = '—';
  if (ratio !== null) {
    changeLabel = change !== 0 && Math.abs(ratio) < 0.001
      ? `${change > 0 ? '+' : '-'}<0.1%`
      : formatBalanceChange.format(ratio);
  }
  const badgeColor = change > 0 ? '#27866f' : change < 0 ? '#a54063' : '#62598b';
  const [counter] = useState(() => new Animated.Value(0));
  const [displayBalance, setDisplayBalance] = useState(0);

  useEffect(() => {
    const listener = counter.addListener(({ value }) => setDisplayBalance(Math.round(value)));
    const animation = Animated.timing(counter, { toValue: balance, duration: 280, useNativeDriver: false });
    animation.start();
    return () => {
      animation.stop();
      counter.removeListener(listener);
    };
  }, [balance, counter]);

  return (
    <LinearGradient
      colors={['#714052', '#4d2b6b', '#184477', '#273969']}
      locations={[0, 0.32, 0.7, 1]}
      start={{ x: 0, y: 0.24 }}
      end={{ x: 1, y: 0.2 }}
      style={[styles.card, { minHeight: u(142), borderRadius: u(13), padding: u(8) }]}
    >
      <LinearGradient
        colors={['#bf523a46', '#1f4a7522', '#4d216482']}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.cardHeading}>
        <Text numberOfLines={1} style={[styles.title, { fontSize: u(11) }]}>Balance Tracker</Text>
        <Ionicons name="wallet" color="#e7b97e" size={u(11)} />
      </View>
      <Text style={[styles.secondary, { marginTop: u(3), fontSize: u(9) }]}>Balance</Text>
      <View style={[styles.balanceRow, { gap: u(4), height: u(22) }]}>
        <Text
          adjustsFontSizeToFit
          numberOfLines={1}
          style={[styles.balance, { fontSize: u(16) }]}
        >
          {formatBalance.format(displayBalance / 100)}
        </Text>
        <Text
          accessibilityLabel={ratio === null ? 'Balance change percentage unavailable from zero' : `Balance change ${changeLabel}`}
          numberOfLines={1}
          style={[styles.badge, { backgroundColor: badgeColor, paddingHorizontal: u(4), fontSize: u(7.6) }]}
        >
          {changeLabel}
        </Text>
      </View>
      <ActivityChart history={balanceHistory} />
      <View style={[styles.actions, { gap: u(6) }]}>
        {(['Top Up', 'Send'] as const).map((action) => (
          <Pressable
            key={action}
            accessibilityRole="button"
            onPress={() => onAction(action)}
            style={({ pressed }) => [
              styles.action,
              { height: u(30), paddingVertical: u(5), opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.actionFill}>
              <Text style={[styles.actionLabel, { fontSize: u(10) }]}>{action}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </LinearGradient>
  );
}

export function AnalyticsCard({ reduceMotion }: { reduceMotion: boolean }) {
  const u = useUnits();
  const { metricsReady } = useWorkspace();

  return (
    <LinearGradient
      colors={['#23263f', '#1d223b', '#242840']}
      style={[styles.card, { minHeight: u(142), borderRadius: u(13), padding: u(8) }]}
    >
      <Text style={[styles.title, { fontSize: u(11) }]}>Task Checklist</Text>
      <View style={[styles.tags, { gap: u(6), marginTop: u(10), marginBottom: u(8) }]}>
        <Text style={[styles.badge, styles.taskBadge, { backgroundColor: '#208b6e', fontSize: u(9) }]}>Active</Text>
        <Text style={[styles.badge, styles.taskBadge, { backgroundColor: '#916024', fontSize: u(9) }]}>Pending</Text>
      </View>
      <TaskProgress reduceMotion={reduceMotion} />
      <View style={[styles.metrics, { marginTop: u(18), gap: u(3) }]}>
        <View style={styles.metricRow}>
          <Text style={[styles.metric, { fontSize: u(9) }]}>API Status:</Text>
          <Text style={[styles.value, { fontSize: u(9) }]}>{metricsReady ? 'OK' : '…'}</Text>
        </View>
        <View style={styles.metricRow}>
          <Text numberOfLines={1} style={[styles.metric, { fontSize: u(8.7) }]}>App Performance:</Text>
          <Text style={[styles.value, { fontSize: u(9) }]}>{metricsReady ? '99.4%' : '…'}</Text>
        </View>
      </View>
    </LinearGradient>
  );
}

function TaskProgress({ showPercentage = false, reduceMotion }: { showPercentage?: boolean; reduceMotion: boolean }) {
  const u = useUnits();
  const { tasks } = useWorkspace();
  const completed = tasks.filter((task) => task.done).length;
  const percentage = tasks.length ? Math.round(100 * completed / tasks.length) : 0;
  const fraction = percentage / 100;
  const [fill] = useState(() => new Animated.Value(fraction));
  const labelSize = u(showPercentage ? 11 : 9);

  useEffect(() => {
    if (reduceMotion) {
      fill.setValue(fraction);
      return;
    }

    const animation = Animated.timing(fill, {
      toValue: fraction,
      duration: 360,
      easing: Easing.out(Easing.quad),
      isInteraction: false,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [fill, fraction, reduceMotion]);

  return (
    <View>
      <View style={styles.cardHeading}>
        <Text style={[styles.secondary, { fontSize: labelSize }]}>Progress</Text>
        {showPercentage ? (
          <Text style={[styles.value, { fontSize: labelSize }]}>{percentage}%</Text>
        ) : null}
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Task progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
        style={[styles.progressTrack, { height: u(showPercentage ? 5.5 : 4.5), marginTop: u(7) }]}
      >
        <Animated.View style={[styles.progressFill, { transform: [{ scaleX: fill }] }]}>
          <LinearGradient
            colors={['#536aff', '#45eaa0']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.progressGradient}
          />
        </Animated.View>
      </View>
    </View>
  );
}

export function TaskList({ showProgress = false, reduceMotion = false }: { showProgress?: boolean; reduceMotion?: boolean }) {
  const u = useUnits();
  const { tasks, toggleTask } = useWorkspace();
  return (
    <LinearGradient
      colors={['#302258', '#1d2447']}
      style={[styles.card, { borderRadius: u(13), padding: u(12), gap: u(5) }]}
    >
      <Text accessibilityRole="header" style={[styles.title, { fontSize: u(13) }]}>Task Checklist</Text>
      {showProgress ? (
        <View style={{ marginVertical: u(6) }}>
          <TaskProgress showPercentage reduceMotion={reduceMotion} />
        </View>
      ) : null}
      {tasks.map((task) => (
        <Pressable
          key={task.id}
          accessibilityRole="checkbox"
          accessibilityLabel={task.label}
          aria-checked={task.done}
          onPress={() => toggleTask(task.id)}
          style={({ pressed }) => [styles.task, { minHeight: u(34), gap: u(8), opacity: pressed ? 0.72 : 1 }]}
        >
          <TaskCheckmark done={task.done} size={u(18)} />
          <Text style={[styles.title, { fontSize: u(12) }]}>{task.label}</Text>
        </Pressable>
      ))}
    </LinearGradient>
  );
}

function TaskCheckmark({ done, size }: { done: boolean; size: number }) {
  const [progress] = useState(() => new Animated.Value(done ? 1 : 0));
  const [emptyOpacity] = useState(() => progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }));
  const [checkedScale] = useState(() => progress.interpolate({ inputRange: [0, 0.8, 1], outputRange: [0.72, 1.12, 1] }));

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: done ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [done, progress]);

  return (
    <View aria-hidden style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: emptyOpacity }]}>
        <Ionicons name="ellipse-outline" color="#aca2c3" size={size} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress, transform: [{ scale: checkedScale }] }]}>
        <Ionicons name="checkmark-circle" color="#59e9ae" size={size} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', borderWidth: 1, borderColor: '#d8c0ff23' },
  cardHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: ink, fontWeight: '600' },
  secondary: { color: mutedInk },
  balanceRow: { flexDirection: 'row', alignItems: 'center' },
  balance: { color: ink, fontWeight: '700', flexShrink: 1, fontVariant: ['tabular-nums'], letterSpacing: -0.35 },
  badge: { color: '#fff', fontWeight: '600', textAlign: 'center', borderRadius: 20, paddingVertical: 2, overflow: 'hidden', flexShrink: 0 },
  taskBadge: { flexBasis: 0, flexGrow: 1 },
  chart: { position: 'absolute', left: 0, right: 0 },
  actions: { flexDirection: 'row', marginTop: 'auto' },
  action: { flex: 1 },
  actionFill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#a18ed64f',
    borderRadius: 20,
  },
  actionLabel: { color: '#fff', fontWeight: '600' },
  tags: { flexDirection: 'row' },
  progressTrack: { backgroundColor: '#464760', borderRadius: 20, overflow: 'hidden' },
  progressFill: { ...StyleSheet.absoluteFill, transformOrigin: 'left center' },
  progressGradient: { flex: 1, borderRadius: 20 },
  metrics: { flexDirection: 'column' },
  metricRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  metric: { color: mutedInk, flexShrink: 1, letterSpacing: -0.15 },
  value: { color: ink, fontWeight: '600', textAlign: 'right' },
  task: { flexDirection: 'row', alignItems: 'center' },
});
