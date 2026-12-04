import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import {ActivityIndicator} from 'react-native';
import {SnapshotStatusSchema} from '@skyplay/plugin-sdk';
import {SnapshotProgress} from '../apps/tv/src/components/SnapshotProgress';

test('a failed connection replaces the spinner with a persistent error and actual progress', async () => {
  const status = SnapshotStatusSchema.parse({phase: 'building', count: 0, pages: 0, generatedAt: 0, hasActive: false, stage: 'connecting'});
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {tree = Renderer.create(<SnapshotProgress status={status} />);});
  expect(tree.root.findAllByType(ActivityIndicator)).toHaveLength(1);
  expect(JSON.stringify(tree.toJSON())).toContain('Connexion au service');
  await act(async () => {tree.update(<SnapshotProgress status={{...status, phase: 'error', stage: undefined, errorCode: 'ADDON_SERVICE_DISCONNECTED', count: 48, pages: 1}} />);});
  expect(tree.root.findAllByType(ActivityIndicator)).toHaveLength(0);
  expect(JSON.stringify(tree.toJSON())).toContain('ADDON_SERVICE_DISCONNECTED');
  expect(JSON.stringify(tree.toJSON())).toContain('48 titres');
  expect(JSON.stringify(tree.toJSON())).not.toContain('Connexion au service');
  await act(async () => {tree.unmount();});
});
