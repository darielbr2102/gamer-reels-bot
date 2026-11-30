import React from 'react';
import {Composition} from 'remotion';
import {FPS, GamerSetup, Props, totalFrames} from './Video';

const defaultProps: Props = {segments: [], hook: 'Tu setup gamer soñado', music: null};

export const RemotionRoot: React.FC = () => (
  <Composition
    id="GamerSetup"
    component={GamerSetup}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={FPS * 10}
    defaultProps={defaultProps}
    calculateMetadata={({props}) => ({
      durationInFrames: Math.max(1, totalFrames(props.segments)),
    })}
  />
);
