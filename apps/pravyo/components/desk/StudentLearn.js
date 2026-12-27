"use client";

import dynamic from "next/dynamic";

/** Only in the browser: the order begins with what this device has not shown yet. */
const DeskReels = dynamic(() => import("@/components/desk/DeskReels"), { ssr: false, loading: () => <div className="lesson-reels" /> });

export default function StudentLearn(props) {
  return <DeskReels {...props} />;
}
