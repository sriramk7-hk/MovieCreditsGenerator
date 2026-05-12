import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { SequenceComposition } from './compositions/SequenceComposition';

import { DEFAULT_TEMPLATE } from '@shared/types/template.types';
import DATA from '../../src/data/mock-credits.json'

const defaultProps: any = {
  creditId: 'mock-001',
  templateId: 'default',
  template: DEFAULT_TEMPLATE as any,
  totalHeightPx: 0,
  scrollSpeed: 200,
  fps: 30,
  departments: DATA.departments,
  departmentOverrides: [],
  roleOverrides: [],
  entryOverrides: [],
  sequences: [],
  freeElements: [],
  layerOrder: [],
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="SequenceTimeline"
        component={SequenceComposition as any}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultProps}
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
