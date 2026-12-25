import Modal from "@/components/shared/Modal";
import WritingContent from "@/components/writing/WritingContent";
import { WritingCover, WritingTags } from "@/components/writing/WritingMedia";

/** Who wrote it: "Sita Rai · Grade 4 · Roll 7". */
export function writerLine({ authorStudent: writer } = {}) {
  return [writer?.name, writer?.grade, writer?.rollNumber && `Roll ${writer.rollNumber}`].filter(Boolean).join("\u00a0· ");
}

/**
 * One piece of writing opened to read, the same for the school, teachers and
 * students. The cover is never cropped: whoever checks it must see all of it.
 *
 * `note`: anything to know before reading. `footer`: what can be done with it.
 * `editor`: the form that takes the place of the text while editing.
 */
export default function WritingReader({ writing, about, note, footer, editor, onClose }) {
  return (
    <Modal title={writing.title} about={about} size="lg" footer={editor ? null : footer} keepOpen={Boolean(editor)} onClose={onClose}>
      {editor || (
        <>
          {note}
          <WritingCover coverImage={writing.coverImage} title={writing.title} className="mb-4 border border-line" imageClassName="h-auto max-h-[26rem] w-full object-contain" showCaption />
          <WritingContent content={writing.content} className="text-base leading-7 text-ink" />
          <WritingTags tags={writing.tags} className="mt-4" />
        </>
      )}
    </Modal>
  );
}
