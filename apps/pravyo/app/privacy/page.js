import InfoPageShell, {
  InfoSection,
  SUPPORT_EMAIL,
} from "@/components/public/InfoPageShell";

export const metadata = {
  alternates: { canonical: "/privacy" },
  title: "Privacy Policy",
  description:
    "How Praavyo collects, uses, and protects school and student information.",
};

export default function PrivacyPolicyPage() {
  return (
    <InfoPageShell
      eyebrow="Legal"
      title="Privacy Policy"
      intro="Praavyo helps schools showcase student talent, events, and verified achievements. Because we work with schools and students, we take privacy seriously. This page explains, in plain language, what information we store and how it is used."
      updated="January 2, 2027"
    >
      <InfoSection title="What information we collect">
        <p>
          <strong>School information:</strong> school name, location, contact
          details, principal name, and the content schools choose to publish
          (events, notices, magazines, showcase profiles).
        </p>
        <p>
          <strong>Student information:</strong> registered by the school —
          student name, grade, roll number, and optionally a parent or guardian
          contact email. Students may also create writings and earn
          achievements and certificates through school and platform events.
        </p>
        <p>
          <strong>Students who join without a school:</strong> name, grade,
          email and password, and, only if they choose, a parent&apos;s phone
          number, their own phone number and their school&apos;s name.
        </p>
        <p>
          <strong>Student photos:</strong> only if the student adds one. The
          school approves it before linked guardians see it. A student without
          a school adds their own photo, and nobody checks it first. It is
          public only while the student&apos;s own profile is public.
        </p>
        <p>
          <strong>Teacher information:</strong> registered by the school —
          name, subject, and role within the school.
        </p>
        <p>
          <strong>Account information:</strong> login email or username and a
          securely hashed password. We never store passwords in readable form.
        </p>
        <p>
          <strong>Visits:</strong> we count how many devices open Praavyo each
          day, how many pages they open, and if they are phones or computers.
          So that a device is not counted twice, your browser keeps a random
          number for one year. We do not keep your name or IP address with it.
          If you are signed in, we also keep which account, account type and
          school it was. We delete these records after about two years.
        </p>
      </InfoSection>

      <InfoSection title="What is public and what is private">
        <p>
          Marks, results, attendance, phone numbers and addresses are{" "}
          <strong>private</strong> and never on a student&apos;s profile. The
          profile itself (name, picture, grade, school, certificates, projects
          and published writing) can be seen by people who are signed in to
          Praavyo: students, teachers, schools and approved organisations. New
          profiles start this way, and the student can close theirs at any
          time. The whole internet sees a profile only if the student chooses
          it, and for a student in a school only after a parent&apos;s yes.
          Other information appears on public pages only when it is
          deliberately published:
        </p>
        <ul>
          <li>Schools choose what appears on their public profile.</li>
          <li>An approved organisation is shown with its name, logo, website and what it wrote about itself, never its phone or email.</li>
          <li>
            A school decides which of its students&apos; writings appear publicly.
            A student without a school decides this for their own writing,
            and Praavyo can delete it.
          </li>
          <li>
            From Grade 6, students of the same class and school can write text
            messages to each other. A school reads only a message that a student reports,
            with the few before it, and can turn messages off. Messages are
            deleted after one year.
          </li>
          <li>
            Students without a school can write to each other only after both
            follow each other, from Grade 6 and on the same level: Grades 6 to
            8, Grades 9 to 12, or bachelor. Praavyo reads only a message that a
            student reports, with the few before it. We do not check the age or
            identity of someone who joins without a school.
          </li>
          <li>
            A student with public writing may be named on the home page with
            their grade, school and the title. Their photo appears there only
            if their profile is public.
          </li>
          <li>
            Achievements and certificates appear publicly only when results are
            published and marked public.
          </li>
        </ul>
        <p>
          Internal records — rosters, grades, roll numbers, parent contacts,
          and unpublished work — are never shown publicly.
        </p>
      </InfoSection>

      <InfoSection title="Children's privacy">
        <p>
          Students are registered on Praavyo by their school, and the school
          acts as the responsible authority for that data. We expect schools to
          obtain any consent required from parents or guardians before
          registering students or publishing student work. Parents or guardians
          can contact their school, or us directly, to review or remove a
          student&apos;s information.
        </p>
        <p>
          A student up to Grade 12 may also join without a school, for
          learning. Their details are used only for learning, events,
          certificates and their portfolio. They can follow each other, and
          people signed in to Praavyo see who follows whom. Their profile starts open to people
          signed in to Praavyo, and the student decides if it is closed or
          public. A public profile also
          shows the portfolio, and approved organisers can find them by the talents
          they choose. Praavyo&apos;s team reads
          the writing they make public and can delete it. A parent&apos;s phone
          number is optional. If there is one, organisers of an event the student joins, and approved
          organisers who open a public profile, can see that number so they
          can contact the parent. They do not see the student&apos;s own phone
          or email.
        </p>
        <p>
          When a student of a school accepts an invitation from an approved
          organiser, that organiser sees the student&apos;s name and grade, and
          the school&apos;s contact. They do not see the family&apos;s phone
          number.
        </p>
      </InfoSection>

      <InfoSection title="How we use information">
        <ul>
          <li>To operate the platform: dashboards, events, certificates.</li>
          <li>
            To send service emails (account approval, student credentials).
          </li>
          <li>To keep the platform secure and prevent abuse.</li>
        </ul>
        <p>
          We do <strong>not</strong> sell personal information, and we do not
          share it with advertisers.
        </p>
      </InfoSection>

      <InfoSection title="Where data is stored and how it is protected">
        <p>
          Data is stored in a managed MongoDB Atlas database hosted on cloud
          infrastructure. Connections are encrypted, passwords are hashed, and
          access to school data is restricted by role — a school can only see
          its own records.
        </p>
      </InfoSection>

      <InfoSection title="Removing your data">
        <p>
          Schools can archive or delete student, teacher, and content records
          from their dashboard. To remove a school account entirely, or for any
          data request, email us at <strong>{SUPPORT_EMAIL}</strong> and we
          will respond within a few business days.
        </p>
      </InfoSection>

      <InfoSection title="Changes to this policy">
        <p>
          If this policy changes in a meaningful way, we will update this page
          and note the new date at the top. Questions? Email{" "}
          <strong>{SUPPORT_EMAIL}</strong>.
        </p>
      </InfoSection>
    </InfoPageShell>
  );
}
