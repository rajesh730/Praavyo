import { music } from "../../engine/music.js";
export const play = (studio, { seconds }) => music(studio, { seconds, tune: [0, 2, 4, 2, 5, null, 4, 2, 1, 3, 5, 3, 4, null, 2, null], bells: [[2.3, 2], [3.1, 4], [3.9, 7], [14.6, 5], [32.4, 7], [37.3, 9]], drums: [2, 12.6, 13.1, 13.6, 20.2, 21.3, 22.4, 23.5].map((t) => t) });
