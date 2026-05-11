import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { CreditsRoll, CreditsRollProps } from './compositions/CreditsRoll';
import { TitleCardLayout } from './compositions/TitleCardLayout';
import { KineticLayout } from './compositions/KineticLayout';
import { SplitScreenLayout } from './compositions/SplitScreenLayout';
import { SequenceComposition } from './compositions/SequenceComposition';

import { DEFAULT_TEMPLATE } from '@shared/types/template.types';
import DATA from '../../src/data/mock-credits.json'

// Default composition props for preview
const defaultSingleProps: any = {
  creditId: 'mock-001',
  templateId: 'default',
  template: DEFAULT_TEMPLATE as any,
  totalHeightPx: 0,
  scrollSpeed: 200, // 50,
  fps: 30,
  departments: DATA.departments,
  departmentOverrides: [],
  roleOverrides: [],
  entryOverrides: [],
  sequences: [],
  freeElements: []
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="CreditsRoll"
        component={CreditsRoll as any}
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
      <Composition
        id="SequenceTimeline"
        component={SequenceComposition as any}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultSingleProps}
        calculateMetadata={({ props }: any) => {
          const fps = (props.fps as number) || 30;
          const seqs: Array<{ durationInSeconds: number }> = props.sequences ?? [];
          const totalSec = seqs.reduce((s, seg) => s + seg.durationInSeconds, 0);
          return {
            durationInFrames: Math.max(1, Math.ceil(totalSec * fps)),
            fps,
          };
        }}
      />
    </>
  );
};

registerRoot(RemotionRoot);
