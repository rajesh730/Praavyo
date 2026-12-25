"use client";

import { useEffect, useRef } from "react";
import { GraduationCap, Mail, X } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import SchoolAdmissionForm from "@/components/public/SchoolAdmissionForm";
import SchoolInquiryForm from "@/components/public/SchoolInquiryForm";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import useHash from "@/lib/client/useHash";

function OpenForm({ id, title, children }) {
  const box = useRef(null);
  // It is drawn only after the tap, so the browser could not go to it by itself.
  useEffect(() => { box.current?.scrollIntoView({ block: "start" }); }, []);
  return (
    <section ref={box} id={id} className="mt-4 scroll-mt-20 border-t border-line pt-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <h2 className="pt-1.5">{title}</h2>
        <a href="#top" aria-label="Close" className="btn-icon btn-ghost -mr-2"><X aria-hidden /></a>
      </div>
      {children}
    </section>
  );
}

/**
 * The two ways to write to a school. A form opens on a tap, or by a link that
 * ends in #admission or #inquiry (the school shares such links).
 */
export default function SchoolForms({ school, grades, admission }) {
  const asked = useHash();
  const season = admission && gradeRangeText(admission.grades);
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {admission && <a href="#admission" className="btn btn-primary"><GraduationCap aria-hidden /> {admission.isOpen ? "Apply for admission" : "Apply for next year"}</a>}
        <a href="#inquiry" className={`btn ${admission ? "btn-secondary" : "btn-primary"}`}><Mail aria-hidden /> Send inquiry</a>
      </div>
      {asked === "admission" && admission && (
        <OpenForm key="admission" id="admission" title={["Admission", admission.isOpen && admission.academicYear].filter(Boolean).join(" for ")}>
          <div className="mb-4 space-y-1 text-sm text-muted">
            {admission.isOpen ? (
              <>
                <p>{season}{season && admission.deadline && "\u00a0· "}{admission.deadline && <>Last day <AppDate value={admission.deadline} /></>}</p>
                {admission.note && <p className="whitespace-pre-line text-body">{admission.note}</p>}
              </>
            ) : <p>Admission is closed for this year. Apply now for next year.</p>}
          </div>
          <SchoolAdmissionForm schoolId={school.id} schoolName={school.name} grades={admission.isOpen ? admission.grades : grades} closed={!admission.isOpen} />
        </OpenForm>
      )}
      {asked === "inquiry" && (
        <OpenForm key="inquiry" id="inquiry" title="Send an inquiry">
          <SchoolInquiryForm schoolId={school.id} schoolName={school.name} />
        </OpenForm>
      )}
    </div>
  );
}
