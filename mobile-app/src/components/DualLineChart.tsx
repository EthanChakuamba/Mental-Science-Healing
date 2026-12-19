import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, G, Line, Text as SvgText } from 'react-native-svg';
import Animated, { useSharedValue, useAnimatedProps, withTiming, Easing } from 'react-native-reanimated';
import { COLORS, FONTS } from '../theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export type ChartPoint = { date: string; vitality: number | null; obstruction: number | null };

type Props = {
  /** chronological data (oldest first) */
  data: ChartPoint[];
  height?: number;
};

/**
 * Dual-line progress chart: obstruction falling vs vitality rising.
 * Lines draw themselves with a dash-reveal animation on mount.
 */
export default function DualLineChart({ data, height = 200 }: Props) {
  const width = 320;
  const padding = { top: 16, right: 12, bottom: 26, left: 30 };
  const reveal = useSharedValue(1); // 1 = fully hidden (dashoffset = len), animates to 0

  const geometry = useMemo(() => {
    const points = data.filter((d) => d.vitality !== null || d.obstruction !== null);
    if (points.length < 2) return null;
    const n = points.length;
    const innerW = width - padding.left - padding.right;
    const innerH = height - padding.top - padding.bottom;
    const x = (i: number) => padding.left + (innerW * i) / (n - 1);
    const y = (v: number) => padding.top + innerH * (1 - Math.max(0, Math.min(100, v)) / 100);

    const pathFor = (pick: (p: ChartPoint) => number | null) => {
      // smooth-ish polyline through available points
      let d = '';
      let started = false;
      points.forEach((p, i) => {
        const v = pick(p);
        if (v === null) return;
        d += `${started ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
        started = true;
      });
      return started ? d : null;
    };

    return {
      vitality: pathFor((p) => p.vitality),
      obstruction: pathFor((p) => p.obstruction),
      x,
      n,
    };
  }, [data, height]);

  const revealProps = useAnimatedProps(() => ({ strokeDashoffset: 800 * reveal.value }));

  useEffect(() => {
    reveal.value = 1;
    reveal.value = withTiming(0, { duration: 1200, easing: Easing.out(Easing.cubic) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  if (!geometry || (!geometry.vitality && !geometry.obstruction)) {
    return (
      <View style={[styles.empty, { height }]}>
        <Text style={styles.emptyText}>Log at least two days to see your trend lines.</Text>
      </View>
    );
  }

  const tickLabels = [0, 50, 100];

  return (
    <View style={{ height, width: '100%', alignItems: 'center' }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`}>
        {/* horizontal gridlines */}
        {tickLabels.map((t) => {
          const innerH = height - padding.top - padding.bottom;
          const yy = padding.top + innerH * (1 - t / 100);
          return (
            <G key={t}>
              <Line x1={padding.left} x2={width - padding.right} y1={yy} y2={yy} stroke={COLORS.sageMist} strokeWidth={1} />
              <SvgText x={padding.left - 6} y={yy + 3} fontSize={9} fill={COLORS.muted} textAnchor="end">
                {t}
              </SvgText>
            </G>
          );
        })}

        {geometry.obstruction && (
          <AnimatedPath
            d={geometry.obstruction}
            stroke={COLORS.terracotta}
            strokeWidth={2.5}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={800}
            animatedProps={revealProps}
          />
        )}
        {geometry.vitality && (
          <AnimatedPath
            d={geometry.vitality}
            stroke={COLORS.forest}
            strokeWidth={2.5}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={800}
            animatedProps={revealProps}
          />
        )}

        {/* x labels: first, middle, last */}
        {data.length > 1 &&
          [0, Math.floor((data.length - 1) / 2), data.length - 1].map((idx, i) => (
            <SvgText
              key={i}
              x={geometry.x!(idx)}
              y={height - 8}
              fontSize={9}
              fill={COLORS.muted}
              textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}
            >
              {formatDay(data[idx].date)}
            </SvgText>
          ))}
      </Svg>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: COLORS.forest }]} />
          <Text style={styles.legendText}>Vitality rising</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: COLORS.terracotta }]} />
          <Text style={styles.legendText}>Obstruction falling</Text>
        </View>
      </View>
    </View>
  );
}

function formatDay(dateIso: string): string {
  const d = new Date(dateIso);
  if (Number.isNaN(d.getTime())) return dateIso;
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  emptyText: { fontFamily: FONTS.body, fontSize: 13, color: COLORS.muted, textAlign: 'center' },
  legend: { flexDirection: 'row', gap: 18, marginTop: 2, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 3, borderRadius: 2 },
  legendText: { fontFamily: FONTS.body, fontSize: 11, color: COLORS.muted },
});
