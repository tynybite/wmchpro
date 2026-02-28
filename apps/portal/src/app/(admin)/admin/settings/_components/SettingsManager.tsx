"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Save,
  Loader2,
  Building2,
  GraduationCap,
  IndianRupee,
  Phone,
  Globe,
  Check,
  AlertCircle,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { clientApi } from "@/lib/api-client";

// ── Types ────────────────────────────────────────────────────────────

type SettingsMap = Record<string, any>;

interface FieldDef {
  key: string;
  label: string;
  type: "text" | "number" | "boolean" | "textarea" | "date";
  description?: string;
  placeholder?: string;
}

interface SectionDef {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  iconColor: string;
  fields: FieldDef[];
}

// ── Section Definitions ──────────────────────────────────────────────

const SECTIONS: SectionDef[] = [
  {
    id: "institution",
    title: "Institution",
    description: "College name, abbreviation, and tagline",
    icon: Building2,
    iconColor: "text-foreground bg-surface-2",
    fields: [
      { key: "college_name", label: "College Name", type: "text", placeholder: "Wadeh Medical College & Hospital" },
      { key: "college_short_name", label: "Short Name", type: "text", placeholder: "WMCH" },
      { key: "tagline", label: "Tagline", type: "text", placeholder: "Revive, Restore, Renew." },
    ],
  },
  {
    id: "admissions",
    title: "Admissions",
    description: "Admission window, year, and deadline",
    icon: GraduationCap,
    iconColor: "text-emerald-600 bg-emerald-50",
    fields: [
      { key: "admission_open", label: "Admissions Open", type: "boolean", description: "Toggle whether new admissions are currently accepted" },
      { key: "admission_year", label: "Admission Year", type: "number", placeholder: "2026" },
      { key: "admission_deadline", label: "Admission Deadline", type: "date", description: "Last date to submit applications" },
    ],
  },
  {
    id: "fees",
    title: "Application Fee",
    description: "Fee amount charged during application",
    icon: IndianRupee,
    iconColor: "text-amber-600 bg-amber-50",
    fields: [
      { key: "application_fee", label: "Fee Amount (₹)", type: "number", placeholder: "1500", description: "Amount in INR charged for application processing" },
    ],
  },
  {
    id: "contact",
    title: "Contact Information",
    description: "Phone, email, and campus address",
    icon: Phone,
    iconColor: "text-violet-600 bg-violet-50",
    fields: [
      { key: "phone", label: "Phone Number", type: "text", placeholder: "9564400943" },
      { key: "email", label: "Email Address", type: "text", placeholder: "admissions@wadeh.in" },
      { key: "address", label: "Campus Address", type: "textarea", placeholder: "Nalhati, Birbhum, West Bengal 731243" },
    ],
  },
  {
    id: "web",
    title: "Website & Social",
    description: "URLs and social media links",
    icon: Globe,
    iconColor: "text-teal-600 bg-teal-50",
    fields: [
      { key: "college_url", label: "College Website URL", type: "text", placeholder: "https://wadeh.in" },
      { key: "hospital_url", label: "Hospital Website URL", type: "text", placeholder: "https://hospital.wadeh.in" },
      { key: "facebook_url", label: "Facebook", type: "text", placeholder: "https://facebook.com/wadehmedical" },
      { key: "instagram_url", label: "Instagram", type: "text", placeholder: "https://instagram.com/wadehmedical" },
      { key: "youtube_url", label: "YouTube", type: "text", placeholder: "https://youtube.com/@wadehmedical" },
    ],
  },
  {
    id: "features",
    title: "Features",
    description: "Enable or disable platform features",
    icon: Sparkles,
    iconColor: "text-blue-600 bg-blue-50",
    fields: [
      { key: "enable_chatbot", label: "Enable Chatbot", type: "boolean", description: "Toggle the AI chatbot assistant across the platform" },
    ],
  },
];

// ── Toast Component ──────────────────────────────────────────────────

function Toast({ message, type, onClose }: { message: string; type: "success" | "error"; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium animate-in slide-in-from-bottom-4 duration-300 ${
      type === "success" ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-rose-50 text-rose-800 border-rose-200"
    }`}>
      {type === "success" ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
      {message}
    </div>
  );
}

// ── Field Renderer ───────────────────────────────────────────────────

function SettingsField({
  field,
  value,
  onChange,
}: {
  field: FieldDef;
  value: any;
  onChange: (val: any) => void;
}) {
  const baseInput = "w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-foreground/20 focus:border-foreground transition-all";

  if (field.type === "boolean") {
    return (
      <div className="flex items-center justify-between py-1">
        <div>
          <label className="text-sm font-medium text-foreground">{field.label}</label>
          {field.description && <p className="text-xs text-muted mt-0.5">{field.description}</p>}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={!!value}
          onClick={() => onChange(!value)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 cursor-pointer ${
            value ? "bg-emerald-500" : "bg-gray-300"
          }`}
        >
          <span className={`inline-block h-4 w-4 transform rounded-full bg-surface shadow-sm transition-transform duration-200 ${
            value ? "translate-x-6" : "translate-x-1"
          }`} />
        </button>
      </div>
    );
  }

  return (
    <div>
      <label htmlFor={field.key} className="block text-sm font-medium text-foreground mb-1.5">
        {field.label}
      </label>
      {field.type === "textarea" ? (
        <textarea
          id={field.key}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          rows={3}
          className={`${baseInput} resize-none`}
        />
      ) : field.type === "number" ? (
        <input
          id={field.key}
          type="number"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value ? Number(e.target.value) : "")}
          placeholder={field.placeholder}
          className={baseInput}
        />
      ) : field.type === "date" ? (
        <input
          id={field.key}
          type="date"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className={baseInput}
        />
      ) : (
        <input
          id={field.key}
          type="text"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          className={baseInput}
        />
      )}
      {field.description && (
        <p className="text-xs text-muted mt-1">{field.description}</p>
      )}
    </div>
  );
}

// ── Main Component ───────────────────────────────────────────────────

interface Props {
  initialSettings: SettingsMap;
}

export function SettingsManager({ initialSettings }: Props) {
  const [settings, setSettings] = useState<SettingsMap>(initialSettings);
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [activeSection, setActiveSection] = useState(SECTIONS[0].id);

  const updateField = (key: string, value: any) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setDirty((prev) => new Set(prev).add(key));
  };

  const saveSection = async (section: SectionDef) => {
    const changedKeys = section.fields.filter((f) => dirty.has(f.key));
    if (changedKeys.length === 0) return;

    setSaving(section.id);
    try {
      const promises = changedKeys.map((f) =>
        clientApi.put(`/admin/settings/${f.key}`, { value: settings[f.key] })
      );
      const results = await Promise.all(promises);

      const failed = results.filter((r) => !r.success);
      if (failed.length > 0) {
        setToast({ message: `Failed to save ${failed.length} setting(s)`, type: "error" });
      } else {
        setDirty((prev) => {
          const next = new Set(prev);
          changedKeys.forEach((f) => next.delete(f.key));
          return next;
        });
        setToast({ message: `${section.title} saved`, type: "success" });
      }
    } catch {
      setToast({ message: "Network error — please try again", type: "error" });
    }
    setSaving(null);
  };

  const saveAll = async () => {
    setSavingAll(true);
    const allDirtyKeys = Array.from(dirty);
    if (allDirtyKeys.length === 0) {
      setSavingAll(false);
      return;
    }

    try {
      const promises = allDirtyKeys.map((key) =>
        clientApi.put(`/admin/settings/${key}`, { value: settings[key] })
      );
      const results = await Promise.all(promises);
      const failed = results.filter((r) => !r.success);

      if (failed.length > 0) {
        setToast({ message: `${failed.length} setting(s) failed to save`, type: "error" });
      } else {
        setDirty(new Set());
        setToast({ message: `All ${allDirtyKeys.length} settings saved`, type: "success" });
      }
    } catch {
      setToast({ message: "Network error", type: "error" });
    }
    setSavingAll(false);
  };

  const resetSection = (section: SectionDef) => {
    setSettings((prev) => {
      const next = { ...prev };
      section.fields.forEach((f) => {
        next[f.key] = initialSettings[f.key];
      });
      return next;
    });
    setDirty((prev) => {
      const next = new Set(prev);
      section.fields.forEach((f) => next.delete(f.key));
      return next;
    });
  };

  const sectionHasChanges = (section: SectionDef) =>
    section.fields.some((f) => dirty.has(f.key));

  return (
    <div className="flex gap-8 items-start">
      {/* Sidebar Navigation */}
      <nav className="hidden lg:block w-52 shrink-0 sticky top-6">
        <div className="space-y-0.5">
          {SECTIONS.map((section) => {
            const Icon = section.icon;
            const isActive = activeSection === section.id;
            const hasChanges = sectionHasChanges(section);
            return (
              <button
                key={section.id}
                onClick={() => {
                  setActiveSection(section.id);
                  document.getElementById(`section-${section.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                  isActive
                    ? "bg-foreground text-background"
                    : "text-muted hover:text-foreground hover:bg-surface-2"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{section.title}</span>
                {hasChanges && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-surface-20 shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {/* Save All */}
        {dirty.size > 0 && (
          <div className="mt-6 pt-4 border-t border-border">
            <button
              onClick={saveAll}
              disabled={savingAll}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-foreground text-background hover:bg-foreground/80 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {savingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save All ({dirty.size})
            </button>
          </div>
        )}
      </nav>

      {/* Main Content */}
      <div className="flex-1 min-w-0 space-y-6 pb-12">
        {SECTIONS.map((section) => {
          const Icon = section.icon;
          const hasChanges = sectionHasChanges(section);
          const isSaving = saving === section.id;

          return (
            <section
              key={section.id}
              id={`section-${section.id}`}
              className="bg-surface rounded-xl border border-border/80 shadow-sm overflow-hidden"
            >
              {/* Section Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-surface-2/40">
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${section.iconColor}`}>
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{section.title}</h3>
                    <p className="text-xs text-muted">{section.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {hasChanges && (
                    <>
                      <button
                        onClick={() => resetSection(section)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-muted hover:text-foreground hover:bg-surface-2 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                      <button
                        onClick={() => saveSection(section)}
                        disabled={isSaving}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-foreground text-background hover:bg-foreground/80 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {isSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                        Save
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Section Fields */}
              <div className="px-6 py-5 space-y-5">
                {section.fields.map((field) => (
                  <SettingsField
                    key={field.key}
                    field={field}
                    value={settings[field.key]}
                    onChange={(val) => updateField(field.key, val)}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* Mobile Save All FAB */}
      {dirty.size > 0 && (
        <button
          onClick={saveAll}
          disabled={savingAll}
          className="lg:hidden fixed bottom-6 right-6 z-40 flex items-center gap-2 px-5 py-3 rounded-xl shadow-lg bg-foreground text-background text-sm font-semibold hover:bg-foreground/80 disabled:opacity-50 cursor-pointer"
        >
          {savingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save ({dirty.size})
        </button>
      )}

      {/* Toast */}
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
