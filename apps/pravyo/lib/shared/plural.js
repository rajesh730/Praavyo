/** "1 school", "3 schools". */
export const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
