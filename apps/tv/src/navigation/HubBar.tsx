import React from 'react';
import { CategoryRailBar } from './CategoryRailBar';
import { HUBS } from './rail';
import { fr } from '../configuration/strings';
import type { Hub } from '../configuration/strings';

type Props = Omit<
  React.ComponentProps<typeof CategoryRailBar<Hub>>,
  'pages' | 'labels' | 'testID' | 'style'
>;
export function HubBar(props: Props) {
  return (
    <CategoryRailBar
      {...props}
      pages={HUBS}
      labels={fr.hubs}
      testID="hub-bar"
    />
  );
}
