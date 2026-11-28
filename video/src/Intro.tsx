import {AbsoluteFill, Sequence} from 'remotion';
import {EndCard, RegistersScene, SlipsScene, WorkScene} from './scenes';
import {Subtitles} from './Subtitles';
import {color} from './theme';

export const Intro = () => (
  <AbsoluteFill style={{backgroundColor: color.ink}}>
    <Sequence name="Work" from={0} durationInFrames={132}>
      <WorkScene />
    </Sequence>
    <Sequence name="Slips" from={120} durationInFrames={168}>
      <SlipsScene />
    </Sequence>
    <Sequence name="Registers" from={276} durationInFrames={234}>
      <RegistersScene />
    </Sequence>
    <Sequence name="End card" from={498} durationInFrames={102}>
      <EndCard />
    </Sequence>
    <Subtitles />
  </AbsoluteFill>
);
