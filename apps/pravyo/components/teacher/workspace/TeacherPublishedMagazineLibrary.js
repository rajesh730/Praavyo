'use client';
/* eslint-disable react-hooks/set-state-in-effect -- these effects start async magazine loading. */

import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, BookOpen } from 'lucide-react';
import AlertBanner from '@/components/ui/AlertBanner';
import EmptyState from '@/components/shared/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { IssueCard, IssueContents } from '@/components/writing/MagazineIssue';
import WritingReader, { writerLine } from '@/components/writing/WritingReader';

function MagazineReader({ issueId, onBack }) {
  const [issue, setIssue] = useState(null);
  const [articles, setArticles] = useState([]);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetch(`/api/teacher/published-magazines/${issueId}`, { cache: 'no-store' });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || 'Failed to load magazine');
      setIssue(payload.issue || null);
      setArticles(Array.isArray(payload.articles) ? payload.articles : []);
    } catch (loadError) {
      setError(loadError.message || 'Failed to load magazine');
    } finally {
      setLoading(false);
    }
  }, [issueId]);

  useEffect(() => { void load(); }, [load]);

  return (
    <div>
      <button type="button" onClick={onBack} className="btn btn-ghost btn-sm -ml-2 mb-2"><ArrowLeft size={16} aria-hidden /> All magazines</button>
      {loading ? <LoadingState title="Opening magazine" message="Loading this issue." />
        : error || !issue ? <AlertBanner type="error" title="Unable to open magazine" message={error || 'Magazine not found.'} />
          : <IssueContents issue={issue} articles={articles} onOpen={setSelectedArticle} />}
      {selectedArticle && <WritingReader writing={selectedArticle} about={writerLine(selectedArticle)} onClose={() => setSelectedArticle(null)} />}
    </div>
  );
}

export default function TeacherPublishedMagazineLibrary() {
  const [issues, setIssues] = useState([]);
  const [selectedIssueId, setSelectedIssueId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetch('/api/teacher/published-magazines', { cache: 'no-store' });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || 'Failed to load published magazines');
      setIssues(Array.isArray(payload.issues) ? payload.issues : []);
    } catch (loadError) {
      setError(loadError.message || 'Failed to load published magazines');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  if (selectedIssueId) return <MagazineReader issueId={selectedIssueId} onBack={() => setSelectedIssueId('')} />;
  if (loading) return <LoadingState title="Opening School Magazine" message="Loading published magazine issues." />;
  if (error) return <AlertBanner type="error" title="Unable to load School Magazine" message={error} />;
  if (!issues.length) return <EmptyState icon={BookOpen} title="No magazine yet" description="Published issues appear here." />;

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {issues.map((issue) => <IssueCard key={issue.id} issue={issue} onOpen={setSelectedIssueId} />)}
    </div>
  );
}
