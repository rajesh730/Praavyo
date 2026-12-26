"use client";
/* eslint-disable react-hooks/immutability -- the initial loader is declared below the effects to keep the settings sections together. */

import { readJson } from "@/lib/client/readJson";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { signOutAndForgetDevice } from "@pravyo/ui/signOutDevice";
import { CircleAlert as FiAlertCircle, BookOpen as FiBookOpen, CircleCheck as FiCheckCircle, Lock as FiLock, Mail as FiMail } from "lucide-react";
import AcademicYearManager from "@/components/school/AcademicYearManager";
import CalendarToggle from "@/components/common/CalendarToggle";
import WebsiteApiKeysPanel from "@/components/settings/WebsiteApiKeysPanel";
import AdmissionSettingsPanel from "@/components/settings/AdmissionSettingsPanel";
import GradeManagementPanel from "@/components/settings/GradeManagementPanel";
import ReportCardImagesPanel from "@/components/settings/ReportCardImagesPanel";
import IemisSettingsPanel from "@/components/settings/IemisSettingsPanel";
import SchoolMapField from "@/components/settings/SchoolMapField";
import PermissionsSection from "@/components/notifications/PermissionsSection";
import { askConfirm } from "@pravyo/ui/dialogs";
import { EMAIL_LANGUAGES, emailLanguageOf } from "@/lib/schools/emailLanguage";
import { parseGoogleMapEmbed } from "@/lib/location/googleMapEmbed";

const defaultConfig = {
  schoolName: "",
  schoolCode: "",
  iemisNumber: "",
  email: "",
  phone: "",
  principalPhone: "",
  address: "",
  mapEmbedUrl: "",
  city: "",
  state: "",
  pincode: "",
  principalName: "",
  website: "",
  establishedYear: "",
  emailLanguage: "ne",
  grades: [],
};

// The parts drawn here; Sections, Subjects and History are screens of their own.
// The row of tabs above (ScreenTabs) opens each one with `&section=`.
const PARTS = ["profile", "academic", "admission", "website", "security", "permissions"];

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

function isValidUrl(value) {
  try {
    const url = new URL(String(value || "").trim());
    return ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
}

function getSanitizedConfig(config) {
  return {
    ...config,
    schoolName: String(config.schoolName || "").trim(),
    schoolCode: String(config.schoolCode || "").trim(),
    iemisNumber: String(config.iemisNumber || "").trim().toUpperCase(),
    email: String(config.email || "").trim().toLowerCase(),
    phone: String(config.phone || "").trim(),
    principalPhone: String(config.principalPhone || "").trim(),
    address: String(config.address || "").trim(),
    mapEmbedUrl: String(config.mapEmbedUrl || "").trim(),
    city: String(config.city || "").trim(),
    state: String(config.state || "").trim(),
    pincode: String(config.pincode || "").trim(),
    principalName: String(config.principalName || "").trim(),
    website: String(config.website || "").trim(),
    establishedYear: String(config.establishedYear || "").trim(),
  };
}

function hasChanged(current, saved, field) {
  return JSON.stringify(current[field]) !== JSON.stringify(saved[field]);
}

function buildSettingsPatch(current, saved) {
  const identity = {};
  const config = {};
  const identityFields = [
    "schoolName",
    "principalName",
    "principalPhone",
    "email",
    "phone",
    "address",
    "mapEmbedUrl",
    "website",
    "establishedYear",
    "emailLanguage",
  ];
  // The IEMIS number is edited and saved in its own section
  // (IemisSettingsPanel), never through this form.
  const configFields = [
    "schoolCode",
    "city",
    "state",
    "pincode",
  ];

  identityFields.forEach((field) => {
    if (hasChanged(current, saved, field)) identity[field] = current[field];
  });
  configFields.forEach((field) => {
    if (hasChanged(current, saved, field)) config[field] = current[field];
  });

  return { identity, config };
}

export default function SchoolSettingsManager() {
  const { update: updateSession } = useSession();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [passwordMessage, setPasswordMessage] = useState({ type: "", text: "" });
  const [config, setConfig] = useState(defaultConfig);
  const [savedConfig, setSavedConfig] = useState(defaultConfig);
  const asked = useSearchParams()?.get("section");
  const part = PARTS.includes(asked) ? asked : "profile";
  const [reportCard, setReportCard] = useState({ logoUrl: "", imageUrl: "" });
  const [isDirty, setIsDirty] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    fetchSchoolConfig();
  }, []);

  useEffect(() => {
    const handleBeforeUnload = (event) => {
      if (!isDirty) return;
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const fetchSchoolConfig = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/school/settings", { cache: "no-store" });
      const data = await readJson(res);

      if (!res.ok) {
        throw new Error(data.message || "Failed to load settings");
      }

      const payload = data.data || {};
      const identity = payload.identity || {};
      const settingsConfig = payload.config || {};
      setReportCard({
        logoUrl: payload.reportCard?.logoUrl || "",
        imageUrl: payload.reportCard?.imageUrl || "",
      });
      setConfig({
        schoolName: identity.schoolName || "",
        schoolCode: settingsConfig.schoolCode || "",
        iemisNumber: settingsConfig.iemisNumber || "",
        email: identity.email || "",
        phone: identity.phone || "",
        principalPhone: identity.principalPhone || "",
        address: identity.address || "",
        mapEmbedUrl: identity.mapEmbedUrl || "",
        city: settingsConfig.city || "",
        state: settingsConfig.state || "",
        pincode: settingsConfig.pincode || "",
        principalName: identity.principalName || "",
        website: identity.website || "",
        establishedYear: identity.establishedYear || "",
        emailLanguage: emailLanguageOf(identity.emailLanguage),
        grades: settingsConfig.grades || [],
      });
      setSavedConfig({
        schoolName: identity.schoolName || "",
        schoolCode: settingsConfig.schoolCode || "",
        iemisNumber: settingsConfig.iemisNumber || "",
        email: identity.email || "",
        phone: identity.phone || "",
        principalPhone: identity.principalPhone || "",
        address: identity.address || "",
        mapEmbedUrl: identity.mapEmbedUrl || "",
        city: settingsConfig.city || "",
        state: settingsConfig.state || "",
        pincode: settingsConfig.pincode || "",
        principalName: identity.principalName || "",
        website: identity.website || "",
        establishedYear: identity.establishedYear || "",
        emailLanguage: emailLanguageOf(identity.emailLanguage),
        grades: settingsConfig.grades || [],
      });
      setIsDirty(false);
    } catch (error) {
      console.error("Failed to fetch school config:", error);
      setMessage({ type: "error", text: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, type, checked, value } = e.target;
    setIsDirty(true);
    setConfig((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const updatePasswordForm = (name, value) => {
    setPasswordMessage({ type: "", text: "" });
    setPasswordForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const discardChanges = async () => {
    if (!(await askConfirm({ title: "Discard your unsaved changes?", confirmLabel: "Discard", cancelLabel: "Keep editing", tone: "warning" }))) return;
    try {
      setLoading(true);
      setMessage({ type: "", text: "" });
      await fetchSchoolConfig();
    } catch (error) {
      console.error("Failed to discard school settings changes:", error);
      setMessage({ type: "error", text: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setMessage({ type: "", text: "" });

      const sanitizedConfig = getSanitizedConfig(config);

      const sanitizedSavedConfig = getSanitizedConfig(savedConfig);
      const payload = buildSettingsPatch(
        sanitizedConfig,
        sanitizedSavedConfig
      );

      if (
        payload.identity.schoolName !== undefined &&
        !payload.identity.schoolName
      ) {
        setMessage({ type: "error", text: "School name is required." });
        setSaving(false);
        return;
      }

      if (
        payload.identity.email !== undefined &&
        !isValidEmail(payload.identity.email)
      ) {
        setMessage({
          type: "error",
          text: "Official email must be a valid email address.",
        });
        setSaving(false);
        return;
      }

      if (
        payload.identity.website &&
        !isValidUrl(payload.identity.website)
      ) {
        setMessage({
          type: "error",
          text: "Website must start with http:// or https://",
        });
        setSaving(false);
        return;
      }

      if (payload.identity.mapEmbedUrl !== undefined) {
        const { url, error: mapError } = parseGoogleMapEmbed(
          payload.identity.mapEmbedUrl
        );
        if (mapError) {
          setMessage({ type: "error", text: mapError });
          setSaving(false);
          return;
        }
        payload.identity.mapEmbedUrl = url;
      }

      if (payload.identity.establishedYear) {
        const year = Number(payload.identity.establishedYear);
        const currentYear = new Date().getFullYear();
        if (!Number.isInteger(year) || year < 1800 || year > currentYear) {
          setMessage({
            type: "error",
            text: "Established year must be a valid year.",
          });
          setSaving(false);
          return;
        }
      }

      const res = await fetch("/api/school/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await readJson(res);

      if (!res.ok) {
        throw new Error(data.message || "Failed to save settings");
      }

      const savedIdentity = data.data?.identity || {};
      const savedSettings = data.data?.config || {};
      const persistedConfig = {
        ...sanitizedConfig,
        email: savedIdentity.email ?? sanitizedConfig.email,
        mapEmbedUrl: savedIdentity.mapEmbedUrl ?? sanitizedConfig.mapEmbedUrl,
        establishedYear:
          savedIdentity.establishedYear ?? sanitizedConfig.establishedYear,
        schoolCode: savedSettings.schoolCode ?? sanitizedConfig.schoolCode,
        iemisNumber: savedSettings.iemisNumber ?? sanitizedConfig.iemisNumber,
        city: savedSettings.city ?? sanitizedConfig.city,
        state: savedSettings.state ?? sanitizedConfig.state,
        pincode: savedSettings.pincode ?? sanitizedConfig.pincode,
      };

      const changedSections = [];
      if (
        JSON.stringify({
          schoolName: savedConfig.schoolName,
          principalName: savedConfig.principalName,
          principalPhone: savedConfig.principalPhone,
          email: savedConfig.email,
          website: savedConfig.website,
          establishedYear: savedConfig.establishedYear,
          schoolCode: savedConfig.schoolCode,
          iemisNumber: savedConfig.iemisNumber,
        }) !==
        JSON.stringify({
          schoolName: sanitizedConfig.schoolName,
          principalName: sanitizedConfig.principalName,
          principalPhone: sanitizedConfig.principalPhone,
          email: sanitizedConfig.email,
          website: sanitizedConfig.website,
          establishedYear: sanitizedConfig.establishedYear,
          schoolCode: sanitizedConfig.schoolCode,
          iemisNumber: sanitizedConfig.iemisNumber,
        })
      ) {
        changedSections.push("School details");
      }
      if (
        JSON.stringify({
          phone: savedConfig.phone,
          address: savedConfig.address,
          mapEmbedUrl: savedConfig.mapEmbedUrl,
          city: savedConfig.city,
          state: savedConfig.state,
          pincode: savedConfig.pincode,
        }) !==
        JSON.stringify({
          phone: sanitizedConfig.phone,
          address: sanitizedConfig.address,
          mapEmbedUrl: sanitizedConfig.mapEmbedUrl,
          city: sanitizedConfig.city,
          state: sanitizedConfig.state,
          pincode: sanitizedConfig.pincode,
        })
      ) {
        changedSections.push("Contact & Location");
      }

      setConfig(persistedConfig);
      setSavedConfig({
        ...savedConfig,
        ...persistedConfig,
      });
      setIsDirty(false);
      setMessage({
        type: "success",
        text:
          changedSections.length > 0
            ? `${changedSections.join(", ")} saved successfully.`
            : "School settings saved successfully.",
      });
      if (
        payload.identity.schoolName !== undefined ||
        payload.identity.email !== undefined
      ) {
        await updateSession();
      }
    } catch (error) {
      console.error("Error saving school config:", error);
      setMessage({ type: "error", text: error.message });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    try {
      const currentPassword = String(passwordForm.currentPassword || "");
      const newPassword = String(passwordForm.newPassword || "");
      const confirmPassword = String(passwordForm.confirmPassword || "");

      if (!currentPassword || !newPassword || !confirmPassword) {
        setPasswordMessage({
          type: "error",
          text: "Current password, new password, and confirmation are required.",
        });
        return;
      }

      if (newPassword !== confirmPassword) {
        setPasswordMessage({
          type: "error",
          text: "New password and confirmation do not match.",
        });
        return;
      }

      if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(newPassword)) {
        setPasswordMessage({
          type: "error",
          text: "New password must be at least 8 characters and include a letter and a number.",
        });
        return;
      }

      setPasswordSaving(true);
      setPasswordMessage({ type: "", text: "" });

      const res = await fetch("/api/school/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });

      const data = await readJson(res);
      if (!res.ok) {
        throw new Error(data.message || "Failed to change password");
      }

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setPasswordMessage({
        type: "success",
        text: "Password updated. Signing you out to protect the account.",
      });

      setTimeout(() => {
        signOutAndForgetDevice({ callbackUrl: "/login" });
      }, 900);
    } catch (error) {
      console.error("Failed to change school password:", error);
      setPasswordMessage({ type: "error", text: error.message });
    } finally {
      setPasswordSaving(false);
    }
  };

  if (loading && part === "profile") {
    return (
      <div className="flex h-96 items-center justify-center">
        <p className="text-subtle">Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Settings</h1>

      {part === "permissions" && (
        <div className="max-w-3xl rounded-card border border-line-strong bg-surface p-4 sm:p-5">
          {/* Turn on, check, or test phone/laptop notifications. */}
          <PermissionsSection role="SCHOOL_ADMIN" />
        </div>
      )}

      {part === "admission" && <AdmissionSettingsPanel />}
      {part === "website" && <WebsiteApiKeysPanel />}

      {part === "profile" && message.text && (
        <div
          className={`flex items-center gap-3 rounded-card border p-4 text-sm ${
            message.type === "success"
              ? "border-success-line bg-success-soft text-success"
              : "border-danger-line bg-danger-soft text-danger"
          }`}
        >
          {message.type === "success" ? <FiCheckCircle /> : <FiAlertCircle />}
          <span>{message.text}</span>
        </div>
      )}

      {part === "profile" && (
        <IemisSettingsPanel
          value={savedConfig.iemisNumber}
          onSaved={(iemisNumber) => {
            setConfig((current) => ({ ...current, iemisNumber }));
            setSavedConfig((current) => ({ ...current, iemisNumber }));
          }}
        />
      )}

      {part === "academic" && <AcademicYearManager />}

      <div className="space-y-4">
        {part === "profile" && (
        <section className="space-y-4">
          <div className="rounded-card border border-line-strong bg-surface p-4 sm:p-5">
            <h2 className="mb-5 flex items-center gap-2 font-semibold text-ink">
              <FiBookOpen className="text-brand" />
              School details
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  School name
                </label>
                <input
                  type="text"
                  name="schoolName"
                  value={config.schoolName}
                  onChange={handleChange}
                  className="input w-full"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  School code
                </label>
                <input
                  type="text"
                  name="schoolCode"
                  value={config.schoolCode}
                  onChange={handleChange}
                  className="input w-full"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Principal name
                </label>
                <input
                  type="text"
                  name="principalName"
                  value={config.principalName}
                  onChange={handleChange}
                  className="input w-full"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Principal phone
                </label>
                <input
                  type="tel"
                  name="principalPhone"
                  value={config.principalPhone}
                  onChange={handleChange}
                  className="input w-full"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Official email
                </label>
                <input
                  type="email"
                  name="email"
                  value={config.email}
                  onChange={handleChange}
                  className="input w-full"
                />
              </div>
              <div>
                <label htmlFor="emailLanguage" className="mb-2 block text-sm font-medium text-ink">
                  Language of our emails
                </label>
                <select
                  id="emailLanguage"
                  name="emailLanguage"
                  value={config.emailLanguage}
                  onChange={handleChange}
                  className="input w-full"
                >
                  {EMAIL_LANGUAGES.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Website
                </label>
                <input
                  type="text"
                  name="website"
                  value={config.website}
                  onChange={handleChange}
                  className="input w-full"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Established year
                </label>
                <input
                  type="number"
                  name="establishedYear"
                  value={config.establishedYear}
                  onChange={handleChange}
                  className="input w-full"
                />
              </div>
            </div>
          </div>

          <ReportCardImagesPanel logoUrl={reportCard.logoUrl} imageUrl={reportCard.imageUrl} />

          <div className="rounded-card border border-line-strong bg-surface p-4 sm:p-5">
            <h2 className="mb-5 flex items-center gap-2 font-semibold text-ink">
              <FiMail className="text-warning" />
              Contact & Location
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Phone
                </label>
                <input
                  type="tel"
                  name="phone"
                  value={config.phone}
                  onChange={handleChange}
                  className="input w-full"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Pin code
                </label>
                <input
                  type="text"
                  name="pincode"
                  value={config.pincode}
                  onChange={handleChange}
                  className="input w-full"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-ink">
                  Address
                </label>
                <input
                  type="text"
                  name="address"
                  value={config.address}
                  onChange={handleChange}
                  className="input w-full"
                />
              </div>
              <div className="md:col-span-2">
                <SchoolMapField
                  value={config.mapEmbedUrl}
                  onChange={(value) => {
                    setIsDirty(true);
                    setConfig((prev) => ({ ...prev, mapEmbedUrl: value }));
                  }}
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  City
                </label>
                <input
                  type="text"
                  name="city"
                  value={config.city}
                  onChange={handleChange}
                  className="input w-full"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  State
                </label>
                <input
                  type="text"
                  name="state"
                  value={config.state}
                  onChange={handleChange}
                  className="input w-full"
                />
              </div>
            </div>
          </div>
        </section>
        )}

        <section className="space-y-4">
          {part === "academic" && (
            // Add or remove the school's grades (Nursery–Grade 12); every
            // grade list in Praavyo follows.
            <GradeManagementPanel
              onSaved={(grades) => {
                setConfig((current) => ({ ...current, grades }));
                setSavedConfig((current) => ({ ...current, grades }));
              }}
            />
          )}

          {part === "academic" && (
            <div className="rounded-card border border-line-strong bg-surface p-4 sm:p-5">
              <h2 className="font-semibold text-ink">Date display</h2>
              <p className="mt-1 max-w-3xl text-sm text-subtle">Changes only what you see. Report cards keep their printed format.</p>
              <CalendarToggle variant="cards" className="mt-4 max-w-2xl" />
            </div>
          )}

          {part === "security" && (
          <>
            <div className="rounded-card border border-line-strong bg-surface p-4 sm:p-5">
            <h2 className="mb-5 flex items-center gap-2 font-semibold text-ink">
              <FiLock className="text-brand" />
              Change Password
            </h2>
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-2 block text-sm font-medium text-ink">
                    Current password
                  </label>
                  <input
                    type="password"
                    value={passwordForm.currentPassword}
                    onChange={(event) =>
                      updatePasswordForm("currentPassword", event.target.value)
                    }
                    className="input w-full"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-ink">
                    New password
                  </label>
                  <input
                    type="password"
                    value={passwordForm.newPassword}
                    onChange={(event) =>
                      updatePasswordForm("newPassword", event.target.value)
                    }
                    className="input w-full"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-ink">
                    Confirm new password
                  </label>
                  <input
                    type="password"
                    value={passwordForm.confirmPassword}
                    onChange={(event) =>
                      updatePasswordForm("confirmPassword", event.target.value)
                    }
                    className="input w-full"
                  />
                </div>
              </div>

              <p className="text-xs text-muted">At least 8 characters, with a letter and a number. You will sign in again after changing it.</p>

              {passwordMessage.text ? (
                <div
                  className={`rounded-card border px-4 py-3 text-sm ${
                    passwordMessage.type === "success"
                      ? "border-success-line bg-success-soft text-success"
                      : "border-danger-line bg-danger-soft text-danger"
                  }`}
                >
                  {passwordMessage.text}
                </div>
              ) : null}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleChangePassword}
                  disabled={passwordSaving}
                  className="btn btn-primary inline-flex items-center gap-2 font-semibold transition-colors"
                >
                  <FiLock className="h-5 w-5" />
                  {passwordSaving ? "Updating..." : "Update password"}
                </button>
              </div>
            </div>
            </div>
          </>
          )}
        </section>
      </div>

      {/* Only School details uses this button: every other part saves itself. */}
      {part === "profile" && (
        <div className={isDirty ? "action-bar" : "flex justify-end"}>
          {isDirty && (
            <button type="button" onClick={discardChanges} disabled={saving} className="btn btn-secondary flex-1 lg:flex-none">
              Discard
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !isDirty}
            className={`btn btn-primary ${isDirty ? "flex-[2] lg:flex-none" : ""}`}
          >
            {saving ? "Saving..." : isDirty ? "Save changes" : "No changes to save"}
          </button>
        </div>
      )}
    </div>
  );
}
