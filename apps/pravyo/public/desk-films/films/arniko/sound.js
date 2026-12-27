import { music } from "../../engine/music.js";
export const play = (studio, { seconds }) => music(studio, { seconds, every: 1.4, tune: [0, 0, 3, 4, null, 3, 2, null, 0, 2, 3, 5, null, 4, 3, null], bells: [[13.6, 5], [25.6, 7], [33.8, 9], [36.4, 7]], drums: Array.from({ length: 12 }, (_, i) => 13 + i * 0.6) });
