export function WritingTags({ tags = [], className = "" }) {
  if (!Array.isArray(tags) || tags.length === 0) return null;

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {tags.map((tag) => (
        <span
          key={tag}
          className="badge badge-neutral text-xs"
        >
          #{tag}
        </span>
      ))}
    </div>
  );
}

// Mongoose subdocuments carry ObjectIds (and a toJSON method), which React
// refuses to hand from a Server Component to a Client Component. Everything the
// media components render is a plain string, so flatten to that.
export function serializeWritingImage(image) {
  if (!image?.url) return null;
  return {
    url: String(image.url),
    caption: String(image.caption || ""),
    altText: String(image.altText || image.alt || ""),
  };
}

export function WritingCover({
  coverImage,
  title = "Writing",
  className = "",
  // Reading surfaces crop to a tidy shape. Moderation surfaces must not: a crop
  // can hide the very part of a photo the school needs to see, so they pass a
  // contain fit instead.
  imageClassName = "h-full w-full object-cover",
  showCaption = false,
}) {
  if (!coverImage?.url) return null;

  return (
    <figure className={`overflow-hidden rounded-card bg-surface-2 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={coverImage.url}
        alt={coverImage.altText || coverImage.alt || `${title} cover`}
        loading="lazy"
        decoding="async"
        className={imageClassName}
      />
      {showCaption && coverImage.caption && (
        <figcaption className="px-3 py-2 text-xs text-muted">
          {coverImage.caption}
        </figcaption>
      )}
    </figure>
  );
}
