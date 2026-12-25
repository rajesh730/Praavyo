"use client";

import { readJson } from "@/lib/client/readJson";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CircleAlert as FiAlertCircle, CircleCheck as FiCheckCircle, RotateCcw as FiRotateCcw, Save as FiSave } from "lucide-react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Spinner from "@/components/ui/Spinner";
import SettingsTabs from "@/components/navigation/SettingsTabs";
import PermissionsSection from "@/components/notifications/PermissionsSection";
import AdminAccounts from "@/components/settings/AdminAccounts";
import { askConfirm } from "@pravyo/ui/dialogs";

// `form`: part of the platform settings, stored with the Save button.
const SETTINGS_TABS = [
  { id: "general", label: "General", form: true },
  { id: "approvals", label: "Approvals", form: true },
  { id: "access", label: "Access & Visibility", form: true },
  { id: "admins", label: "Admin Accounts" },
  { id: "notifications", label: "Notifications" },
];

const defaultConfig = {
  general: {
    platformName: "Praavyo",
    supportEmail: "",
    supportPhone: "",
    defaultTimezone: "Asia/Kathmandu",
    defaultCountry: "Nepal",
    statusPageUrl: "",
    maintenanceMessage: "",
  },
  governance: {
    schoolOnboardingMode: "APPROVAL_REQUIRED",
    eventPublishingMode: "SUPER_ADMIN_REVIEW",
    defaultPublicResults: true,
    allowSchoolShowcases: true,
    independentStudentSignup: false,
  },
  defaults: {
    pendingSchoolRestrictions: true,
    allowFeedbackForm: true,
  },
};

function getRiskWarnings(nextConfig, currentConfig) {
  const warnings = [];

  if (
    currentConfig.governance.schoolOnboardingMode !== "AUTO_APPROVE" &&
    nextConfig.governance.schoolOnboardingMode === "AUTO_APPROVE"
  ) {
    warnings.push(
      "School onboarding will switch to auto-approve for future school registrations."
    );
  }

  if (
    currentConfig.governance.eventPublishingMode !== "OWNER_DIRECT" &&
    nextConfig.governance.eventPublishingMode === "OWNER_DIRECT"
  ) {
    warnings.push(
      "Platform event publishing will allow direct owner publishing without super admin review."
    );
  }

  if (
    currentConfig.governance.allowSchoolShowcases &&
    !nextConfig.governance.allowSchoolShowcases
  ) {
    warnings.push(
      "Schools will no longer be able to publish showcase pages going forward."
    );
  }

  if (
    currentConfig.governance.defaultPublicResults &&
    !nextConfig.governance.defaultPublicResults
  ) {
    warnings.push(
      "New platform events will no longer default to public results."
    );
  }

  return warnings;
}

function normalizeDefaults(defaults = {}) {
  const nextDefaults = { ...defaultConfig.defaults, ...defaults };
  if (
    typeof nextDefaults.allowFeedbackForm !== "boolean" &&
    typeof defaults.allowSupportTickets === "boolean"
  ) {
    nextDefaults.allowFeedbackForm = defaults.allowSupportTickets;
  }
  delete nextDefaults.allowSupportTickets;
  return nextDefaults;
}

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

function ToggleField({ checked, onChange, label, description }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-card border border-line bg-surface p-4 hover:bg-surface-2">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-4 w-4 rounded-control border-line-strong bg-surface text-brand"
      />
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        <span className="mt-1 block text-sm text-subtle">{description}</span>
      </span>
    </label>
  );
}

export default function SuperAdminSettingsManager() {
  const requestedSection = useSearchParams().get("section");
  const activeTab = SETTINGS_TABS.some((tab) => tab.id === requestedSection) ? requestedSection : "general";
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [config, setConfig] = useState(defaultConfig);
  const [savedConfig, setSavedConfig] = useState(defaultConfig);
  const [isDirty, setIsDirty] = useState(false);
  const [pendingRiskSave, setPendingRiskSave] = useState(null);
  useEffect(() => {
    async function fetchSettings() {
      try {
        setLoading(true);
        const res = await fetch("/api/admin/settings", { cache: "no-store" });
        const data = await readJson(res);
        if (!res.ok) {
          throw new Error(data.message || "Failed to load platform settings");
        }

        const payload = data.data || {};
        const normalizedDefaults = normalizeDefaults(payload.defaults);
        setConfig({
          general: { ...defaultConfig.general, ...(payload.general || {}) },
          governance: {
            ...defaultConfig.governance,
            ...(payload.governance || {}),
          },
          defaults: normalizedDefaults,
        });
        setSavedConfig({
          general: { ...defaultConfig.general, ...(payload.general || {}) },
          governance: {
            ...defaultConfig.governance,
            ...(payload.governance || {}),
          },
          defaults: normalizedDefaults,
        });
        setIsDirty(false);
      } catch (error) {
        console.error("Failed to load platform settings:", error);
        setMessage({ type: "error", text: error.message });
      } finally {
        setLoading(false);
      }
    }

    fetchSettings();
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

  const discardChanges = async () => {
    if (!(await askConfirm({ title: "Discard your unsaved changes?", confirmLabel: "Discard", cancelLabel: "Keep editing", tone: "warning" }))) return;
    try {
      setLoading(true);
      setMessage({ type: "", text: "" });
      const res = await fetch("/api/admin/settings", { cache: "no-store" });
      const data = await readJson(res);
      if (!res.ok) {
        throw new Error(data.message || "Failed to reload platform settings");
      }

      const payload = data.data || {};
      const normalizedDefaults = normalizeDefaults(payload.defaults);
      setConfig({
        general: { ...defaultConfig.general, ...(payload.general || {}) },
        governance: {
          ...defaultConfig.governance,
          ...(payload.governance || {}),
        },
        defaults: normalizedDefaults,
      });
      setSavedConfig({
        general: { ...defaultConfig.general, ...(payload.general || {}) },
        governance: {
          ...defaultConfig.governance,
          ...(payload.governance || {}),
        },
        defaults: normalizedDefaults,
      });
      setIsDirty(false);
    } catch (error) {
      console.error("Failed to discard changes:", error);
      setMessage({ type: "error", text: error.message });
    } finally {
      setLoading(false);
    }
  };

  const updateSection = (section, field, value) => {
    setIsDirty(true);
    setConfig((current) => ({
      ...current,
      [section]: {
        ...current[section],
        [field]: value,
      },
    }));
  };

  const handleSave = async (skipRiskConfirm = false) => {
    try {
      setSaving(true);
      setMessage({ type: "", text: "" });
      const bypassRiskConfirm = skipRiskConfirm === true;

      const platformName = String(config.general.platformName || "").trim();
      const supportEmail = String(config.general.supportEmail || "").trim();
      const statusPageUrl = String(config.general.statusPageUrl || "").trim();
      const supportPhone = String(config.general.supportPhone || "").trim();

      if (!platformName) {
        setMessage({
          type: "error",
          text: "Platform name is required.",
        });
        setSaving(false);
        return;
      }

      if (supportEmail && !isValidEmail(supportEmail)) {
        setMessage({
          type: "error",
          text: "Contact email must be a valid email address.",
        });
        setSaving(false);
        return;
      }

      if (statusPageUrl && !isValidUrl(statusPageUrl)) {
        setMessage({
          type: "error",
          text: "Status page URL must start with http:// or https://",
        });
        setSaving(false);
        return;
      }

      const sanitizedConfig = {
        ...config,
        general: {
          ...config.general,
          platformName,
          supportEmail,
          supportPhone,
          statusPageUrl,
        },
      };

      const riskWarnings = getRiskWarnings(sanitizedConfig, savedConfig);
      if (riskWarnings.length > 0 && !bypassRiskConfirm) {
        setPendingRiskSave({ warnings: riskWarnings });
        setSaving(false);
        return;
      }

      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sanitizedConfig),
      });
      const data = await readJson(res);
      if (!res.ok) {
        throw new Error(data.message || "Failed to save platform settings");
      }

      const changedSections = [];
      if (
        JSON.stringify(savedConfig.general) !==
        JSON.stringify(sanitizedConfig.general)
      ) {
        changedSections.push("General");
      }
      if (
        JSON.stringify(savedConfig.governance) !==
        JSON.stringify(sanitizedConfig.governance)
      ) {
        changedSections.push("Approval & Publishing");
      }
      if (
        JSON.stringify(savedConfig.defaults) !==
        JSON.stringify(sanitizedConfig.defaults)
      ) {
        changedSections.push("Contact");
      }

      setMessage({
        type: "success",
        text:
          changedSections.length > 0
            ? `${changedSections.join(", ")} settings saved successfully.`
            : "Platform settings saved successfully.",
      });
      setConfig(sanitizedConfig);
      setSavedConfig(sanitizedConfig);
      setIsDirty(false);
    } catch (error) {
      console.error("Failed to save platform settings:", error);
      setMessage({ type: "error", text: error.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-card border border-line-strong bg-surface p-4 sm:p-5 text-ink">
        Loading platform settings...
      </div>
    );
  }

  const onFormTab = SETTINGS_TABS.some((tab) => tab.id === activeTab && tab.form);

  return (
    <div className="space-y-4">
      <SettingsTabs tabs={SETTINGS_TABS.map(({ id, label }) => [id, label])} active={activeTab} hrefOf={(id) => `/admin/settings?section=${id}`} />

      {message.text && (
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

      {isDirty && (
        <div className="rounded-card border border-warning-line bg-warning-soft p-4 text-sm text-warning">
          You have unsaved changes.
        </div>
      )}

      {activeTab === "general" && (
        <section>
          <div className="rounded-card border border-line-strong bg-surface p-4 sm:p-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Platform name
                </label>
                <input
                  value={config.general.platformName}
                  onChange={(event) =>
                    updateSection("general", "platformName", event.target.value)
                  }
                  className="input w-full"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Contact email
                </label>
                <input
                  type="email"
                  value={config.general.supportEmail}
                  onChange={(event) =>
                    updateSection("general", "supportEmail", event.target.value)
                  }
                  className="input w-full"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Contact phone
                </label>
                <input
                  value={config.general.supportPhone}
                  onChange={(event) =>
                    updateSection("general", "supportPhone", event.target.value)
                  }
                  className="input w-full"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Default timezone
                </label>
                <input
                  value={config.general.defaultTimezone}
                  onChange={(event) =>
                    updateSection(
                      "general",
                      "defaultTimezone",
                      event.target.value
                    )
                  }
                  className="input w-full"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Default country
                </label>
                <input
                  value={config.general.defaultCountry}
                  onChange={(event) =>
                    updateSection(
                      "general",
                      "defaultCountry",
                      event.target.value
                    )
                  }
                  className="input w-full"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Status page URL
                </label>
                <input
                  value={config.general.statusPageUrl}
                  onChange={(event) =>
                    updateSection("general", "statusPageUrl", event.target.value)
                  }
                  className="input w-full"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-ink">
                  Maintenance notice
                </label>
                <textarea
                  rows={4}
                  value={config.general.maintenanceMessage}
                  onChange={(event) =>
                    updateSection(
                      "general",
                      "maintenanceMessage",
                      event.target.value
                    )
                  }
                  className="input w-full"
                  placeholder="Optional message shown when you need to communicate platform-wide maintenance."
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {activeTab === "approvals" && (
        <section>
          <div className="rounded-card border border-line-strong bg-surface p-4 sm:p-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  School onboarding
                </label>
                <select
                  value={config.governance.schoolOnboardingMode}
                  onChange={(event) =>
                    updateSection(
                      "governance",
                      "schoolOnboardingMode",
                      event.target.value
                    )
                  }
                  className="input w-full"
                >
                  <option value="APPROVAL_REQUIRED">Approval required</option>
                  <option value="AUTO_APPROVE">Auto approve</option>
                </select>
                <p className="mt-2 text-xs text-muted">Applies to new registrations only.</p>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-ink">
                  Platform event publishing
                </label>
                <select
                  value={config.governance.eventPublishingMode}
                  onChange={(event) =>
                    updateSection(
                      "governance",
                      "eventPublishingMode",
                      event.target.value
                    )
                  }
                  className="input w-full"
                >
                  <option value="SUPER_ADMIN_REVIEW">Super admin review</option>
                  <option value="OWNER_DIRECT">Owner can publish directly</option>
                </select>
              </div>
            </div>
            <div className="mt-4">
              <ToggleField
                checked={config.defaults.pendingSchoolRestrictions}
                onChange={(value) =>
                  updateSection("defaults", "pendingSchoolRestrictions", value)
                }
                label="Restrict pending school accounts"
                description="Schools waiting for approval see only their account screen."
              />
            </div>
          </div>
        </section>
      )}

      {activeTab === "access" && (
        <section>
          <div className="rounded-card border border-line-strong bg-surface p-4 sm:p-5">
            <div className="grid gap-4">
              <ToggleField
                checked={config.governance.defaultPublicResults}
                onChange={(value) =>
                  updateSection("governance", "defaultPublicResults", value)
                }
                label="Enable public results by default"
                description="Starting value for new platform events only."
              />
              <ToggleField
                checked={config.governance.allowSchoolShowcases}
                onChange={(value) =>
                  updateSection("governance", "allowSchoolShowcases", value)
                }
                label="Allow school showcase publishing"
                description="Schools can publish a public showcase page."
              />
              <ToggleField
                checked={config.governance.independentStudentSignup}
                onChange={(value) =>
                  updateSection("governance", "independentStudentSignup", value)
                }
                label="Let students join without a school"
                description="Students up to Grade 10 can create their own account."
              />
              <ToggleField
                checked={config.defaults.allowFeedbackForm}
                onChange={(value) =>
                  updateSection("defaults", "allowFeedbackForm", value)
                }
                label="Enable feedback form"
                description="Students and schools can write to Super Admin."
              />
            </div>
          </div>
        </section>
      )}

      {activeTab === "admins" && <AdminAccounts />}

      {activeTab === "notifications" && (
        <section>
          <div className="max-w-3xl rounded-card border border-line-strong bg-surface p-4 sm:p-5">
            <PermissionsSection role="SUPER_ADMIN" />
          </div>
        </section>
      )}

      {(onFormTab || isDirty) && (
      <div className="flex justify-end">
        {isDirty && (
          <button
            type="button"
            onClick={discardChanges}
            className="btn btn-secondary mr-3 inline-flex items-center gap-2 font-semibold transition-colors"
          >
            <FiRotateCcw />
            Discard changes
          </button>
        )}
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          aria-busy={saving}
          className="btn btn-primary inline-flex items-center gap-2 font-semibold transition-colors"
        >
          {saving ? <Spinner /> : <FiSave />}
          {saving ? "Saving..." : "Save settings"}
        </button>
      </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingRiskSave)}
        title="Confirm platform policy changes"
        message={
          pendingRiskSave?.warnings?.length
            ? pendingRiskSave.warnings.join(" ")
            : ""
        }
        confirmLabel="Save changes"
        tone="warning"
        busy={saving}
        onClose={() => setPendingRiskSave(null)}
        onConfirm={() => {
          setPendingRiskSave(null);
          handleSave(true);
        }}
      />
    </div>
  );
}
