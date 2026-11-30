import React from 'react';
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Series,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

export const FPS = 30;
export type Segment = {src: string; start: number; duration: number};
export type Props = {segments: Segment[]; hook: string | null; music: string | null};

export const totalFrames = (segments: Segment[]) =>
  segments.reduce((sum, s) => sum + Math.round(s.duration * FPS), 0);

const Shot: React.FC<{seg: Segment; index: number; isLast: boolean; hook: string | null}> = ({
  seg,
  index,
  isLast,
  hook,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const len = Math.round(seg.duration * FPS);

  const punch = spring({frame, fps, config: {damping: 200}});
  const push = interpolate(frame, [0, len], [1, 1.07]);
  const scale = (1.1 - 0.1 * punch) * push;

  const flash = index === 0 ? 0 : interpolate(frame, [0, 5], [0.5, 0], {extrapolateRight: 'clamp'});
  const fadeIn = index === 0 ? interpolate(frame, [0, 12], [1, 0], {extrapolateRight: 'clamp'}) : 0;
  const fadeOut = isLast ? interpolate(frame, [len - 14, len], [0, 1], {extrapolateLeft: 'clamp'}) : 0;

  const hookOpacity =
    index === 0 && hook
      ? interpolate(frame, [18, 30, 95, 110], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})
      : 0;

  return (
    <AbsoluteFill style={{backgroundColor: '#05040c'}}>
      <AbsoluteFill style={{transform: `scale(${scale})`}}>
        <OffthreadVideo
          src={staticFile(`clips/${seg.src}`)}
          startFrom={Math.round(seg.start * fps)}
          muted
          style={{width: '100%', height: '100%', objectFit: 'cover'}}
        />
      </AbsoluteFill>

      <AbsoluteFill
        style={{
          background: 'linear-gradient(135deg, #7c3aed 0%, #06b6d4 100%)',
          mixBlendMode: 'soft-light',
          opacity: 0.5,
        }}
      />
      <AbsoluteFill
        style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.7) 100%)'}}
      />

      {hook ? (
        <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', padding: '0 80px 300px'}}>
          <div
            style={{
              opacity: hookOpacity,
              fontFamily: 'Impact, "Arial Black", sans-serif',
              fontSize: 72,
              lineHeight: 1.05,
              textAlign: 'center',
              color: '#fff',
              textTransform: 'uppercase',
              letterSpacing: 2,
              textShadow: '0 0 24px #a855f7, 0 4px 14px rgba(0,0,0,0.9)',
            }}
          >
            {hook}
          </div>
        </AbsoluteFill>
      ) : null}

      <AbsoluteFill style={{backgroundColor: '#fff', opacity: flash}} />
      <AbsoluteFill style={{backgroundColor: '#000', opacity: Math.max(fadeIn, fadeOut)}} />
    </AbsoluteFill>
  );
};

export const GamerSetup: React.FC<Props> = ({segments, hook, music}) => {
  const {durationInFrames} = useVideoConfig();
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {music ? (
        <Audio
          src={staticFile(music)}
          volume={(f) => interpolate(f, [durationInFrames - 30, durationInFrames], [0.85, 0], {extrapolateLeft: 'clamp'})}
        />
      ) : null}
      <Series>
        {segments.map((seg, i) => (
          <Series.Sequence key={i} durationInFrames={Math.max(1, Math.round(seg.duration * FPS))}>
            <Shot seg={seg} index={i} isLast={i === segments.length - 1} hook={hook} />
          </Series.Sequence>
        ))}
      </Series>
    </AbsoluteFill>
  );
};
