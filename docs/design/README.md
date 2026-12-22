# Design references

`references/` contains the supplied design images, renamed by page and viewport. They are visual references, not proof of the current rendered application.

The names cover the desktop event detail and event list, mobile event view, desktop and mobile homepage, home detail, partnership form, school directory, public school profile, and mobile student voices.

Runtime UI primitives are in `apps/pravyo/components/ui/`. Tokens and global styling are in `apps/pravyo/app/globals.css`; assessment styling is in `cas.css`. Shared brand artwork is exported from `packages/ui/assets/pravyo-logo.png` and used by both the main app and assessment components.

Generated screenshots and PDF crops belong in ignored `.artifacts/`, with a task-specific folder. Give a kept reference a descriptive filename and record its intended page/state.
