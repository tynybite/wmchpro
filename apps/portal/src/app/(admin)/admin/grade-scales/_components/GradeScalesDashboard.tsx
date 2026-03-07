"use client";

import React, { useState } from "react";
import { clientApi } from "@/lib/api-client";
import {
  Plus, Loader2, X, CheckCircle, Star, Trash2,
  Scale, Edit3, Save
} from "lucide-react";
import { Badge } from "@wmchpro/ui";
import { toast } from "react-hot-toast";

interface GradeEntry {
  id: string;
  grade: string;
  gradePoint: number;
  minPercentage: number;
  maxPercentage: number;
  description?: string;
}

interface GradeScale {
  id: string;
  name: string;
  isDefault: boolean;
  createdAt: string;
  entries: GradeEntry[];
}

const GRADE_COLORS: Record<string, string> = {
  O: "bg-emerald-500",
  "A+": "bg-teal-500",
  A: "bg-sky-500",
  "B+": "bg-blue-500",
  B: "bg-indigo-500",
  C: "bg-amber-500",
  D: "bg-orange-500",
  F: "bg-red-500",
};

interface Props {
  initialScales: GradeScale[];
}

export function GradeScalesDashboard({ initialScales }: Props) {
  const [scales, setScales] = useState<GradeScale[]>(initialScales);
  const [showCreate, setShowCreate] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(initialScales.length > 0 ? initialScales[0].id : null);

  const [newName, setNewName] = useState("");
  const [newEntries, setNewEntries] = useState<Omit<GradeEntry, "id">[]>([
    { grade: "O", gradePoint: 10, minPercentage: 90, maxPercentage: 100, description: "Outstanding" },
    { grade: "A+", gradePoint: 9, minPercentage: 80, maxPercentage: 89.99, description: "Excellent" },
    { grade: "A", gradePoint: 8, minPercentage: 70, maxPercentage: 79.99, description: "Very Good" },
    { grade: "B+", gradePoint: 7, minPercentage: 60, maxPercentage: 69.99, description: "Good" },
    { grade: "B", gradePoint: 6, minPercentage: 50, maxPercentage: 59.99, description: "Above Average" },
    { grade: "C", gradePoint: 5, minPercentage: 40, maxPercentage: 49.99, description: "Average" },
    { grade: "D", gradePoint: 4, minPercentage: 33, maxPercentage: 39.99, description: "Below Average" },
    { grade: "F", gradePoint: 0, minPercentage: 0, maxPercentage: 32.99, description: "Fail" },
  ]);

  const fetchScales = async () => {
    const res = await clientApi.get<GradeScale[]>("/admin/grade-scales");
    if (res.success && res.data) setScales(res.data as GradeScale[]);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error("Name is required");
      return;
    }
    setIsSubmitting(true);
    const res = await clientApi.post("/admin/grade-scales", {
      name: newName,
      entries: newEntries,
    });
    if (res.success) {
      toast.success("Grade scale created");
      setShowCreate(false);
      setNewName("");
      fetchScales();
    } else {
      toast.error(res.error || "Failed to create scale");
    }
    setIsSubmitting(false);
  };

  const setDefault = async (id: string) => {
    const res = await clientApi.put(`/admin/grade-scales/${id}/set-default`, {});
    if (res.success) {
      toast.success("Default scale updated");
      fetchScales();
    } else {
      toast.error(res.error || "Failed to set default");
    }
  };

  const deleteScale = async (id: string) => {
    if (!confirm("Delete this grade scale? This cannot be undone.")) return;
    const res = await clientApi.delete(`/admin/grade-scales/${id}`);
    if (res.success) {
      toast.success("Scale deleted");
      fetchScales();
    } else {
      toast.error(res.error || "Cannot delete the default scale");
    }
  };

  const updateEntry = (index: number, key: string, value: any) => {
    setNewEntries((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [key]: value };
      return copy;
    });
  };

  const addEntry = () => {
    setNewEntries((prev) => [
      ...prev,
      { grade: "", gradePoint: 0, minPercentage: 0, maxPercentage: 0, description: "" },
    ]);
  };

  const removeEntry = (index: number) => {
    setNewEntries((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-6">
      {/* Action Bar */}
      <div className="flex justify-between items-center bg-surface p-4 rounded-xl border border-border shadow-sm">
        <p className="text-sm text-muted font-medium">{scales.length} grade scale{scales.length !== 1 ? "s" : ""}</p>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 transition-colors"
        >
          <Plus className="w-4 h-4" /> New Grade Scale
        </button>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowCreate(false)} />
          <div className="relative bg-surface rounded-2xl border border-border shadow-2xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-border sticky top-0 bg-surface rounded-t-2xl z-10">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Create Grade Scale</h2>
                <p className="text-sm text-muted mt-0.5">Define grade-to-percentage mappings for GPA calculation.</p>
              </div>
              <button onClick={() => setShowCreate(false)} className="p-1.5 rounded-lg hover:bg-surface-2 transition-colors">
                <X className="w-5 h-5 text-muted" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-medium text-muted mb-1.5">Scale Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Standard 10-Point Scale"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="text-xs font-medium text-muted">Grade Entries</label>
                  <button type="button" onClick={addEntry} className="flex items-center gap-1 text-xs font-medium text-primary-600 hover:text-primary-700">
                    <Plus className="w-3 h-3" /> Add Entry
                  </button>
                </div>
                <div className="space-y-2">
                  <div className="grid grid-cols-[60px_80px_80px_80px_1fr_32px] gap-2 text-xs font-medium text-muted uppercase tracking-wider px-1">
                    <span>Grade</span>
                    <span>GP</span>
                    <span>Min %</span>
                    <span>Max %</span>
                    <span>Description</span>
                    <span></span>
                  </div>
                  {newEntries.map((entry, i) => (
                    <div key={i} className="grid grid-cols-[60px_80px_80px_80px_1fr_32px] gap-2 items-center">
                      <input
                        type="text"
                        value={entry.grade}
                        onChange={(e) => updateEntry(i, "grade", e.target.value)}
                        className="h-8 px-2 border border-border rounded-md text-sm bg-surface focus:outline-none focus:ring-1 focus:ring-primary-300 font-semibold text-center"
                        placeholder="A+"
                      />
                      <input
                        type="number"
                        step="0.1"
                        value={entry.gradePoint}
                        onChange={(e) => updateEntry(i, "gradePoint", parseFloat(e.target.value))}
                        className="h-8 px-2 border border-border rounded-md text-sm bg-surface focus:outline-none focus:ring-1 focus:ring-primary-300 text-center"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={entry.minPercentage}
                        onChange={(e) => updateEntry(i, "minPercentage", parseFloat(e.target.value))}
                        className="h-8 px-2 border border-border rounded-md text-sm bg-surface focus:outline-none focus:ring-1 focus:ring-primary-300 text-center"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={entry.maxPercentage}
                        onChange={(e) => updateEntry(i, "maxPercentage", parseFloat(e.target.value))}
                        className="h-8 px-2 border border-border rounded-md text-sm bg-surface focus:outline-none focus:ring-1 focus:ring-primary-300 text-center"
                      />
                      <input
                        type="text"
                        value={entry.description || ""}
                        onChange={(e) => updateEntry(i, "description", e.target.value)}
                        className="h-8 px-2 border border-border rounded-md text-sm bg-surface focus:outline-none focus:ring-1 focus:ring-primary-300"
                        placeholder="Description"
                      />
                      <button type="button" onClick={() => removeEntry(i)} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-error/5 text-muted hover:text-error transition-colors">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm font-medium text-muted hover:text-foreground transition-colors">Cancel</button>
                <button type="submit" disabled={isSubmitting} className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 transition-colors disabled:opacity-50">
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Create Scale
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Scales List */}
      {scales.length === 0 ? (
        <div className="bg-surface rounded-xl border border-border p-12 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 bg-surface-2 rounded-full flex items-center justify-center mb-4">
            <Scale className="w-8 h-8 text-muted" />
          </div>
          <h2 className="text-xl font-semibold mb-2">No Grade Scales</h2>
          <p className="text-muted text-sm max-w-sm mb-4">Grade scales define how marks are converted to grades and grade points. The default 10-point scale will be seeded when you first publish results.</p>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 transition-colors"
          >
            <Plus className="w-4 h-4" /> Create Your First Scale
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {scales.map((scale) => (
            <div key={scale.id} className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
              {/* Scale Header */}
              <div
                className="p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 cursor-pointer hover:bg-surface-2/30 transition-colors"
                onClick={() => setExpandedId(expandedId === scale.id ? null : scale.id)}
              >
                <div className="flex items-center gap-3">
                  <Scale className="w-5 h-5 text-muted shrink-0" />
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-foreground">{scale.name}</h3>
                      {scale.isDefault && (
                        <Badge variant="success">
                          <Star className="w-3 h-3 mr-1" /> Default
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted mt-0.5">{scale.entries.length} grades • Created {new Date(scale.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {!scale.isDefault && (
                    <>
                      <button
                        onClick={(e) => { e.stopPropagation(); setDefault(scale.id); }}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-border bg-surface-2 text-muted hover:text-primary-600 hover:border-primary-300 transition-colors"
                      >
                        Set Default
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteScale(scale.id); }}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-muted hover:text-error hover:bg-error/5 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Expanded Entries */}
              {expandedId === scale.id && (
                <div className="border-t border-border">
                  {/* Grade Bar Visualization */}
                  <div className="px-5 pt-4 pb-2">
                    <div className="flex rounded-lg overflow-hidden h-8">
                      {scale.entries
                        .sort((a, b) => b.minPercentage - a.minPercentage)
                        .map((entry) => {
                          const width = entry.maxPercentage - entry.minPercentage;
                          return (
                            <div
                              key={entry.id}
                              className={`flex items-center justify-center text-white text-xs font-bold ${GRADE_COLORS[entry.grade] || "bg-gray-500"}`}
                              style={{ width: `${Math.max(width, 5)}%` }}
                              title={`${entry.grade}: ${entry.minPercentage}% - ${entry.maxPercentage}%`}
                            >
                              {width > 8 ? entry.grade : ""}
                            </div>
                          );
                        })}
                    </div>
                  </div>

                  {/* Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-surface-2/50 border-y border-border">
                          <th className="px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider text-center w-20">Grade</th>
                          <th className="px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider text-center w-24">Grade Point</th>
                          <th className="px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider text-center">Range (%)</th>
                          <th className="px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Description</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {scale.entries
                          .sort((a, b) => b.gradePoint - a.gradePoint)
                          .map((entry) => (
                          <tr key={entry.id} className="hover:bg-surface-2/50 transition-colors">
                            <td className="px-5 py-3 text-center">
                              <span className={`inline-flex items-center justify-center w-10 h-7 rounded-md text-xs font-bold text-white ${GRADE_COLORS[entry.grade] || "bg-gray-500"}`}>
                                {entry.grade}
                              </span>
                            </td>
                            <td className="px-5 py-3 text-center">
                              <span className="text-sm font-semibold text-foreground">{entry.gradePoint.toFixed(1)}</span>
                            </td>
                            <td className="px-5 py-3 text-center">
                              <span className="text-sm text-foreground">{entry.minPercentage}% — {entry.maxPercentage}%</span>
                            </td>
                            <td className="px-5 py-3">
                              <span className="text-sm text-muted">{entry.description || "—"}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
