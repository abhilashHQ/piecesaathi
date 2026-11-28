import type {CSSProperties} from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';

export const ART_SCALE = 1920 / 800;
export const ART_TOP = (1080 - 500 * ART_SCALE) / 2;

type LayerProps = {
  readonly src: string;
  readonly pivot?: readonly [number, number];
  readonly style?: CSSProperties;
  readonly top?: number;
};

export const Layer = ({src, pivot = [400, 250], style, top = ART_TOP}: LayerProps) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      top,
      width: 1920,
      height: 500 * ART_SCALE,
      transformOrigin: `${pivot[0] / 8}% ${pivot[1] / 5}%`,
      ...style,
    }}
  >
    <Img src={staticFile(src)} style={{width: '100%', height: '100%'}} />
  </div>
);

export const Camera = ({children, style}: {readonly children: React.ReactNode; readonly style?: CSSProperties}) => (
  <AbsoluteFill style={{overflow: 'hidden'}}>
    <AbsoluteFill style={style}>{children}</AbsoluteFill>
  </AbsoluteFill>
);
