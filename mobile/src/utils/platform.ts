import { NativeModules, Platform, StatusBar } from 'react-native';

/** Height of the status bar, including the notch or camera cutout. */
export const statusBarHeight = (): number =>
  Platform.OS === 'android' ? StatusBar.currentHeight || 28 : NativeModules.StatusBarManager?.HEIGHT || 47;

/**
 * iPhones only allow sharing the whole screen through a separate app extension,
 * which this app does not have yet. They can watch, talk and chat.
 */
export const CAN_SHARE_SCREEN = Platform.OS !== 'ios';
