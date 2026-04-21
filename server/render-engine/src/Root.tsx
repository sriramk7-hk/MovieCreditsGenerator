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
        durationInFrames={100} // Placeholder, overridden by calculateMetadata
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultSingleProps}
        calculateMetadata={({ props }) => {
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
        component={MultiColumn}
        durationInFrames={100}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultMultiProps}
        calculateMetadata={({ props }) => {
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
