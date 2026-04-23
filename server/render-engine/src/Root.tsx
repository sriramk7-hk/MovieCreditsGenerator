import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { CreditsRoll, CreditsRollProps } from './compositions/CreditsRoll';
import { MultiColumn, MultiColumnProps } from './compositions/MultiColumn';
import { TitleCardLayout } from './compositions/TitleCardLayout';
import { KineticLayout } from './compositions/KineticLayout';
import { SplitScreenLayout } from './compositions/SplitScreenLayout';

import { DEFAULT_TEMPLATE } from '@shared/types/template.types';

// Default composition props for preview
const defaultSingleProps: any = {
  creditId: 'mock-001',
  templateId: 'default',
  template: DEFAULT_TEMPLATE as any,
  totalHeightPx: 8640,
  scrollSpeed: 50,
  fps: 30,
  departments: [],
};

const defaultMultiProps: any = {
  ...defaultSingleProps,
  columns: 2,
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="CreditsRoll"
        component={CreditsRoll as any}
        durationInFrames={100} // Placeholder, overridden by calculateMetadata
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultSingleProps}
        calculateMetadata={({ props }: any) => {
          const fps = props.fps || 30;
          const duration = Math.ceil((props.totalHeightPx / props.scrollSpeed) * fps);
          return {
            durationInFrames: Math.max(1, duration),
            fps,
          };
        }}
      />
      <Composition
        id="MultiColumn"
        component={MultiColumn as any}
        durationInFrames={100}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultMultiProps}
        calculateMetadata={({ props }: any) => {
          const fps = props.fps || 30;
          const duration = Math.ceil((props.totalHeightPx / props.scrollSpeed) * fps);
          return {
            durationInFrames: Math.max(1, duration),
            fps,
          };
        }}
      />
      <Composition
        id="TitleCards"
        component={TitleCardLayout as any}
        durationInFrames={100}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultSingleProps}
        calculateMetadata={({ props }: any) => {
          const fps = props.fps || 30;
          const secondsPerCard = props.template?.layout?.secondsPerCard || 3;

          // Count total cards (1 per dept + 1 per role)
          let cardCount = 0;
          props.departments?.forEach((d: any) => {
            cardCount += 1; // Dept header
            cardCount += d.roles.length; // Each role card
          });

          const duration = Math.ceil(cardCount * secondsPerCard * fps);
          return {
            durationInFrames: Math.max(1, duration),
            fps,
          };
        }}
      />
      <Composition
        id="Kinetic"
        component={KineticLayout as any}
        durationInFrames={100}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultSingleProps}
        calculateMetadata={({ props }: any) => {
          const fps = props.fps || 30;
          const secondsPerItem = 2.5; 
          let itemCount = 0;
          props.departments?.forEach((d: any) => {
            itemCount += 1 + d.roles.length;
          });
          const duration = Math.ceil(itemCount * secondsPerItem * fps);
          return {
            durationInFrames: Math.max(1, duration),
            fps,
          };
        }}
      />
      <Composition
        id="SplitScreen"
        component={SplitScreenLayout as any}
        durationInFrames={100}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultSingleProps}
        calculateMetadata={({ props }: any) => {
          const fps = props.fps || 30;
          const duration = Math.ceil((props.totalHeightPx / props.scrollSpeed) * fps);
          return {
            durationInFrames: Math.max(1, duration),
            fps,
          };
        }}
      />
    </>
  );
};

registerRoot(RemotionRoot);
