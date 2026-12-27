"use client";

import DeskCard from "@/components/desk/DeskCard";
import useAnswer from "@/lib/client/useAnswer";

/** Top of the student Wall: today's Praavyo Desk post. `canWrite`: not after leaving school. */
export default function StudentDesk({ canWrite, className = "" }) {
  const post = useAnswer("/api/student/desk").answer?.data;
  if (!post) return null;
  return <div className={className}><DeskCard post={post} writeHref={canWrite ? `/student/writing/new?desk=${encodeURIComponent(post.id)}` : ""} /></div>;
}
