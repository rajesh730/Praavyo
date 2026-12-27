import DeskItem from "@/components/desk/DeskItem";

/** On a wide screen this many stand side by side; a phone slides through all of them. */
const WIDE = 4;

/** What Praavyo Desk put out in the last days. `student`: Write yours opens a new piece, not the sign-in. */
export default function DeskFeed({ posts, student = false, canWrite = true }) {
  const hrefOf = ({ id }) => (!canWrite ? "" : student ? `/student/writing/new?desk=${encodeURIComponent(id)}` : "/student/login");
  if (posts.length === 1) return <DeskItem post={posts[0]} writeHref={hrefOf(posts[0])} />;
  return (
    <ul aria-label="Praavyo Desk" className="scrollbar-hidden -mx-4 my-0 flex snap-x scroll-px-4 list-none gap-3 overflow-x-auto px-4 py-0.5 lg:mx-0 lg:grid lg:grid-cols-2 lg:overflow-visible lg:px-0">
      {posts.map((post, index) => (
        <li key={post.id} className={`w-[86%] shrink-0 snap-start sm:w-80 lg:w-auto ${index >= WIDE ? "lg:hidden" : ""}`}>
          <DeskItem post={post} writeHref={hrefOf(post)} />
        </li>
      ))}
    </ul>
  );
}
