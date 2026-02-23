"use client";

import React, { useState } from "react";
import { clientApi } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import { Upload, CheckCircle, Loader2, Send } from "lucide-react";
import { toast } from "react-hot-toast";
import { Badge } from "@wmchpro/ui";

interface ResultRow {
  marksObtained: number;
  grade?: string;
  remarks?: string;
  student: {
    rollNumber: string;
    profile: { fullName: string };
  };
}

interface Exam {
  id: string;
  maxMarks: number;
  isPublished: boolean;
  publishedAt?: string;
  results: ResultRow[];
}

export function ExamDetail({ initialExam }: { initialExam: Exam }) {
  const router = useRouter();
  const [exam, setExam] = useState<Exam>(initialExam);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".csv")) {
      toast.error("Please upload a valid CSV file");
      return;
    }

    setIsUploading(true);
    try {
      const text = await file.text();
      // Basic CSV parsing for demo: rollNumber,marksObtained,grade,remarks
      const lines = text.split("\n").filter((l) => l.trim().length > 0);
      if (lines.length < 2) throw new Error("File is empty or missing headers");
      
      const headers = lines[0].split(",").map(h => h.trim());
      const rollIdx = headers.indexOf("rollNumber");
      const marksIdx = headers.indexOf("marksObtained");
      const gradeIdx = headers.indexOf("grade");
      const remarksIdx = headers.indexOf("remarks");

      if (rollIdx === -1 || marksIdx === -1) {
        throw new Error("CSV must contain 'rollNumber' and 'marksObtained' headers");
      }

      const parsedResults = [];
      for (let i = 1; i < lines.length; i++) {
        const row = lines[i].split(",").map(cell => cell.trim());
        if (row.length < 2) continue; // Skip malformed rows
        
        parsedResults.push({
          rollNumber: row[rollIdx],
          marksObtained: parseFloat(row[marksIdx]),
          grade: gradeIdx !== -1 ? row[gradeIdx] : undefined,
          remarks: remarksIdx !== -1 ? row[remarksIdx] : undefined,
        });
      }

      const res = await clientApi.post(`/admin/exams/${exam.id}/results/csv`, { results: parsedResults });
      if (res.success) {
        toast.success(`Successfully uploaded marks!`);
        router.refresh(); // Refresh page to get latest updated SSR data
      } else {
        toast.error(res.error || "Failed to upload marks");
      }
    } catch (err: any) {
      toast.error(err.message || "Could not parse CSV file");
    } finally {
      setIsUploading(false);
      e.target.value = ""; // reset input
    }
  };

  const publishResults = async () => {
    if (!confirm("Are you sure? This will send emails to all students with results.")) return;
    
    setIsPublishing(true);
    const res = await clientApi.post(`/admin/exams/${exam.id}/publish`, {});
    
    if (res.success) {
      toast.success("Results published and students notified!");
      setExam(prev => ({ ...prev, isPublished: true, publishedAt: new Date().toISOString() }));
      router.refresh();
    } else {
      toast.error(res.error || "Failed to publish");
    }
    setIsPublishing(false);
  };

  return (
    <div className="space-y-6">
      <div className="bg-surface p-6 rounded-xl border border-border shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
           <h3 className="font-semibold text-lg">Manage Exam Results</h3>
           <p className="text-sm text-muted">Upload CSV or individually update marks. Max Marks: {exam.maxMarks}</p>
        </div>
        
        <div className="flex gap-3 w-full sm:w-auto">
          {!exam.isPublished && (
            <div className="relative overflow-hidden w-full sm:w-auto">
              <input 
                type="file" 
                accept=".csv"
                onChange={handleFileUpload}
                disabled={isUploading}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed" 
              />
              <button disabled={isUploading} className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border border-border bg-surface-2 hover:bg-surface-3 transition-colors disabled:opacity-50">
                {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                Upload CSV
              </button>
            </div>
          )}
          
          <button 
            disabled={exam.isPublished || exam.results.length === 0 || isPublishing}
            onClick={publishResults}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isPublishing ? <Loader2 className="w-4 h-4 animate-spin" /> : (exam.isPublished ? <CheckCircle className="w-4 h-4" /> : <Send className="w-4 h-4" />)}
            {exam.isPublished ? "Published" : "Publish Results"}
          </button>
        </div>
      </div>

      <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border bg-surface-2/50 flex justify-between items-center">
            <h4 className="font-medium text-sm">Uploaded Marks ({exam.results.length})</h4>
            {exam.isPublished && <Badge variant="success">Published on {new Date(exam.publishedAt!).toLocaleDateString()}</Badge>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-2/50 border-b border-border">
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider">Roll No.</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider">Student Name</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider">Marks Obtained</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider">Grade</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {exam.results.length === 0 ? (
                 <tr>
                    <td colSpan={5} className="py-12 text-center text-sm text-muted">
                        No results uploaded yet. Use the Upload CSV button to bulk import marks.
                    </td>
                 </tr>
              ) : (
                exam.results.map((res, i) => (
                  <tr key={res.student.rollNumber || i} className="hover:bg-surface-2/50 transition-colors">
                    <td className="px-6 py-4 text-sm font-medium">{res.student.rollNumber}</td>
                    <td className="px-6 py-4 text-sm">{res.student.profile.fullName}</td>
                    <td className="px-6 py-4 text-sm font-medium text-foreground">{res.marksObtained} / {exam.maxMarks}</td>
                    <td className="px-6 py-4 text-sm">{res.grade || '-'}</td>
                    <td className="px-6 py-4 text-sm text-muted">{res.remarks || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
