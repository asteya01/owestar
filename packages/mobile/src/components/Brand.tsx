import React from 'react';
import Svg, { Defs, LinearGradient, Stop, Path, Circle, Ellipse } from 'react-native-svg';

/**
 * The Owestar mark: gradient star inside its orbit ring.
 * THE LOGO IS FIXED. For store icons and splash use the files in /brand, never redraw it by hand.
 * This small component only exists to show the mark inside the app.
 */
export function Mark({ size = 64 }: { size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 100 100">
    <Defs><LinearGradient id="g" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#8A55FC" /><Stop offset="1" stopColor="#4DA8FE" /></LinearGradient></Defs>
    <Ellipse cx="50" cy="52" rx="42" ry="16" fill="none" stroke="url(#g)" strokeWidth="3" transform="rotate(-22 50 52)" />
    <Path d="M50 14l9 22 23 3-17 16 5 23-20-12-20 12 5-23-17-16 23-3z" fill="url(#g)" />
    <Circle cx="82" cy="30" r="3" fill="#4DA8FE" />
  </Svg>;
}
