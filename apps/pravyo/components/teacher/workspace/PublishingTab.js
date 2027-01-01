'use client';

import { useMemo } from 'react';
import { useRememberedState } from '@pravyo/ui/rememberedState';
import { BookOpen } from 'lucide-react';
import EmptyState from '@/components/shared/EmptyState';
import SchoolMagazineReviewManager from '@/components/school/SchoolMagazineReviewManager';
import TopicDesk from '@/components/khoj/TopicDesk';
import MagazineContentTab from './MagazineContentTab';
import { gradeSummaries } from './shared';

/**
 * The class teacher's Publishing Desk: the school's Free Writing tab, limited
 * to the grades they are class teacher of. Published School Magazine reading
 * lives in the separate sidebar item available to every teacher.
 */
export default function PublishingTab({ workspace }) {
  const classGrades = useMemo(
    () => gradeSummaries(workspace).filter((entry) => entry.classTeacher).map((entry) => entry.grade),
    [workspace],
  );
  const [grade, setGrade] = useRememberedState('teacher-workspace:publishing-grade', 'ALL');
  const [activeDesk, setActiveDesk] = useRememberedState('teacher-workspace:publishing-desk', 'free-writing');
  const activeGrade = classGrades.includes(grade) ? grade : 'ALL';
  const desk = ['magazine', 'research'].includes(activeDesk) ? activeDesk : 'free-writing';

  if (!classGrades.length) {
    return (
      <EmptyState
        icon={BookOpen}
        title="For class teachers"
        description="Student writing from the grades you are class teacher of."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Publishing desk" className="tabs tabs-fill">
        {[['free-writing', 'Free Writing'], ['magazine', 'Magazine'], ['research', 'Research']].map(([id, name]) => (
          <button key={id} type="button" role="tab" aria-selected={desk === id} onClick={() => setActiveDesk(id)} className="tab">{name}</button>
        ))}
      </div>

      {desk === 'research' ? <TopicDesk role="TEACHER" /> : desk === 'magazine' ? (
        <MagazineContentTab />
      ) : (
        <SchoolMagazineReviewManager
          listEndpoint="/api/teacher/publishing"
          articleEndpoint="/api/teacher/publishing"
          trackUnread={false}
          providedGradeOptions={classGrades}
          selectedGrade={activeGrade}
          onGradeChange={setGrade}
        />
      )}
    </div>
  );
}
