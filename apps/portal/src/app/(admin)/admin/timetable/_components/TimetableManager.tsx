'use client';

import { useState, useEffect } from 'react';
import { clientApi } from '@/lib/api-client';
import { Plus, Trash2, Clock, MapPin } from 'lucide-react';

interface TimetableEntry {
  id: string;
  batchId: string;
  subjectId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string | null;
  subject: { name: string; code: string };
}

interface Batch {
  id: string;
  name: string;
  programId: string;
  program: { name: string; shortName: string };
}

interface Subject {
  id: string;
  name: string;
  code: string;
  programId: string;
  program: { shortName: string };
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function TimetableManager({ batches, subjects }: { batches: Batch[]; subjects: Subject[] }) {
  const [selectedBatch, setSelectedBatch] = useState('');
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ subjectId: '', dayOfWeek: 1, startTime: '09:00', endTime: '10:00', room: '' });
  const [loading, setLoading] = useState(false);

  const batchSubjects = selectedBatch
    ? subjects.filter(s => {
        const batch = batches.find(b => b.id === selectedBatch);
        return batch ? s.programId === batch.programId : false;
      })
    : [];

  useEffect(() => {
    if (!selectedBatch) { setEntries([]); return; }
    clientApi.get<TimetableEntry[]>(`/admin/timetable?batchId=${selectedBatch}`)
      .then(res => { if (res.success && res.data) setEntries(res.data); });
  }, [selectedBatch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await clientApi.post<TimetableEntry>('/admin/timetable', {
        batchId: selectedBatch,
        subjectId: form.subjectId,
        dayOfWeek: form.dayOfWeek,
        startTime: form.startTime,
        endTime: form.endTime,
        room: form.room || undefined,
      });
      if (res.success && res.data) {
        setEntries(prev => [...prev, res.data!].sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime)));
      }
      setShowModal(false);
      setForm({ subjectId: '', dayOfWeek: 1, startTime: '09:00', endTime: '10:00', room: '' });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remove this timetable entry?')) return;
    const res = await clientApi.delete(`/admin/timetable/${id}`);
    if (res.success) setEntries(prev => prev.filter(e => e.id !== id));
  };

  const entriesByDay = DAYS.map((day, idx) => ({
    day,
    dayShort: DAYS_SHORT[idx],
    idx,
    entries: entries.filter(e => e.dayOfWeek === idx),
  })).filter(d => d.idx >= 1 && d.idx <= 6); // Mon-Sat

  return (
    <>
      {/* Batch selector */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <select
          value={selectedBatch}
          onChange={e => setSelectedBatch(e.target.value)}
          className="px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 min-w-[240px]"
        >
          <option value="">Select a batch</option>
          {batches.map(b => <option key={b.id} value={b.id}>{b.name} ({b.program?.shortName})</option>)}
        </select>

        {selectedBatch && (
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Slot
          </button>
        )}
      </div>

      {/* Weekly grid */}
      {!selectedBatch ? (
        <div className="bg-surface border border-border rounded-xl p-12 text-center text-muted">
          Select a batch to view its timetable.
        </div>
      ) : (
        <div className="space-y-3">
          {entriesByDay.map(({ day, entries: dayEntries, idx }) => (
            <div key={idx} className="bg-surface border border-border rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-surface-2 border-b border-border">
                <h3 className="text-sm font-semibold text-foreground">{day}</h3>
              </div>
              {dayEntries.length === 0 ? (
                <div className="px-4 py-6 text-sm text-muted text-center">No classes scheduled</div>
              ) : (
                <div className="divide-y divide-border">
                  {dayEntries.map(entry => (
                    <div key={entry.id} className="px-4 py-3 flex items-center justify-between hover:bg-surface-2/50 transition-colors">
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-1.5 text-sm font-mono text-primary-600 min-w-[100px]">
                          <Clock className="w-3.5 h-3.5" />
                          {entry.startTime} – {entry.endTime}
                        </div>
                        <div>
                          <span className="font-medium text-foreground">{entry.subject?.name}</span>
                          <span className="ml-2 text-xs text-muted font-mono">({entry.subject?.code})</span>
                        </div>
                        {entry.room && (
                          <span className="inline-flex items-center gap-1 text-xs text-muted">
                            <MapPin className="w-3 h-3" /> {entry.room}
                          </span>
                        )}
                      </div>
                      <button onClick={() => handleDelete(entry.id)} className="p-1.5 rounded-md hover:bg-error/10 text-muted hover:text-error transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add slot modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowModal(false)}>
          <div className="bg-surface rounded-xl border border-border p-6 w-full max-w-md shadow-xl" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-foreground mb-4">Add Timetable Slot</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Subject</label>
                <select
                  value={form.subjectId}
                  onChange={e => setForm(prev => ({ ...prev, subjectId: e.target.value }))}
                  required
                  className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <option value="">Select subject</option>
                  {batchSubjects.map(s => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Day</label>
                <select
                  value={form.dayOfWeek}
                  onChange={e => setForm(prev => ({ ...prev, dayOfWeek: Number(e.target.value) }))}
                  className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  {DAYS.map((d, i) => i >= 1 && i <= 6 && <option key={i} value={i}>{d}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Start Time</label>
                  <input
                    type="time" value={form.startTime}
                    onChange={e => setForm(prev => ({ ...prev, startTime: e.target.value }))} required
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">End Time</label>
                  <input
                    type="time" value={form.endTime}
                    onChange={e => setForm(prev => ({ ...prev, endTime: e.target.value }))} required
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Room (optional)</label>
                <input
                  type="text" value={form.room}
                  onChange={e => setForm(prev => ({ ...prev, room: e.target.value }))}
                  placeholder="e.g. Room 201"
                  className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm text-muted hover:text-foreground transition-colors">Cancel</button>
                <button type="submit" disabled={loading} className="px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors">
                  {loading ? 'Adding...' : 'Add Slot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
