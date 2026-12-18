import { Shell } from './Shell';
import NativeScreensApp from './App';
/** The phone app is the real Owestar app inside a native shell. To try the all-native React Native screens instead, set EXPO_PUBLIC_NATIVE_SCREENS=1. */
export const App = process.env.EXPO_PUBLIC_NATIVE_SCREENS === '1' ? NativeScreensApp : Shell;
export { Shell, NativeScreensApp };
