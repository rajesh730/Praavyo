/** Facts of a page in the form search engines read (schema.org). Nothing is drawn. */
export default function StructuredData({ data }) {
  // "<" is written as a code, so no name can end the script.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
