import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { Footprints } from 'lucide-react-native';
import { colors } from '../theme';

export function StepRing({ steps, goal = 10000, size = 152 }: { steps: number; goal?: number; size?: number }) {
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(Math.max(steps / goal, 0), 1);
  const dashOffset = circumference * (1 - progress);

  return (
    <View style={[styles.ringWrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#333536"
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius - 10}
          stroke="#2d3129"
          strokeWidth={1}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.lime}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          fill="none"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.ringCenter}>
        <Footprints size={20} color={colors.lime} />
        <Text style={styles.ringValue} numberOfLines={1} adjustsFontSizeToFit>
          {steps.toLocaleString()}
        </Text>
        <Text style={styles.ringSub}>of {goal.toLocaleString()} steps</Text>
      </View>
    </View>
  );
}

export function MiniStepBars({ data, goal = 10000 }: { data: { day: string; steps: number }[]; goal?: number }) {
  return (
    <View style={styles.miniBars}>
      {data.map((d, i) => {
        const isLast = i === data.length - 1;
        const height = Math.max(5, Math.min(d.steps / Math.max(1, goal), 1) * 44);
        return (
          <View key={`${d.day}-${i}`} style={styles.miniBarCol}>
            <View style={[styles.miniBar, { height, backgroundColor: isLast ? colors.lime : '#647f44' }]} />
            <Text style={styles.miniBarLabel}>{d.day.charAt(0)}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function TrendAreaChart({
  data,
  unit = '',
}: {
  data: { label: string; value: number }[];
  unit?: string;
}) {
  const width = 320;
  const height = 165;
  const padLeft = 40;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(1, ...data.map(d => d.value));
  const niceMax = maxVal <= 10 ? Math.ceil(maxVal) : Math.ceil(maxVal / 10) * 10;

  const points = data.map((d, i) => {
    const x = padLeft + (data.length <= 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
    const y = padTop + plotH - (d.value / niceMax) * plotH;
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const gridLines = [0, 0.5, 1];

  return (
    <View style={styles.chartWrap}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id="formAreaFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={colors.lime} stopOpacity="0.32" />
            <Stop offset="100%" stopColor={colors.lime} stopOpacity="0.0" />
          </LinearGradient>
        </Defs>

        {gridLines.map(ratio => {
          const y = padTop + plotH - ratio * plotH;
          const val = Math.round(niceMax * ratio);
          const display = val >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : `${val}`;
          return (
            <React.Fragment key={ratio}>
              <Line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#2e312d"
                strokeDasharray="3 5"
                strokeWidth={1}
              />
              <SvgText x={padLeft - 6} y={y + 3} fontSize="10" fill="#92958d" textAnchor="end">
                {display}
              </SvgText>
            </React.Fragment>
          );
        })}

        {areaPath ? <Path d={areaPath} fill="url(#formAreaFill)" /> : null}
        {linePath ? <Path d={linePath} fill="none" stroke={colors.lime} strokeWidth={2.2} strokeLinejoin="round" /> : null}

        {points.map((p, i) => (
          <React.Fragment key={`${p.label}-${i}`}>
            <Circle cx={p.x} cy={p.y} r={p.value > 0 ? 3.5 : 2} fill={p.value > 0 ? colors.lime : '#59634e'} />
            <SvgText x={p.x} y={height - 6} fontSize="10" fill="#98989f" textAnchor="middle">
              {p.label}
            </SvgText>
          </React.Fragment>
        ))}
      </Svg>
      {data.some(d => d.value > 0) && (
        <View style={styles.chartSummaryRow}>
          <Text style={styles.chartSummaryText}>
            Peak: {Math.max(...data.map(d => d.value)).toLocaleString()}
            {unit ? ` ${unit}` : ''}
          </Text>
          <Text style={styles.chartSummaryText}>
            Latest: {data[data.length - 1]?.value.toLocaleString() ?? 0}
            {unit ? ` ${unit}` : ''}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ringWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  ringValue: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.text,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
  },
  ringSub: {
    fontSize: 10,
    color: colors.muted,
    marginTop: 2,
  },
  miniBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 62,
    gap: 6,
  },
  miniBarCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  miniBar: {
    width: 12,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  miniBarLabel: {
    fontSize: 9,
    color: '#848c7c',
    fontWeight: '600',
  },
  chartWrap: {
    marginTop: 12,
  },
  chartSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingHorizontal: 4,
  },
  chartSummaryText: {
    fontSize: 11,
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
});
