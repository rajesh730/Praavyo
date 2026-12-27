import { music } from "../../engine/music.js";
export const play = (studio, { seconds }) => music(studio, { seconds, every: 2, tune: [4, null, 2, 5, null, 4, null, 7, 6, null, 5, 2, null, 4, null, null], bells: [[8.4, 5], [14, 3], [22.5, 6], [26.6, 9], [38.6, 7]] });
