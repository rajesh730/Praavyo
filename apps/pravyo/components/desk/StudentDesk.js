"use client";

import DeskCard from "@/components/desk/DeskCard";
import useAnswer from "@/lib/client/useAnswer";

/** Student Home: today's Praavyo Desk post. `canWrite`: not after leaving school. */
export default function StudentDesk({ canWrite }) {
  const post = useAnswer("/api/student/desk").answer?.data;
  if (!post) return null;
  return <div className="mt-4"><DeskCard post={post} writeHref={canWrite ? `/student/writing/new?desk=${encodeURIComponent(post.id)}` : ""} /></div>;
}
