"use client";
/* eslint-disable react-hooks/set-state-in-effect -- effects hydrate the editor from changing server/route inputs. */

import { readJson } from "@/lib/client/readJson";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import { dateOfIso } from "@pravyo/cas/components/ui/NepaliCalendar";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { formatDate } from "@/lib/shared/nepaliDate";
import { eventTimeText } from "@/lib/events/eventWhen";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { ChoiceList, EventManagersPicker, Field, ReviewCard } from "./EventEditorParts";
import { buildGradeLabels, normalizeGradeValue, sortGrades } from "@/lib/academics/schoolGrades";
import { validateEventCapacity } from "@/lib/events/eventCapacity";
import AudiencePicker, { audienceFields, audiencePayload, audienceProblem } from "@/components/location/AudiencePicker";
import { describeAudience } from "@/lib/location/nepalLocations";

function getTodayInputValue() {
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  return today.toISOString().split("T")[0];
}

const reachLabel = (targeting) => describeAudience(targeting || {});

function buildInitialFormData(initialData, ownerMode) {
  const defaultScope = ownerMode === "school" ? "SCHOOL" : "PLATFORM";
  const targeting = initialData?.targeting || {};
  const resolvedParticipationFormat =
    initialData?.participationFormat === "TEAM" ||
    initialData?.minTeamSize ||
    initialData?.maxTeamSize
      ? "TEAM"
      : "INDIVIDUAL";

  return {
    title: initialData?.title || "",
    description: initialData?.description || "",
    date: initialData?.date
      ? new Date(initialData.date).toISOString().split("T")[0]
      : "",
    startTime: initialData?.startTime || "",
    endTime: initialData?.endTime || "",
    location: initialData?.location || "",
    registrationDeadline: initialData?.registrationDeadline
      ? new Date(initialData.registrationDeadline).toISOString().split("T")[0]
      : "",
    maxParticipants: initialData?.maxParticipants || "",
    maxParticipantsPerSchool:
      ownerMode === "school" ? "" : initialData?.maxParticipantsPerSchool || "",
    participationFormat: resolvedParticipationFormat,
    openToIndependents: Boolean(initialData?.openToIndependents),
    minTeamSize: initialData?.minTeamSize || "",
    maxTeamSize: initialData?.maxTeamSize || "",
    eligibleGrades: (initialData?.eligibleGrades || [])
      .map(normalizeGradeValue)
      .filter(Boolean),
    eventScope: initialData?.eventScope || defaultScope,
    eventType:
      ownerMode === "school" ? "COMPETITION" : initialData?.eventType || "COMPETITION",
    visibility: "PUBLIC",
    registrationMode:
      resolvedParticipationFormat === "TEAM"
        ? "THROUGH_SCHOOL"
        : initialData?.registrationMode || "THROUGH_SCHOOL",
    featuredOnLanding: false,
    publicHighlightsEnabled: true,
    // For a school event these are the teachers the school lets manage it.
    assignedMentors: (initialData?.assignedMentors || []).map((mentor) =>
      String(mentor?._id || mentor)
    ),
    ...audienceFields(targeting),
  };
}

export default function EventEditorForm({
  onEventCreated,
  initialData = null,
  onCancel,
  ownerMode = "platform",
  allowScopeSelection = null,
}) {
  const isEditing = Boolean(initialData);
  const resolvedOwnerMode = isEditing
    ? initialData?.ownerType === "ORGANIZER"
      ? "organizer"
      : initialData?.eventScope === "SCHOOL"
      ? "school"
      : "platform"
    : ownerMode;
  const isOrganizerFlow = resolvedOwnerMode === "organizer";
  // An organiser's event is always a platform event; the scope is not theirs to change.
  const canChooseScope = isOrganizerFlow ? false : allowScopeSelection ?? isEditing;
  const defaultScope = resolvedOwnerMode === "school" ? "SCHOOL" : "PLATFORM";
  const isSchoolOwnedFlow = resolvedOwnerMode === "school";
  // Until Praavyo approves it, an organisation can still correct everything;
  // afterwards only dates and limits (the server enforces this).
  const approvedOffer = isOrganizerFlow && isEditing && initialData?.status === "APPROVED";

  // A new event keeps what was typed while the person visits another screen.
  // Editing always starts from the saved event.
  const editState = useState(() => buildInitialFormData(initialData, resolvedOwnerMode));
  const draftState = useRememberedState(`event-editor:${resolvedOwnerMode}`, () =>
    buildInitialFormData(null, resolvedOwnerMode)
  );
  const [formData, setFormData] = isEditing ? editState : draftState;
  const { calendar } = useCalendarPreference();
  const [problems, setProblems] = useState({});
  const topRef = useRef(null);
  const [status, setStatus] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [schoolGrades, setSchoolGrades] = useState(() =>
    resolvedOwnerMode === "school" ? [] : buildGradeLabels()
  );
  const [activeStep, setActiveStep] = useState("basic");
  // The school's active teachers, for "Teachers who manage this event".
  // Stays null when it cannot load (a teacher filling the form has no access
  // to the list), which hides the picker.
  const [schoolTeachers, setSchoolTeachers] = useState(null);
  const [teacherQuery, setTeacherQuery] = useState("");

  useEffect(() => {
    if (!isSchoolOwnedFlow) return undefined;
    let active = true;
    fetch("/api/teachers?status=ACTIVE&limit=200", { cache: "no-store" })
      .then((res) => (res.ok ? readJson(res) : null))
      .then((data) => {
        if (active && Array.isArray(data?.teachers)) setSchoolTeachers(data.teachers);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isSchoolOwnedFlow]);

  const toggleManager = (teacherId) =>
    setFormData((prev) => {
      const current = prev.assignedMentors || [];
      return {
        ...prev,
        assignedMentors: current.includes(teacherId)
          ? current.filter((id) => id !== teacherId)
          : [...current, teacherId],
      };
    });

  const eventTypes = [
    "COMPETITION",
    "SHOWCASE",
    "AUDITION",
    "WORKSHOP",
    "EXHIBITION",
    "FESTIVAL",
    "OTHER",
  ];
  useEffect(() => {
    if (initialData) setFormData(buildInitialFormData(initialData, resolvedOwnerMode));
  }, [initialData, resolvedOwnerMode, setFormData]);

  useEffect(() => {
    let isActive = true;

    const loadGrades = async () => {
      if (resolvedOwnerMode !== "school") {
        setSchoolGrades(buildGradeLabels());
        return;
      }

      try {
        const res = await fetch("/api/school/grade-structure", {
          cache: "no-store",
        });
        if (!res.ok) throw new Error("Failed to load school grades");

        const data = await readJson(res);
        const grades = (data.grades || data.data?.grades || [])
          .map((grade) => normalizeGradeValue(grade.name || grade._id || grade))
          .filter(Boolean);

        if (isActive) {
          setSchoolGrades(grades.length > 0 ? grades : buildGradeLabels());
        }
      } catch (error) {
        if (isActive) {
          setSchoolGrades(buildGradeLabels());
        }
      }
    };

    loadGrades();

    return () => {
      isActive = false;
    };
  }, [resolvedOwnerMode]);

  useEffect(() => {
    if (resolvedOwnerMode !== "school" || schoolGrades.length === 0) return;

    setFormData((prev) => ({
      ...prev,
      eligibleGrades: prev.eligibleGrades.filter((grade) =>
        schoolGrades.includes(normalizeGradeValue(grade))
      ),
    }));
  }, [resolvedOwnerMode, schoolGrades, setFormData]);

  const handleGradeChange = (grade) => {
    setFormData((prev) => {
      const grades = prev.eligibleGrades.includes(grade)
        ? prev.eligibleGrades.filter((g) => g !== grade)
        : [...prev.eligibleGrades, grade];
      return { ...prev, eligibleGrades: grades };
    });
  };

  const toggleGroup = (groupGrades) => {
    setFormData((prev) => {
      const allSelected = groupGrades.every((g) =>
        prev.eligibleGrades.includes(g)
      );
      const nextGrades = allSelected
        ? prev.eligibleGrades.filter((g) => !groupGrades.includes(g))
        : [...new Set([...prev.eligibleGrades, ...groupGrades])];

      return { ...prev, eligibleGrades: nextGrades };
    });
  };

  // Praavyo and organisations choose which schools an event is sent to.
  const sendsToSchools = isOrganizerFlow || (!isSchoolOwnedFlow && (!canChooseScope || formData.eventScope !== "SCHOOL"));

  // Only an individual event run across schools can take students who have none.
  const canOpenToIndependents =
    !isSchoolOwnedFlow &&
    formData.participationFormat !== "TEAM" &&
    (!canChooseScope || formData.eventScope !== "SCHOOL");

  const saveEvent = async () => {
    setStatus("sending");
    setErrorMessage("");

    try {
      if (
        !formData.title.trim() ||
        !formData.date ||
        !formData.description.trim()
      ) {
        setErrorMessage("Event title, event date, and description are required.");
        setStatus("error");
        setActiveStep("basic");
        return;
      }

      const audienceMessage = sendsToSchools && !approvedOffer ? audienceProblem(formData) : "";
      if (audienceMessage) {
        setErrorMessage(audienceMessage);
        setStatus("error");
        setActiveStep("schools");
        return;
      }

      const capacityValidation = validateEventCapacity({
        maxParticipants: formData.maxParticipants,
        maxParticipantsPerSchool: formData.maxParticipantsPerSchool,
      });

      if (capacityValidation.message) {
        setErrorMessage(capacityValidation.message);
        setStatus("error");
        setActiveStep("registration");
        return;
      }

      const url = initialData
        ? `/api/events/${initialData._id}`
        : isOrganizerFlow
        ? "/api/organizer/events"
        : "/api/events";
      const method = initialData ? "PUT" : "POST";

      const resolvedPayloadScope = canChooseScope ? formData.eventScope : defaultScope;
      const resolvedRegistrationMode =
        formData.participationFormat === "TEAM"
          ? "THROUGH_SCHOOL"
          : resolvedPayloadScope !== "SCHOOL"
          ? "THROUGH_SCHOOL"
          : formData.registrationMode === "DIRECT"
          ? "DIRECT"
          : "THROUGH_SCHOOL";

      const payload = {
        ...formData,
        eventScope: resolvedPayloadScope,
        eventType: isSchoolOwnedFlow ? "COMPETITION" : formData.eventType,
        visibility: "PUBLIC",
        registrationMode: resolvedRegistrationMode,
        featuredOnLanding: false,
        publicHighlightsEnabled: true,
        registrationDeadline: formData.registrationDeadline || null,
        maxParticipants: capacityValidation.totalStudentCapacity,
        maxParticipantsPerSchool: isSchoolOwnedFlow
          ? null
          : capacityValidation.maxStudentsPerSchool,
        openToIndependents: canOpenToIndependents && Boolean(formData.openToIndependents),
        minTeamSize:
          formData.participationFormat === "TEAM" && formData.minTeamSize !== ""
            ? Number(formData.minTeamSize)
            : null,
        maxTeamSize:
          formData.participationFormat === "TEAM" && formData.maxTeamSize !== ""
            ? Number(formData.maxTeamSize)
            : null,
        assignedMentors: formData.assignedMentors || [],
      };
      ["reachType", "province", "district", "municipality", "selectedSchools"].forEach(
        (key) => delete payload[key]
      );
      if (isOrganizerFlow) {
        // Organisers run their own events: no school teachers to assign.
        delete payload.assignedMentors;
        delete payload.eventScope;
      }
      if (sendsToSchools && !approvedOffer) payload.targeting = audiencePayload(formData);

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setStatus("success");
        if (!initialData) {
          setFormData(buildInitialFormData(null, resolvedOwnerMode));
          setActiveStep("basic");
        }
        onEventCreated?.();
        setTimeout(() => setStatus(""), 3000);
      } else {
        const data = await res.json().catch(() => ({}));
        setErrorMessage(data.message || "Failed to save event.");
        setStatus("error");
      }
    } catch (error) {
      console.error("Failed to save event", error);
      setErrorMessage("Failed to save event.");
      setStatus("error");
    }
  };

  const steps = useMemo(
    () => [
      { id: "basic", label: "Event" },
      ...(sendsToSchools ? [{ id: "schools", label: "Schools" }] : []),
      { id: "audience", label: "Grades" },
      { id: "registration", label: "Joining" },
      { id: "review", label: "Check" },
    ],
    [sendsToSchools]
  );
  const activeStepIndex = steps.findIndex((step) => step.id === activeStep);
  useEffect(() => {
    if (!steps.some((step) => step.id === activeStep)) {
      setActiveStep("basic");
    }
  }, [activeStep, steps]);
  const goTo = (id) => {
    setActiveStep(id);
    setErrorMessage("");
    setStatus((current) => (current === "error" ? "" : current));
    topRef.current?.scrollIntoView({ block: "start" });
  };
  const set = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setProblems((current) => ({ ...current, [field]: undefined }));
  };

  // What is missing or wrong on one step, by field name.
  const problemsIn = (id) => {
    const found = {};
    if (id === "basic") {
      if (!formData.title.trim()) found.title = "Write the name of the event.";
      if (!formData.date) found.date = "Choose the date of the event.";
      if (formData.endTime && !formData.startTime) found.startTime = "Choose when it starts.";
      else if (formData.endTime && formData.endTime <= formData.startTime) found.endTime = "It must end after it starts.";
      if (!formData.description.trim()) found.description = "Write a few words about the event.";
    }
    if (id === "schools" && !approvedOffer) {
      const message = audienceProblem(formData);
      if (message) found.schools = message;
    }
    if (id === "registration") {
      const { message } = validateEventCapacity(formData);
      if (message) found.maxParticipants = message;
      const { minTeamSize, maxTeamSize } = formData;
      if (isTeam && minTeamSize && maxTeamSize && Number(minTeamSize) > Number(maxTeamSize)) {
        found.maxTeamSize = "The largest team cannot be smaller than the smallest.";
      }
    }
    return found;
  };

  // "Next" checks this step; the last step checks them all, then saves.
  const forward = (event) => {
    event.preventDefault();
    if (status === "sending") return;
    for (const step of steps.slice(0, activeStepIndex + 1)) {
      const found = problemsIn(step.id);
      const first = Object.keys(found)[0];
      if (first) {
        setProblems(found);
        if (step.id !== activeStep) setActiveStep(step.id);
        setTimeout(() => document.getElementById(`event-${first}`)?.focus(), 0);
        return;
      }
    }
    setProblems({});
    if (activeStep === "review") saveEvent();
    else goTo(steps[activeStepIndex + 1].id);
  };

  const isTeam = formData.participationFormat === "TEAM";
  const unit = isTeam ? "teams" : "students";
  const showDate = (iso) => (iso ? formatDate(dateOfIso(iso), calendar) : "");
  const field = (name) => ({
    id: `event-${name}`,
    value: formData[name],
    onChange: (event) => set(name, event.target.value),
    "aria-invalid": Boolean(problems[name]),
    "aria-describedby": problems[name] ? `event-${name}-problem` : undefined,
    className: `input w-full ${problems[name] ? "input-invalid" : ""}`,
  });
  const heading = isEditing
    ? "Edit event"
    : isSchoolOwnedFlow
      ? "New school event"
      : isOrganizerFlow
        ? "New event"
        : "New platform event";
  const allGrades = schoolGrades.length > 0 && schoolGrades.every((grade) => formData.eligibleGrades.includes(grade));

  return (
    <form
      onSubmit={forward}
      noValidate
      ref={topRef}
      className={isEditing ? "flex min-h-full flex-col bg-surface" : "card scroll-mt-24 p-4 sm:p-5"}
    >
      <div className={isEditing ? "flex-1 p-4 sm:p-5" : ""}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2>{heading}</h2>
          {isEditing && onCancel && (
            <button type="button" onClick={onCancel} className="btn btn-ghost btn-icon" aria-label="Close without saving">
              <X aria-hidden />
            </button>
          )}
        </div>

        <ol className="steps mb-5" aria-label="Steps">
          {steps.map((step, index) => (
            <li
              key={step.id}
              className={index === activeStepIndex ? "is-now" : index < activeStepIndex ? "is-done" : ""}
              aria-current={index === activeStepIndex ? "step" : undefined}
            >
              {index + 1}. {step.label}
            </li>
          ))}
        </ol>

        {activeStep === "basic" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="title" label="Name of the event" problem={problems.title} wide>
              <input type="text" autoComplete="off" {...field("title")} />
            </Field>
            <Field name="date" label="Date" problem={problems.date}>
              <DatePickerField
                id="event-date"
                value={formData.date}
                calendar={calendar}
                min={getTodayInputValue()}
                onChange={(value) => {
                  set("date", value);
                  // Joining can never close after the event itself.
                  if (value && formData.registrationDeadline > value) set("registrationDeadline", value);
                }}
              />
            </Field>
            <Field name="location" label="Place" optional>
              <input type="text" autoComplete="off" maxLength={160} placeholder="School ground" {...field("location")} />
            </Field>
            <Field name="startTime" label="Starts at" optional problem={problems.startTime}>
              <input type="time" {...field("startTime")} />
            </Field>
            <Field name="endTime" label="Ends at" optional problem={problems.endTime}>
              <input type="time" {...field("endTime")} />
            </Field>
            {!isSchoolOwnedFlow && (
              <Field name="eventType" label="Kind of event">
                <select {...field("eventType")}>
                  {eventTypes.map((type) => (
                    <option key={type} value={type}>{readable(type)}</option>
                  ))}
                </select>
              </Field>
            )}
            {canChooseScope && !isSchoolOwnedFlow && (
              <Field name="eventScope" label="Who runs it">
                <select
                  {...field("eventScope")}
                  onChange={(event) =>
                    setFormData((prev) => ({
                      ...prev,
                      eventScope: event.target.value,
                      registrationMode: event.target.value === "SCHOOL" ? prev.registrationMode : "THROUGH_SCHOOL",
                    }))
                  }
                >
                  <option value="PLATFORM">Praavyo</option>
                  <option value="SCHOOL">One school</option>
                </select>
              </Field>
            )}
            <ChoiceList
              label="How students take part"
              value={formData.participationFormat}
              onChange={(value) =>
                setFormData((prev) => ({
                  ...prev,
                  participationFormat: value,
                  registrationMode: value === "TEAM" ? "THROUGH_SCHOOL" : prev.registrationMode,
                  minTeamSize: value === "TEAM" ? prev.minTeamSize : "",
                  maxTeamSize: value === "TEAM" ? prev.maxTeamSize : "",
                }))
              }
              options={[
                ["INDIVIDUAL", "One by one", "Speech, drawing, solo song"],
                ["TEAM", "In teams", "Football, quiz, group dance"],
              ]}
            />
            <Field name="description" label="About the event" problem={problems.description} wide>
              <textarea rows={4} {...field("description")} />
            </Field>
          </div>
        )}

        {activeStep === "schools" && sendsToSchools && (
          <div className="grid gap-4">
            {approvedOffer ? (
              <p className="text-sm text-ink">
                Sent to: <strong>{reachLabel(initialData?.targeting)}</strong>. These schools were already told, so this
                cannot be changed.
              </p>
            ) : (
              <>
                <AudiencePicker
                  value={formData}
                  onChange={(patch) => {
                    setFormData((prev) => ({ ...prev, ...patch }));
                    setProblems({});
                  }}
                  problem={problems.schools}
                />
                <p className="text-sm text-muted">
                  {isOrganizerFlow ? "Praavyo checks the event first. " : ""}These schools are told, and each decides
                  whether to take part.
                </p>
              </>
            )}
          </div>
        )}

        {activeStep === "audience" && (
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="label">Which grades can join?</legend>
            <p className="mb-3 text-sm text-muted">
              {formData.eligibleGrades.length === 0
                ? "None chosen, so every grade can join."
                : `${formData.eligibleGrades.length} chosen.`}{" "}
              Everyone can still see the event.
            </p>
            {schoolGrades.length === 0 ? (
              <p className="text-sm text-muted">Loading grades...</p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {schoolGrades.map((grade) => {
                    const on = formData.eligibleGrades.includes(grade);
                    return (
                      <button
                        key={grade}
                        type="button"
                        aria-pressed={on}
                        onClick={() => handleGradeChange(grade)}
                        className={`btn px-2 ${on ? "btn-primary" : "btn-secondary"}`}
                      >
                        {grade}
                      </button>
                    );
                  })}
                </div>
                <button type="button" onClick={() => toggleGroup(schoolGrades)} className="btn btn-ghost mt-2">
                  {allGrades ? "Clear all" : "Choose all"}
                </button>
              </>
            )}
          </fieldset>
        )}

        {activeStep === "registration" && (
          <div className="grid gap-4 sm:grid-cols-2">
            {isSchoolOwnedFlow &&
              (isTeam ? (
                <p className="text-sm text-muted sm:col-span-2">
                  The school makes the teams, so students cannot join a team event by themselves.
                </p>
              ) : (
                <ChoiceList
                  label="Who adds the students?"
                  value={formData.registrationMode === "DIRECT" ? "DIRECT" : "THROUGH_SCHOOL"}
                  onChange={(value) => set("registrationMode", value)}
                  options={[
                    ["THROUGH_SCHOOL", "The school", "Teachers or the office add names. Parents can add their own child."],
                    ["DIRECT", "Students themselves", "They tap Enroll; you can still edit the list"],
                  ]}
                />
              ))}
            {canOpenToIndependents &&
              (approvedOffer ? (
                <p className="text-sm text-ink sm:col-span-2">
                  Students without a school: <strong>{formData.openToIndependents ? "can join" : "cannot join"}</strong>.
                  Praavyo approved this, so it cannot be changed.
                </p>
              ) : (
                <ChoiceList
                  label="Can students without a school join?"
                  value={formData.openToIndependents ? "YES" : "NO"}
                  onChange={(value) => set("openToIndependents", value === "YES")}
                  options={[
                    ["NO", "No, schools only", "Only schools send students"],
                    ["YES", "Yes, open to independent students", "They join by themselves, from any place"],
                  ]}
                />
              ))}
            <Field name="registrationDeadline" label="Last day to join" optional>
              <DatePickerField
                id="event-registrationDeadline"
                value={formData.registrationDeadline}
                calendar={calendar}
                min={getTodayInputValue()}
                max={formData.date}
                onChange={(value) => set("registrationDeadline", value)}
              />
            </Field>
            <Field
              name="maxParticipants"
              label={`Most ${unit} allowed`}
              optional
              problem={problems.maxParticipants}
              hint={isSchoolOwnedFlow ? "Leave empty for no limit." : "In total, from everywhere. Leave empty for no limit."}
            >
              <input type="number" inputMode="numeric" min="1" {...field("maxParticipants")} />
            </Field>
            {!isSchoolOwnedFlow && (
              <Field name="maxParticipantsPerSchool" label={`Most ${unit} from one school`} optional hint="Leave empty for no limit.">
                <input type="number" inputMode="numeric" min="1" {...field("maxParticipantsPerSchool")} />
              </Field>
            )}
            {isTeam && (
              <>
                <Field name="minTeamSize" label="Smallest team" optional>
                  <input type="number" inputMode="numeric" min="1" {...field("minTeamSize")} />
                </Field>
                <Field name="maxTeamSize" label="Largest team" optional problem={problems.maxTeamSize}>
                  <input type="number" inputMode="numeric" min="1" {...field("maxTeamSize")} />
                </Field>
              </>
            )}
            {isSchoolOwnedFlow && schoolTeachers && (
              <EventManagersPicker
                teachers={schoolTeachers}
                selected={formData.assignedMentors || []}
                onToggle={toggleManager}
                query={teacherQuery}
                onQuery={setTeacherQuery}
              />
            )}
          </div>
        )}

        {activeStep === "review" && (
          <div className="grid gap-4">
            <ReviewCard
              title="Event"
              onEdit={() => goTo("basic")}
              rows={[
                ["Name", formData.title],
                ["Date", showDate(formData.date)],
                ...(formData.startTime ? [["Time", eventTimeText(formData)]] : []),
                ...(formData.location.trim() ? [["Place", formData.location.trim()]] : []),
                ...(isSchoolOwnedFlow ? [] : [["Kind", readable(formData.eventType)]]),
                ...(canChooseScope && !isSchoolOwnedFlow
                  ? [["Who runs it", formData.eventScope === "SCHOOL" ? "One school" : "Praavyo"]]
                  : []),
                ["Taking part", isTeam ? "In teams" : "One by one"],
                ["About", formData.description],
              ]}
            />
            {sendsToSchools && (
              <ReviewCard
                title="Schools"
                onEdit={() => goTo("schools")}
                rows={[["Sent to", reachLabel(approvedOffer ? initialData?.targeting : formData)]]}
              />
            )}
            <ReviewCard
              title="Grades"
              onEdit={() => goTo("audience")}
              rows={[["Can join", formData.eligibleGrades.length ? gradeRangeText(formData.eligibleGrades) : "Every grade"]]}
            />
            <ReviewCard
              title="Joining"
              onEdit={() => goTo("registration")}
              rows={[
                [
                  "Added by",
                  isSchoolOwnedFlow
                    ? formData.registrationMode === "DIRECT" ? "Students themselves" : "The school"
                    : "Each school (it can let its students join by themselves)",
                ],
                ...(canOpenToIndependents
                  ? [["Students without a school", formData.openToIndependents ? "Can join by themselves" : "Cannot join"]]
                  : []),
                ["Last day", showDate(formData.registrationDeadline) || "No last day"],
                ["Limit", formData.maxParticipants ? `${formData.maxParticipants} ${unit}` : "No limit"],
                ...(isSchoolOwnedFlow
                  ? []
                  : [["From one school", formData.maxParticipantsPerSchool ? `${formData.maxParticipantsPerSchool} ${unit}` : "No limit"]]),
                ...(isTeam
                  ? [["Team size", `${formData.minTeamSize || "Any"} to ${formData.maxTeamSize || "any"} members`]]
                  : []),
                ...(isSchoolOwnedFlow && schoolTeachers
                  ? [[
                      "Managed by",
                      schoolTeachers
                        .filter((teacher) => (formData.assignedMentors || []).includes(String(teacher._id)))
                        .map((teacher) => teacher.name)
                        .join(", ") || "School office only",
                    ]]
                  : []),
              ]}
            />
          </div>
        )}

        {status === "error" && (
          <p role="alert" className="mt-4 rounded-control bg-danger-soft px-3 py-2.5 text-sm font-medium text-danger">
            {errorMessage || "The event was not saved. Try again."}
          </p>
        )}
        {status === "success" && (
          <p role="status" className="mt-4 rounded-control bg-success-soft px-3 py-2.5 text-sm font-medium text-success">
            {isEditing ? "Event updated." : "Event created."}
          </p>
        )}
      </div>

      <div className={isEditing ? "sticky bottom-0 flex gap-3 border-t border-line bg-surface p-4" : "action-bar mt-5"}>
        {activeStepIndex > 0 && (
          <button type="button" className="btn btn-secondary" onClick={() => goTo(steps[activeStepIndex - 1].id)}>
            <ArrowLeft aria-hidden /> Back
          </button>
        )}
        <button type="submit" disabled={status === "sending"} className="btn btn-primary max-lg:flex-1">
          {activeStep !== "review" ? (
            <>Next <ArrowRight aria-hidden /></>
          ) : status === "sending" ? (
            "Saving..."
          ) : isEditing ? (
            "Save changes"
          ) : (
            "Create event"
          )}
        </button>
      </div>
    </form>
  );
}

function readable(value) {
  const text = String(value || "").replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}
