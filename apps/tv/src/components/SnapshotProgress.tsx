import React from 'react';
import {ActivityIndicator, View} from 'react-native';
import {theme, useMotion} from '@skyplay/metro-ui';
import type {SnapshotStatusSchema} from '@skyplay/plugin-sdk';
import type {z} from 'zod';
import {fr} from '../configuration/strings';
import {Copy} from './Primitives';

export function SnapshotProgress({status}: {status: z.infer<typeof SnapshotStatusSchema>}) {
  const motion = useMotion();
  const building = status.phase === 'building';
  const label = building && status.stage ? fr.snapshotStages[status.stage] : fr.snapshotPhases[status.phase];
  return <View testID="snapshot-progress" style={{gap: 8}}>
    <View style={{flexDirection: 'row', alignItems: 'center', gap: 12}}>
      {building && <ActivityIndicator testID="snapshot-spinner" size="small" color={theme.colors.accent} animating={motion} />}
      <View accessible accessibilityLiveRegion="polite" accessibilityLabel={label}><Copy>{label}</Copy></View>
    </View>
    <Copy style={{color: theme.colors.muted}}>{fr.snapshotProgress(status.count, status.pages)}</Copy>
    {status.phase === 'error' && <View testID="snapshot-error"><Copy>{fr.snapshotError(status.errorCode)}</Copy></View>}
    <Copy style={{color: theme.colors.dim}}>{status.generatedAt ? fr.snapshotUpdated(new Date(status.generatedAt).toLocaleString('fr-FR')) : fr.snapshotNoGeneration}</Copy>
  </View>;
}
