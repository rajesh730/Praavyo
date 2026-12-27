"use client";

import DeskFeed from "@/components/desk/DeskFeed";
import useAnswer from "@/lib/client/useAnswer";

/** Top of the student Wall: Praavyo Desk's newest posts. `canWrite`: not after leaving school. */
export default function StudentDesk({ canWrite, className = "" }) {
  const posts = useAnswer("/api/student/desk").answer?.data?.posts;
  if (!posts?.length) return null;
  return <div className={className}><DeskFeed posts={posts} student canWrite={canWrite} /></div>;
}
