/** Do these bytes start like a WebP picture? The name and type a browser sends prove nothing. */
export function isWebP(buffer) {
  return (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  );
}
