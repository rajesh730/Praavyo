"use client";

import { readJson } from "@/lib/client/readJson";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { ChoiceList } from "@/components/events/EventEditorParts";
import { AudienceLocationFields } from "@/components/location/NepalLocationFields";
import { canonicalDistrict, canonicalProvince, isUsableMunicipality } from "@/lib/location/nepalLocations";

/**
 * "Which schools should hear about it?" for everything an organisation offers:
 * events, trainings and opportunities. The value is
 * { reachType, province, district, municipality, selectedSchools: [{ id, name }] }.
 */
const REACH_OPTIONS = [
  ["NATIONWIDE", "All Nepal", "Every active school."],
  ["PROVINCE", "One province", "Schools in one province."],
  ["DISTRICT", "One district", "Schools in one district."],
  ["MUNICIPALITY", "One municipality", "Schools in one municipality."],
  ["SELECTED_SCHOOLS", "Chosen schools", "Only the schools you pick."],
];

/** Form fields from saved targeting. Saved schools are ids until named. */
export function audienceFields(targeting) {
  return {
    reachType: targeting?.reachType || "NATIONWIDE",
    province: targeting?.province || "",
    district: targeting?.district || "",
    municipality: targeting?.municipality || "",
    selectedSchools: (targeting?.selectedSchools || []).map((school) =>
      school?.name ? school : { id: String(school?.id || school?._id || school), name: "" }
    ),
  };
}

export const audiencePayload = (form) => ({
  reachType: form.reachType,
  province: form.province,
  district: form.district,
  municipality: form.municipality,
  selectedSchools: form.selectedSchools.map((school) => school.id),
});

/** Same rules as lib/schools/schoolAudience.js cleanAudienceTargeting, checked early. */
export function audienceProblem(form) {
  if (form.reachType === "PROVINCE" && !canonicalProvince(form.province)) return "Choose the province.";
  if (["DISTRICT", "MUNICIPALITY"].includes(form.reachType) && !canonicalDistrict(form.district)) return "Choose the district.";
  if (form.reachType === "MUNICIPALITY" && !isUsableMunicipality(form.municipality)) return "Enter the municipality name.";
  if (form.reachType === "SELECTED_SCHOOLS" && form.selectedSchools.length === 0) return "Choose at least one school.";
  return "";
}

export default function AudiencePicker({ value, onChange, problem = "" }) {
  return (
    <div className="grid gap-4">
      <ChoiceList
        label="Which schools should hear about it?"
        value={value.reachType}
        onChange={(reachType) => onChange({ reachType })}
        options={REACH_OPTIONS}
      />
      <AudienceLocationFields
        reachType={value.reachType}
        value={{ province: value.province, district: value.district, municipality: value.municipality }}
        onChange={onChange}
      />
      {value.reachType === "SELECTED_SCHOOLS" && (
        <SchoolSearch chosen={value.selectedSchools} onChange={(selectedSchools) => onChange({ selectedSchools })} />
      )}
      {problem && <p role="alert" className="text-sm text-danger">{problem}</p>}
    </div>
  );
}

async function fetchSchools(params, signal) {
  const res = await fetch(`/api/organizer/event-schools?${new URLSearchParams(params)}`, { signal, cache: "no-store" });
  if (!res.ok) throw new Error("School search failed");
  return (await readJson(res)).data?.schools || [];
}

function SchoolSearch({ chosen, onChange }) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState({ query: "", schools: [], failed: false });
  const [names, setNames] = useState({});
  const term = query.trim();
  const searching = term.length >= 2 && found.query !== term;
  const results = term.length >= 2 && !searching ? found.schools : [];

  useEffect(() => {
    if (term.length < 2) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchSchools({ query: term }, controller.signal)
        .then((schools) => setFound({ query: term, schools, failed: false }))
        .catch((error) => error.name !== "AbortError" && setFound({ query: term, schools: [], failed: true }));
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  // Schools of a saved offer arrive as ids: fetch their names once.
  const unnamed = chosen.filter((school) => !school.name && !names[school.id]).map((school) => school.id).join(",");
  useEffect(() => {
    if (!unnamed) return undefined;
    const controller = new AbortController();
    fetchSchools({ ids: unnamed }, controller.signal)
      .then((schools) =>
        setNames((current) => ({
          ...current,
          ...Object.fromEntries(unnamed.split(",").map((id) => [id, "School no longer active"])),
          ...Object.fromEntries(schools.map((school) => [school.id, school.name])),
        }))
      )
      .catch(() => {});
    return () => controller.abort();
  }, [unnamed]);

  const has = (id) => chosen.some((school) => school.id === id);
  const toggle = (school) => onChange(has(school.id) ? chosen.filter((item) => item.id !== school.id) : [...chosen, { id: school.id, name: school.name }]);

  return (
    <div>
      <label htmlFor="audience-schools" className="label">
        Schools <span className="font-normal text-muted">({chosen.length} chosen)</span>
      </label>
      <input
        id="audience-schools"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
        placeholder="Type a school name"
        className="input w-full"
      />
      {chosen.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {chosen.map((school) => {
            const name = school.name || names[school.id] || "School";
            return (
              <button key={school.id} type="button" onClick={() => toggle(school)} className="btn btn-secondary btn-sm" aria-label={`Remove ${name}`}>
                {name} <X aria-hidden />
              </button>
            );
          })}
        </div>
      )}
      <ul className="m-0 mt-2 max-h-64 list-none divide-y divide-line overflow-y-auto p-0">
        {searching && <li className="py-2 text-sm text-muted">Searching...</li>}
        {results.map((school) => (
          <li key={school.id}>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2 text-sm">
              <input type="checkbox" checked={has(school.id)} onChange={() => toggle(school)} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink">{school.name}</span>
                <span className="block truncate text-xs text-muted">
                  {[school.municipality, school.district, school.province].filter(Boolean).join(", ")}
                </span>
              </span>
            </label>
          </li>
        ))}
        {term.length >= 2 && !searching && results.length === 0 && (
          <li className="py-2 text-sm text-muted">{found.failed ? "The search did not work. Type again to retry." : `No school matches “${term}”.`}</li>
        )}
      </ul>
    </div>
  );
}
