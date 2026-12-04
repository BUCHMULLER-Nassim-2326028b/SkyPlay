import React, {useState} from 'react';
import {ScrollView, View} from 'react-native';
import type {InstalledAddon} from '@skyplay/plugin-sdk';
import {AddonPreferences} from './AddonPreferences';

/** Embedded in the existing management detail pane, with a measured TV viewport. */
export function AddonPreferencesPanel({addon, close}: {addon: InstalledAddon; close: () => void}) {
  const [height, setHeight] = useState(380);
  return <View style={{flex: 1, minHeight: 0}} onLayout={event => {const value = Math.round(event.nativeEvent.layout.height); if (value > 0) setHeight(value);}}>
    <ScrollView focusable={false} style={{height, flex: 0}} contentContainerStyle={{paddingBottom: 28}}>
      <AddonPreferences addon={addon} close={close} />
    </ScrollView>
  </View>;
}
