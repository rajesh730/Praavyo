/**
 * Which app icons a device gets. Bump VERSION whenever a picture changes, or
 * installed apps keep the old one.
 */
const VERSION = "?v=4";
const icon = (name, size, purpose = "any") => ({ src: `/${name}.png${VERSION}`, sizes: `${size}x${size}`, type: "image/png", purpose });

// Solid to the edge: Android paints black behind a see-through icon.
const PHONE = [icon("app-icon-192", 192), icon("app-icon-512", 512)];

// Android crops a "maskable" icon to its own shape, so the mark sits further in.
const CROPPED = icon("app-icon-maskable-512", 512, "maskable");

// Chrome on Android takes the smallest maskable icon that is big enough, twice:
// 83dp for the home screen (332px on the sharpest phones) and 128dp for the still
// picture before the app opens. So real icons stop at 332, and plain navy ones
// answer the bigger request: no logo stands still before the animated opening.
// 255 and 256 are a pair: 256 is exactly what a 320 dpi phone asks for. Other
// phones under 416 dpi still show the logo, because a further empty size could
// land on some phone's home screen. For that same reason, never give the empty
// ones to another browser.
const CHROME_ANDROID = [
  ...PHONE,
  icon("app-icon-maskable-255", 255, "maskable"),
  icon("app-start-256", 256, "maskable"),
  icon("app-icon-maskable-332", 332, "maskable"),
  icon("app-start-512", 512, "maskable"),
];

// A computer shows the picture as it is, so its corners are already round.
const DESKTOP = [...[48, 96, 192, 256, 512].map((size) => icon(`app-icon-desktop-${size}`, size)), CROPPED];

export function appIconsFor(userAgent = "") {
  if (/Android/i.test(userAgent)) {
    const isChrome = /Chrome\/\d/.test(userAgent) && !/SamsungBrowser|EdgA|OPR|Opera|Firefox|YaBrowser|UCBrowser|MiuiBrowser|HeyTap|Vivo|Huawei|DuckDuckGo|; wv\)/i.test(userAgent);
    return isChrome ? CHROME_ANDROID : [...PHONE, CROPPED];
  }
  if (/Windows NT|Macintosh|CrOS|X11/i.test(userAgent)) return DESKTOP;
  return [...PHONE, CROPPED];
}
