import React, { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

const STRIPES = [[262, '#FFFFFF'], [387, '#FFC4B5'], [512, '#FFFFFF'], [637, '#FFC4B5']];

// SmartStore mark: a connected shop with a striped awning on a coral tile (same art as assets/icon.png).
export default function Logo({ size = 32, style }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" style={style} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id={`bg${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FF9E86" /><Stop offset="1" stopColor="#EC5B72" />
        </LinearGradient>
        <RadialGradient id={`sh${id}`} cx="0.22" cy="0.12" r="0.75">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.32" /><Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </RadialGradient>
        <ClipPath id={`aw${id}`}><Rect x="262" y="427" width="500" height="160" rx="24" /></ClipPath>
      </Defs>
      <Rect width="1024" height="1024" rx="232" fill={`url(#bg${id})`} />
      <Rect width="1024" height="1024" rx="232" fill={`url(#sh${id})`} />
      <G fill="none" stroke="#FFFFFF" strokeWidth="32" strokeLinecap="round">
        <Path d="M464.5 313.1A62 62 0 0 1 559.5 313.1" />
        <Path d="M423.1 278.4A116 116 0 0 1 600.9 278.4" />
      </G>
      <Circle cx="512" cy="353" r="24" fill="#FFFFFF" />
      <Rect x="296" y="500" width="432" height="307" rx="30" fill="#FFFFFF" />
      <Rect x="334" y="612" width="96" height="88" rx="16" fill="#FFD3C8" />
      <Rect x="594" y="612" width="96" height="88" rx="16" fill="#FFD3C8" />
      <Path d="M458 807V672a20 20 0 0 1 20-20h68a20 20 0 0 1 20 20v135z" fill="#E9566B" />
      <Circle cx="545" cy="734" r="9" fill="#FFFFFF" />
      <G clipPath={`url(#aw${id})`}>
        {STRIPES.map(([x, fill]) => (
          <G key={x}>
            <Rect x={x} y="427" width="125" height="78" fill={fill} />
            <Circle cx={x + 62.5} cy="505" r="62.5" fill={fill} />
          </G>
        ))}
      </G>
    </Svg>
  );
}
