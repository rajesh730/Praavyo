"use client";

import DeskStories from "@/components/desk/DeskStories";
import useDeviceList from "@/lib/client/useDeviceList";
import useLayer from "@/lib/client/useLayer";

/**
 * [open(name, posts, first), seen(id), the stories to draw]. `student`: Write yours
 * opens a new piece, not the sign-in. `canWrite`: without it there is no button.
 */
export default function useStories({ student = false, canWrite = true }) {
  const [shown, show, hide] = useLayer();
  const [seen, markSeen] = useDeviceList("desk-seen");
  const hrefOf = ({ id }) => (!canWrite ? "" : student ? `/student/writing/new?desk=${encodeURIComponent(id)}` : "/student/login");
  const open = (name, posts, first) => show({ name, posts, first });
  return [open, seen, shown && <DeskStories {...shown} hrefOf={hrefOf} onSeen={markSeen} onClose={hide} />];
}
