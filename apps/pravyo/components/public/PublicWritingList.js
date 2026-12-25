"use client";

import { useState } from "react";
import { Feather } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import ListSearch from "@/components/shared/ListSearch";
import { IssueCard } from "@/components/writing/MagazineIssue";
import WritingCard from "@/components/writing/WritingCard";
import useShowMore from "@pravyo/ui/showMore";

const FEW = 8;

/** Public student writing and school magazines, each one card. `asked` is what an address like ?q=rain looks for. */
export default function PublicWritingList({ articles, asked = "" }) {
  const [query, setQuery] = useState(asked);
  const term = query.trim().toLowerCase();
  const matching = articles.filter((article) =>
    !term || [article.title, article.content, article.authorStudent?.name, article.schoolName, ...(article.tags || [])].join(" ").toLowerCase().includes(term));
  const [shown, more] = useShowMore(matching, 12);
  const clear = () => setQuery("");

  if (articles.length === 0) return <EmptyState icon={Feather} title="No student writing yet" />;
  return (
    <div className="space-y-3">
      {(articles.length > FEW || asked) && <ListSearch label="Search writing" search={query} onSearch={setQuery} onClear={clear} />}
      {matching.length === 0
        ? <EmptyState title="Nothing found" action={<button type="button" onClick={clear} className="btn btn-secondary">Show all writing</button>} />
        : (
          <div className="grid gap-3">
            {shown.map((item) => (item.isMagazine
              ? <IssueCard key={item.id} issue={item} href={`/magazines/${item.id}`} />
              : <WritingCard key={item.id} article={item} href={`/writings/${item.id}`} />))}
          </div>
        )}
      {more}
    </div>
  );
}
