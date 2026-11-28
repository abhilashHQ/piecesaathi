import {AbsoluteFill, interpolate, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import {captions, type Caption} from './captions';
import {body, color} from './theme';

const Line = ({hi, en}: Pick<Caption, 'hi' | 'en'>) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 64}}>
      <div
        style={{
          maxWidth: 1600,
          padding: '18px 40px 20px',
          borderRadius: 20,
          backgroundColor: 'rgba(28, 35, 64, 0.86)',
          textAlign: 'center',
          fontFamily: body,
          opacity: interpolate(frame, [0, 6, durationInFrames - 6, durationInFrames], [0, 1, 1, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }),
          translate: `0px ${interpolate(frame, [0, 8], [12, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}px`,
        }}
      >
        <div style={{fontSize: 52, fontWeight: 600, lineHeight: 1.3, color: color.paper}}>{hi}</div>
        <div style={{fontSize: 40, fontWeight: 400, lineHeight: 1.3, color: '#E9C98A'}}>{en}</div>
      </div>
    </AbsoluteFill>
  );
};

export const Subtitles = () => (
  <>
    {captions.map((c) => (
      <Sequence key={c.from} name={c.en.slice(0, 24)} from={c.from} durationInFrames={c.to - c.from} layout="none">
        <Line hi={c.hi} en={c.en} />
      </Sequence>
    ))}
  </>
);
