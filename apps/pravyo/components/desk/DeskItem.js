import DeskCard from "@/components/desk/DeskCard";
import DeskPoster from "@/components/desk/DeskPoster";
import DeskVideo from "@/components/desk/DeskVideo";

/** Anything from Praavyo Desk as readers see it. Only a post can be written about. */
export default function DeskItem({ post, writeHref }) {
  if (post.kind === "poster") return <DeskPoster post={post} />;
  if (post.kind === "video") return <DeskVideo post={post} />;
  return <DeskCard post={post} writeHref={writeHref} />;
}
