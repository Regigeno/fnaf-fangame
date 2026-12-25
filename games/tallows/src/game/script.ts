import type { Killer } from './sim';

/** Every spoken line. Ids match the files in public/voice. */
export const LINES = {
  a1: 'Hello? Hello... testing. Okay. If you\u2019re hearing this, you took the night desk at Tallow\u2019s. I\u2019m Walt. I had the chair before you.',
  a2: 'It\u2019s an easy building. Old candle works, then a supper theatre. Nobody\u2019s sat in those seats since eighty-three. The insurers just want a body in the chair until six.',
  a3: 'Now. The show still walks around at night. Nobody can find the switch. So... a few things.',
  a4: 'Mother Tallow takes the east side. Your right. She won\u2019t move while you\u2019re looking at her, and she hums while she walks. When the humming stops, shut that door.',
  a5: 'Wick sleeps in the nursery. He likes to be checked on. A quick look. Don\u2019t stare. And never put the floodlight on him. He\u2019s a match, friend. If you hear him strike, shut the left door.',
  a6: 'Something with wings lives in the flue above you. She comes to electric light. When you hear her in the ceiling, kill everything. Lamp, monitor, all of it. Sit in the dark until she goes.',
  a7: 'And then there\u2019s the tall one. He puts lights out. If you press a hall light and nothing happens... that\u2019s not the bulb.',
  a8: 'Watch the candle on your desk. That\u2019s your power. When it\u2019s gone, it\u2019s gone. Good night, friend. Don\u2019t let it burn out.',
  b1: 'It\u2019s Walt again. I recorded this one... after.',
  b2: 'Count the chairs in the dining hall. There were five kids at that birthday. The lights went out for five minutes. Mister Vesper told the police they\u2019d all gone home.',
  b3: 'There\u2019s five little candles in this place that won\u2019t stay lit. One for each of them. Put the floodlight on, and you\u2019ll see them. Light them, if you can. I never got the last one.',
  b4: 'She isn\u2019t hunting you, friend. She\u2019s counting heads.',
  t_warm: 'Are you warm enough, dearest?',
  t_wish: 'Make a wish.',
  t_blow: 'Time to blow out the candle.',
  t_count: 'One. Two. Three. Four. Five... Six.',
  t_seat: 'Someone is not in their seat.',
  t_up: 'House lights up, children. The show is over.',
  k_ready: 'Ready or not!',
  k_see: 'I see you.',
  k_look: 'You looked too long.',
  k_dark: 'It\u2019s so dark in here.',
  k_thanks: 'Thank you for leaving the light on.',
} as const;

export type LineId = keyof typeof LINES;

export const CALL_ONE: LineId[] = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8'];
export const CALL_TWO: LineId[] = ['b1', 'b2', 'b3', 'b4'];

export const CANDLE_NAMES = ['Ruthie', 'Elsie', 'Caleb', 'Tom', 'June'] as const;
export const CANDLE_NOTES = [
  'Ruthie knew every word of the show. She used to prompt from the wings.',
  'Elsie turned seven. She had not blown them out yet.',
  'Caleb was not scared of Wick. He said Wick was only lonely.',
  'Tom touched the wax. Everybody saw him do it.',
  'June hid in the costumes. She was the best at hiding. She was last.',
] as const;

export const EPITAPHS: Record<Killer | 'blackout', { title: string; line: string; tip: string }> = {
  tallow: { title: 'You were seated', line: 'Mother Tallow found the sixth chair.', tip: 'She hums while she walks. The moment the humming stops, she is at the right door: shut it and wait for it to start again.' },
  wick: { title: 'You were struck', line: 'Wick only wanted to be looked in on.', tip: 'Glance at the nursery every twenty seconds or so, for about two seconds. If you hear a match, you have three: shut the left door.' },
  moth: { title: 'You were the brightest', line: 'Dame Gossamer does not care for the dark.', tip: 'Wings overhead mean lights out. Lamp, monitor and hall lights must all be off for about four seconds.' },
  snuff: { title: 'You were put out', line: 'The Snuffer has another for the ring.', tip: 'A dead hall light means he is standing in it. Shut that door. On camera, hold the floodlight on him to drive him back.' },
  blackout: { title: 'Your candle burned down', line: 'She sang it all the way to the end.', tip: 'Doors and floodlights are expensive. Open a door again as soon as you hear its visitor leave.' },
};

export const NEWS = {
  title: 'Five children missing after theatre lights fail',
  body: [
    'HARROW, 14 December 1983. Police are searching for five children last seen at a seventh birthday party at Tallow\u2019s Candlelight Theatre on St Lucy\u2019s Eve.',
    'Witnesses say the house went dark for \u201cabout five minutes\u201d. When the lamps were relit the party table was laid, the cake uncut, and the chairs empty.',
    'The proprietor, Mr Ambrose Vesper, a chandler who casts the players\u2019 wax faces himself, told this paper the children \u201cwere counted, and went home\u201d.',
    'Mr Vesper has announced a new character for the spring season.',
  ],
};
export const NOTE = {
  title: 'Found under the desk blotter',
  body: ['the man who counts goes round and puts us out one by one', 'mother tallow lights us again after', 'she can only find five. she keeps looking for somebody to be six', 'she isn\u2019t bad. she just can\u2019t stop counting'],
};
