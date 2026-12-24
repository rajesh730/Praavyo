/**
 * The writing a parent may read: published or approved work only. Drafts and
 * pieces sent back are the child's own (owner, 2026-12-23).
 */
export const PARENT_VISIBLE_WRITING = { $or: [{ isPublished: true }, { status: "APPROVED" }] };
