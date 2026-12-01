import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

export type TabIconName = 'sets' | 'scan' | 'collection' | 'settings';

/** 24pt line icons for the tab bar: binder grid, viewfinder, card stack, sliders. */
export function TabIcon({ name, color, size = 24 }: { name: TabIconName; color: string; size?: number }) {
  const s = { stroke: color, strokeWidth: 1.8, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'sets' && (
        <>
          <Rect x={3.5} y={3.5} width={7} height={7} rx={1.5} {...s} />
          <Rect x={13.5} y={3.5} width={7} height={7} rx={1.5} {...s} />
          <Rect x={3.5} y={13.5} width={7} height={7} rx={1.5} {...s} />
          <Rect x={13.5} y={13.5} width={7} height={7} rx={1.5} {...s} />
        </>
      )}
      {name === 'scan' && (
        <>
          <Path d="M3.5 8V5.5a2 2 0 0 1 2-2H8M16 3.5h2.5a2 2 0 0 1 2 2V8M20.5 16v2.5a2 2 0 0 1-2 2H16M8 20.5H5.5a2 2 0 0 1-2-2V16" {...s} />
          <Line x1={7.5} y1={12} x2={16.5} y2={12} {...s} />
        </>
      )}
      {name === 'collection' && (
        <>
          <Rect x={7} y={3.5} width={11} height={15} rx={1.8} {...s} />
          <Path d="M4.5 7v11.5a2 2 0 0 0 2 2h8.5" {...s} />
        </>
      )}
      {name === 'settings' && (
        <>
          <Line x1={4} y1={7} x2={20} y2={7} {...s} />
          <Line x1={4} y1={17} x2={20} y2={17} {...s} />
          <Circle cx={9} cy={7} r={2.3} {...s} fill={color} />
          <Circle cx={15} cy={17} r={2.3} {...s} fill={color} />
        </>
      )}
    </Svg>
  );
}
