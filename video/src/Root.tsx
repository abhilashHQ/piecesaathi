import {Composition} from 'remotion';
import {Intro} from './Intro';

export const RemotionRoot = () => (
  <Composition id="Intro" component={Intro} durationInFrames={600} fps={30} width={1920} height={1080} />
);
