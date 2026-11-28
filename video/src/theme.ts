import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';
import tokens from '../../design/tokens.json';

export const color = Object.fromEntries(
  Object.entries(tokens.color).map(([k, v]) => [k, v.value]),
) as Record<keyof typeof tokens.color, string>;

export const display = `'${tokens.font.display.family}', serif`;
export const body = `'${tokens.font.body.family}', sans-serif`;

loadFont({family: 'Mukta', url: staticFile('fonts/Mukta-Regular.ttf'), weight: '400'});
loadFont({family: 'Mukta', url: staticFile('fonts/Mukta-SemiBold.ttf'), weight: '600'});
loadFont({family: 'Mukta', url: staticFile('fonts/Mukta-Bold.ttf'), weight: '700'});
loadFont({family: 'Tiro Devanagari Hindi', url: staticFile('fonts/TiroDevanagariHindi-Regular.ttf'), weight: '400'});
