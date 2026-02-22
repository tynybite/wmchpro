'use client';

import { useEffect, useState } from 'react';
import { Plus, FileText, ChevronRight, Save } from 'lucide-react';

interface Exam {
  id: string;
  examType: string;
  date: string;
  maxMarks: number;
  subject: { name: string; code: string };
  batch: { name: string };
  _count: { results: number };
}

interface ResultStudent {
  studentId: string;
  rollNumber: string | null;
  name: string;
  marksObtained: number | null;
  grade: string | null;
}

interface ExamDetail {
  exam: { id: string; subjectName: string; batchName: string; examType: string; date: string; maxMarks: number };
  students: ResultStudent[];
}

export default function TeacherExamsPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'list' | 'results'>('list');
  const [examDetail, setExamDetail] = useState<ExamDetail | null>(null);
  const [marks, setMarks] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  // Create form state
  const [subjects, setSubjects] = useState<{ id: string; name: string; code: string; batches: { id: string; name: string }[] }[]>([]);
  const [newExam, setNewExam] = useState({ subjectId: '', batchId: '', examType: 'INTERNAL', date: '', maxMarks: 100 });

  useEffect(() => {
    Promise.all([
      fetch('/api/v1/teacher/exams').then((r) => r.json()),
      fetch('/api/v1/teacher/subjects').then((r) => r.json()),
    ]).then(([examsRes, subjectsRes]) => {
      if (examsRes.success) setExams(examsRes.data);
      if (subjectsRes.success) setSubjects(subjectsRes.data);
    }).finally(() => setLoading(false));
  }, []);

  const viewResults = async (examId: string) => {
    const res = await fetch(`/api/v1/teacher/exams/${examId}/results`);
    const data = await res.json();
    if (data.success) {
      setExamDetail(data.data);
      const initialMarks: Record<string, number> = {};
      data.data.students.forEach((s: ResultStudent) => {
        if (s.marksObtained !== null) initialMarks[s.studentId] = s.marksObtained;
      });
      setMarks(initialMarks);
      setView('results');
    }
  };

  const saveResults = async () => {
    if (!examDetail) return;
    setSaving(true);
    const results = Object.entries(marks).map(([studentId, marksObtained]) => ({
      studentId,
      marksObtained,
    }));
    try {
      await fetch(`/api/v1/teacher/exams/${examDetail.exam.id}/results`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ results }),
      });
    } catch { /* ignore */ }
    setSaving(false);
  };

  const createExam = async () => {
    const res = await fetch('/api/v1/teacher/exams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newExam),
    });
    const data = await res.json();
    if (data.success) {
      setExams((prev) => [data.data, ...prev]);
      setShowCreate(false);
      setNewExam({ subjectId: '', batchId: '', examType: 'INTERNAL', date: '', maxMarks: 100 });
      // Reload exams
      const examsRes = await fetch('/api/v1/teacher/exams').then((r) => r.json());
      if (examsRes.success) setExams(examsRes.data);
    }
  };

  const selectedBatches = subjects.find((s) => s.id === newExam.subjectId)?.batches || [];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-surface-2 rounded animate-pulse" />
        {[1, 2, 3].map((i) => <div key={i} className="h-20 bg-surface-2 rounded-xl animate-pulse" />)}
      </div>
    );
  }

  // Results view
  if (view === 'results' && examDetail) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <button onClick={() => setView('list')} className="text-sm text-primary-500 hover:underline mb-1">← Back to Exams</button>
            <h1 className="text-xl font-display font-bold text-foreground">{examDetail.exam.subjectName} — {examDetail.exam.examType}</h1>
            <p className="text-sm text-muted">{examDetail.exam.batchName} · Max: {examDetail.exam.maxMarks}</p>
          </div>
          <button
            onClick={saveResults}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-primary-500 text-white rounded-lg text-sm font-medium hover:bg-primary-600 disabled:opacity-50 transition-all"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Results'}
          </button>
        </div>

        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <div className="grid grid-cols-[80px_1fr_120px] gap-4 px-4 py-2.5 bg-surface text-xs font-medium text-muted border-b border-border">
            <span>Roll No.</span>
            <span>Student</span>
            <span className="text-right">Marks</span>
          </div>
          <div className="divide-y divide-border">
            {examDetail.students.map((s) => (
              <div key={s.studentId} className="grid grid-cols-[80px_1fr_120px] gap-4 px-4 py-3 items-center hover:bg-surface/50">
                <span className="text-xs font-mono text-muted">{s.rollNumber || '—'}</span>
                <span className="text-sm text-foreground">{s.name}</span>
                <input
                  type="number"
                  min={0}
                  max={examDetail.exam.maxMarks}
                  value={marks[s.studentId] ?? ''}
                  onChange={(e) => setMarks((prev) => ({ ...prev, [s.studentId]: Number(e.target.value) }))}
                  className="w-full h-8 px-2 border border-border rounded-md text-sm text-right bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
                  placeholder="—"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // List view
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">Exams & Results</h1>
          <p className="text-muted text-sm mt-1">Manage exams and enter student results.</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 bg-primary-500 text-white rounded-lg text-sm font-medium hover:bg-primary-600 transition-all"
        >
          <Plus className="h-4 w-4" />
          New Exam
        </button>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="bg-surface border border-border rounded-xl p-5 space-y-4">
          <h3 className="font-semibold text-foreground">Create Exam</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">Subject</label>
              <select value={newExam.subjectId} onChange={(e) => setNewExam((p) => ({ ...p, subjectId: e.target.value, batchId: '' }))} className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300">
                <option value="">Select subject</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">Batch</label>
              <select value={newExam.batchId} onChange={(e) => setNewExam((p) => ({ ...p, batchId: e.target.value }))} className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300" disabled={!newExam.subjectId}>
                <option value="">Select batch</option>
                {selectedBatches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">Type</label>
              <select value={newExam.examType} onChange={(e) => setNewExam((p) => ({ ...p, examType: e.target.value }))} className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300">
                <option value="INTERNAL">Internal</option>
                <option value="EXTERNAL">External</option>
                <option value="PRACTICAL">Practical</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">Date</label>
              <input type="date" value={newExam.date} onChange={(e) => setNewExam((p) => ({ ...p, date: e.target.value }))} className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">Max Marks</label>
              <input type="number" value={newExam.maxMarks} onChange={(e) => setNewExam((p) => ({ ...p, maxMarks: Number(e.target.value) }))} className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300" />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm text-muted hover:text-foreground transition-colors">Cancel</button>
            <button onClick={createExam} disabled={!newExam.subjectId || !newExam.batchId || !newExam.date} className="px-4 py-2 bg-primary-500 text-white rounded-lg text-sm font-medium hover:bg-primary-600 disabled:opacity-50 transition-all">Create</button>
          </div>
        </div>
      )}

      {/* Exam List */}
      {exams.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-12 text-center">
          <FileText className="h-12 w-12 text-muted mx-auto mb-4" />
          <p className="text-foreground font-medium">No Exams Yet</p>
          <p className="text-sm text-muted mt-1">Create your first exam to get started.</p>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-xl divide-y divide-border overflow-hidden">
          {exams.map((exam) => (
            <button
              key={exam.id}
              onClick={() => viewResults(exam.id)}
              className="w-full flex items-center justify-between px-4 py-4 hover:bg-surface/50 transition-colors text-left"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{exam.subject.name} — {exam.examType}</p>
                  <p className="text-xs text-muted">{exam.batch.name} · {new Date(exam.date).toLocaleDateString()} · Max: {exam.maxMarks}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted">{exam._count.results} results</span>
                <ChevronRight className="h-4 w-4 text-muted" />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
