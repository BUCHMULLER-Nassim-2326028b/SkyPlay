import {NativeModules} from 'react-native';

export type InterfaceSound =
  | 'page-left'
  | 'page-right'
  | 'select'
  | 'tile-select'
  | 'move'
  | 'welcome'
  | 'back';
type AudioModule = {play?: (sound: InterfaceSound) => void};

/** Native samples are optional on older APKs and non-Android renderers. */
export function playInterfaceSound(sound: InterfaceSound) {
  const native = NativeModules.SkyPlayInterfaceAudio as AudioModule | undefined;
  try {
    native?.play?.(sound);
  } catch {
    /* Audio cannot prevent an action. */
  }
}

export function playCategorySound(from: number, to: number) {
  if (from >= 0 && to >= 0 && from !== to)
    playInterfaceSound(to > from ? 'page-right' : 'page-left');
}
