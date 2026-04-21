import { Composition, registerRoot } from 'remotion';
import { CreditsRoll, CreditsRollProps } from './compositions/CreditsRoll';
import { MultiColumn, MultiColumnProps } from './compositions/MultiColumn';

// Default composition props for preview
const defaultSingleProps: CreditsRollProps = {
  creditId: 'mock-001',
  templateId: 'default',
  totalHeightPx: 8640,
  scrollSpeed: 50,
  fps: 30,
  backgroundColor: '#000000',
  departments: [],
};

const defaultMultiProps: MultiColumnProps = {
  ...defaultSingleProps,
  columns: 2,
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="CreditsRoll"
        component={CreditsRoll}
        durationInFrames={Math.ceil((defaultSingleProps.totalHeightPx / defaultSingleProps.scrollSpeed) * defaultSingleProps.fps)}
        fps={defaultSingleProps.fps}
        width={1920}
        height={1080}
        defaultProps={defaultSingleProps}
      />
      <Composition
        id="MultiColumn"
        component={MultiColumn}
        durationInFrames={Math.ceil((defaultMultiProps.totalHeightPx / defaultMultiProps.scrollSpeed) * defaultMultiProps.fps)}
        fps={defaultMultiProps.fps}
        width={1920}
        height={1080}
        defaultProps={defaultMultiProps}
      />
    </>
  );
};

registerRoot(RemotionRoot);
