import DeskItem from "@/components/desk/DeskItem";
import DeskPicture from "@/components/desk/DeskPicture";

/** One Praavyo Desk post in the middle of a whole screen, over its own picture out of focus. `className`: the space around it. */
export default function DeskSlide({ post, writeHref, className }) {
  return (
    <>
      <DeskPicture post={post} className="absolute inset-0 -z-10 h-full w-full scale-125 opacity-70 blur-xl" />
      <div className={`flex min-h-0 flex-1 overflow-y-auto px-3 ${className}`}>
        <div className={`m-auto w-full ${post.film ? "h-full max-h-[75dvh]" : ""}`}><DeskItem post={post} writeHref={writeHref} /></div>
      </div>
    </>
  );
}
