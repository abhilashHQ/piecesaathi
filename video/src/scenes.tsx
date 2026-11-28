import {AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ART_SCALE, ART_TOP, Camera, Layer} from './Art';
import {body, color, display} from './theme';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const settle = Easing.spring({damping: 14, mass: 0.9});

const FadeIn = ({children}: {readonly children: React.ReactNode}) => {
  const frame = useCurrentFrame();
  return <AbsoluteFill style={{opacity: interpolate(frame, [0, 12], [0, 1], clamp)}}>{children}</AbsoluteFill>;
};

type Flight = {
  readonly src: string;
  readonly pivot: readonly [number, number];
  readonly start: number;
  readonly from: readonly [number, number, number];
  readonly phase: number;
};

const FlyingLayer = ({src, pivot, start, from, phase}: Flight) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [start, start + 34], [0, 1], {...clamp, easing: settle});
  const bob = Math.sin((frame + phase) / 16) * 5 * interpolate(frame, [start + 20, start + 40], [0, 1], clamp);
  return (
    <Layer
      src={src}
      pivot={pivot}
      style={{
        opacity: interpolate(frame, [start, start + 4], [0, 1], clamp),
        translate: `${from[0] * (1 - t)}px ${from[1] * (1 - t) + bob}px`,
        rotate: `${from[2] * (1 - t) + Math.sin((frame + phase) / 22) * 0.8}deg`,
      }}
    />
  );
};

export const WorkScene = () => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  return (
    <Camera
      style={{
        scale: interpolate(frame, [0, durationInFrames], [1, 1.06], clamp),
        transformOrigin: '50% 34%',
      }}
    >
      <Layer src="story/01-work.svg" top={0} />
    </Camera>
  );
};

const slip = (name: string) => `layers/02-slips/${name}.svg`;

export const SlipsScene = () => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  return (
    <FadeIn>
      <Camera style={{scale: interpolate(frame, [0, durationInFrames], [1.02, 1.08], clamp)}}>
        <Layer src={slip('bg')} />
        <FlyingLayer src={slip('coins')} pivot={[480, 170]} start={64} from={[0, -760, 0]} phase={3} />
        <FlyingLayer src={slip('note1')} pivot={[176, 194]} start={70} from={[-900, -320, -70]} phase={10} />
        <FlyingLayer src={slip('note2')} pivot={[118, 256]} start={77} from={[-960, 120, 45]} phase={25} />
        <FlyingLayer src={slip('note3')} pivot={[206, 300]} start={84} from={[-820, 620, -40]} phase={40} />
        <FlyingLayer src={slip('thu')} pivot={[560, 150]} start={104} from={[980, -520, 50]} phase={55} />
        <FlyingLayer src={slip('spool')} pivot={[640, 400]} start={112} from={[760, 640, 120]} phase={70} />
        <FlyingLayer src={slip('mon')} pivot={[410, 262]} start={4} from={[-1200, 620, -38]} phase={0} />
        <Layer src={slip('grain')} />
      </Camera>
    </FadeIn>
  );
};

const reg = (name: string) => `layers/03-registers/${name}.svg`;

const SaturdaySlip = ({start}: {readonly start: number}) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [start, start + 30], [0, 1], {...clamp, easing: settle});
  const pulse = 1 + 0.08 * Math.max(0, Math.sin((frame - start - 30) / 6)) * interpolate(frame, [start + 30, start + 36], [0, 1], clamp);
  const cx = 476 * ART_SCALE;
  const cy = 318 * ART_SCALE + ART_TOP;
  const w = 350;
  const h = 252;
  const torn = Array.from({length: 15}, (_, i) => `${100 - (i / 14) * 100}% ${i % 2 ? 100 : 94}%`).join(', ');
  return (
    <div
      style={{
        position: 'absolute',
        left: cx - w / 2,
        top: cy - h / 2,
        width: w,
        height: h,
        opacity: interpolate(frame, [start, start + 4], [0, 1], clamp),
        translate: `${220 * (1 - t)}px ${-820 * (1 - t)}px`,
        rotate: `${24 * (1 - t) - 7}deg`,
        filter: 'drop-shadow(10px 14px 0 rgba(28,35,64,0.25))',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: '#FBF5EA',
          clipPath: `polygon(0 0, 100% 0, ${torn})`,
        }}
      >
        <div style={{height: 34, backgroundColor: color.accent}} />
        <div style={{padding: '10px 26px', fontFamily: body, lineHeight: 1.05}}>
          <div style={{fontSize: 28, fontWeight: 600, color: color.muted}}>शनिवार · पीस</div>
          <div style={{fontSize: 78, fontWeight: 700, color: color.ink, marginTop: 2}}>25 × 12</div>
          <div style={{fontSize: 32, fontWeight: 600, color: color.primary, marginTop: 2}}>= ₹300</div>
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          right: -30,
          top: -30,
          width: 84,
          height: 84,
          borderRadius: 42,
          backgroundColor: color.accent,
          border: `5px solid ${color.paper}`,
          color: color.paper,
          fontFamily: body,
          fontWeight: 700,
          fontSize: 56,
          lineHeight: '78px',
          textAlign: 'center',
          scale: pulse,
        }}
      >
        ?
      </div>
    </div>
  );
};

export const RegistersScene = () => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const inLeft = interpolate(frame, [4, 40], [0, 1], {...clamp, easing: settle});
  const inRight = interpolate(frame, [24, 60], [0, 1], {...clamp, easing: settle});
  const inPen = interpolate(frame, [44, 70], [0, 1], {...clamp, easing: settle});
  return (
    <FadeIn>
      <Camera style={{scale: interpolate(frame, [0, durationInFrames], [1.0, 1.06], clamp), transformOrigin: '55% 50%'}}>
        <Layer src={reg('bg')} />
        <Layer
          src={reg('contractor')}
          pivot={[228, 250]}
          style={{
            translate: `${-1300 * (1 - inLeft)}px 0px`,
            rotate: `${-10 * (1 - inLeft)}deg`,
            scale: 1 + 0.035 * Math.sin(Math.PI * interpolate(frame, [62, 92], [0, 1], clamp)),
          }}
        />
        <Layer
          src={reg('mine')}
          pivot={[578, 258]}
          style={{translate: `${1300 * (1 - inRight)}px 0px`, rotate: `${12 * (1 - inRight)}deg`}}
        />
        <Layer
          src={reg('pen')}
          pivot={[408, 438]}
          style={{translate: `${300 * (1 - inPen)}px ${420 * (1 - inPen)}px`, rotate: `${30 * (1 - inPen)}deg`}}
        />
        <SaturdaySlip start={104} />
        <Layer src={reg('grain')} />
      </Camera>
    </FadeIn>
  );
};

export const EndCard = () => {
  const frame = useCurrentFrame();
  const rise = (start: number) => ({
    opacity: interpolate(frame, [start, start + 14], [0, 1], clamp),
    translate: `0px ${interpolate(frame, [start, start + 20], [36, 0], {...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1)})}px`,
  });
  return (
    <FadeIn>
      <AbsoluteFill style={{backgroundColor: color.paper}}>
        <div
          style={{
            position: 'absolute',
            inset: 44,
            border: `3px dotted ${color.gold}`,
            borderRadius: 28,
          }}
        />
        <AbsoluteFill style={{flexDirection: 'row', alignItems: 'center', padding: '0 170px', gap: 90}}>
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22}}>
            <Img
              src={staticFile('story/avatar.svg')}
              style={{
                width: 360,
                height: 360,
                scale: interpolate(frame, [4, 30], [0.6, 1], {...clamp, easing: Easing.spring({damping: 12})}),
                opacity: interpolate(frame, [4, 12], [0, 1], clamp),
              }}
            />
            <div style={{fontFamily: body, textAlign: 'center', lineHeight: 1.2, ...rise(26)}}>
              <div style={{fontSize: 34, fontWeight: 700, color: color.ink}}>शबाना · काल्पनिक उदाहरण</div>
              <div style={{fontSize: 28, color: color.muted}}>Shabana is a fictional example</div>
            </div>
          </div>
          <div style={{display: 'flex', flexDirection: 'column'}}>
            <div style={{fontFamily: body, fontSize: 40, fontWeight: 600, color: color.accent, letterSpacing: 1, ...rise(10)}}>
              शनिवार · Saturday
            </div>
            <div style={{fontFamily: display, fontSize: 138, lineHeight: 1.25, color: color.ink, ...rise(14)}}>
              आज हिसाब का दिन है
            </div>
            <div
              style={{
                height: 5,
                width: interpolate(frame, [24, 50], [0, 520], {...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1)}),
                backgroundColor: color.gold,
                borderRadius: 3,
                margin: '14px 0 26px',
              }}
            />
            <div style={{fontFamily: body, fontSize: 64, fontWeight: 600, color: color.primary, ...rise(22)}}>
              Today is settlement day
            </div>
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </FadeIn>
  );
};
