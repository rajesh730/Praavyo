/**
 * Page title block shared by every module: the title, one line of help, extra
 * meta, and the page's main actions. On phones the actions share the full
 * width, so they are easy to hit.
 *
 * Pages still pass `icon` and `eyebrow`; the menu already says both, so they
 * are not drawn.
 */
export default function PageHeader({ title, description, action, meta, className = "" }) {
  return (
    <section className={`mb-4 flex flex-col gap-3 md:mb-6 md:flex-row md:items-end md:justify-between ${className}`}>
      <div className="min-w-0">
        <h1>{title}</h1>
        {description && <p className="mt-0.5 max-w-3xl text-sm text-muted">{description}</p>}
        {meta && <div className="mt-3">{meta}</div>}
      </div>
      {action && <div className="page-actions flex flex-wrap items-center gap-2 md:shrink-0">{action}</div>}
    </section>
  );
}
