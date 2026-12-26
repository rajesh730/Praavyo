import { LAUNCH_MARK_VIEWBOX, LAUNCH_SHAPES, LAUNCH_SUN } from "@/components/brand/launchMark";

// Runs before the first paint. Only the installed app opens this way, once each
// time it is started: never a browser tab, a page inside the viewer, a reload,
// or a phone set to reduce motion.
export const LAUNCH_SCRIPT = `(function(){try{
var installed=matchMedia("(display-mode: standalone)").matches||matchMedia("(display-mode: minimal-ui)").matches||navigator.standalone===true;
if(!installed||window.top!==window||matchMedia("(prefers-reduced-motion: reduce)").matches||sessionStorage.getItem("praavyo-launched"))return;
sessionStorage.setItem("praavyo-launched","1");
var root=document.documentElement;root.setAttribute("data-launch","");
document.addEventListener("animationend",function done(event){if(event.animationName!=="launch-lift")return;root.removeAttribute("data-launch");document.removeEventListener("animationend",done);});
}catch(error){}})();`;

/**
 * The animated opening of the installed app. The phone first shows its own
 * still screen (plain navy, see lib/shared/appIcons.js); this takes over on the
 * same navy, builds the logo piece by piece, then lifts away. Pure CSS, so it never waits for the
 * page behind it. Styles: "Opening of the installed app" in globals.css.
 */
export default function LaunchScreen() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: LAUNCH_SCRIPT }} />
      <div className="launch-screen" aria-hidden="true">
        <div className="launch-mark">
          <svg viewBox={LAUNCH_MARK_VIEWBOX} overflow="visible">
            {LAUNCH_SHAPES.map(({ name, fill, d }) => <path key={name} className={`launch-${name}`} fill={fill} d={d} />)}
            <circle className="launch-ring" cx={LAUNCH_SUN.cx} cy={LAUNCH_SUN.cy} r={LAUNCH_SUN.r} fill="none" stroke={LAUNCH_SUN.fill} strokeWidth="10" />
            <circle className="launch-sun" {...LAUNCH_SUN} />
          </svg>
          <p className="launch-name">Praavyo</p>
        </div>
      </div>
    </>
  );
}
