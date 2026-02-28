'use client';

import { useState, useEffect } from 'react';
import { clientApi } from '@/lib/api-client';
import { Plus, Trash2, Clock, MapPin, ChevronLeft, ChevronRight, Copy, Calendar as CalendarIcon, Loader2, X, GraduationCap, GripVertical, ChevronDown, User } from 'lucide-react';
import { toast } from 'react-hot-toast';

interface TimetableEntry {
  id: string;
  batchId: string;
  subjectId: string;
  facultyId: string | null;
  date: string; // ISO date string
  startTime: string;
  endTime: string;
  room: string | null;
  subject: { name: string; code: string; semester: number };
  batch?: { name: string; program: { shortName: string } };
  faculty?: { id: string; profile: { fullName: string } } | null;
}

interface Batch {
  id: string;
  name: string;
  programId: string;
  currentSemester: number;
  program: { name: string; shortName: string };
}

interface Subject {
  id: string;
  name: string;
  code: string;
  programId: string;
  semester: number;
  program: { shortName: string };
}

interface FacultyItem {
  id: string;
  isActive: boolean;
  profile: { fullName: string; avatarUrl?: string };
  department: string;
  designation: string;
}

// Helpers
const getStartOfWeek = (d: Date) => {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(date.setDate(diff));
};

const formatISODate = (d: Date) => {
  // Fix timezone shift: offset local minutes so when toISOString runs we get local YYYY-MM-DD
  const offsetMs = d.getTimezoneOffset() * 60 * 1000;
  const localDate = new Date(d.getTime() - offsetMs);
  return localDate.toISOString().split('T')[0];
};

const addDays = (d: Date, days: number) => {
  const result = new Date(d);
  result.setDate(result.getDate() + days);
  return result;
};

// Neo-Minimalist Pastel Palette
const BATCH_COLORS = [
  'bg-blue-50/70 text-blue-900 border-blue-200 dark:bg-blue-900/20 dark:text-blue-100 dark:border-blue-800/40',
  'bg-emerald-50/70 text-emerald-900 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-100 dark:border-emerald-800/40',
  'bg-indigo-50/70 text-indigo-900 border-indigo-200 dark:bg-indigo-900/20 dark:text-indigo-100 dark:border-indigo-800/40',
  'bg-amber-50/70 text-amber-900 border-amber-200 dark:bg-amber-900/20 dark:text-amber-100 dark:border-amber-800/40',
  'bg-rose-50/70 text-rose-900 border-rose-200 dark:bg-rose-900/20 dark:text-rose-100 dark:border-rose-800/40',
];

export function TimetableManager({ batches, subjects, faculty }: { batches: Batch[]; subjects: Subject[]; faculty: FacultyItem[] }) {
  const [selectedBatch, setSelectedBatch] = useState('');
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(getStartOfWeek(new Date()));
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  
  // Create / Edit Form now includes batchId explicitly
  const [form, setForm] = useState({ 
    batchId: '', subjectId: '', facultyId: '', date: formatISODate(new Date()), startTime: '09:00', endTime: '10:00', room: '' 
  });
  const [formLoading, setFormLoading] = useState(false);
  const [copyingLoading, setCopyingLoading] = useState(false);

  // Filter subjects based on the form's selected batch
  const modalBatchSubjects = form.batchId
    ? subjects.filter(s => {
        const batch = batches.find(b => b.id === form.batchId);
        if (!batch) return false;
        return s.programId === batch.programId && s.semester === batch.currentSemester;
      })
    : [];

  const weekEnd = addDays(currentWeekStart, 6);

  useEffect(() => {
    fetchEntries();
  }, [selectedBatch, currentWeekStart]);

  const fetchEntries = async () => {
    setLoading(true);
    try {
      const startStr = formatISODate(currentWeekStart);
      const endStr = formatISODate(weekEnd);
      let url = `/admin/timetable?startDate=${startStr}&endDate=${endStr}`;
      if (selectedBatch) url += `&batchId=${selectedBatch}`;
      
      const res = await clientApi.get<TimetableEntry[]>(url);
      if (res.success && res.data) {
        setEntries(res.data);
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load timetable');
    } finally {
      setLoading(false);
    }
  };

  const handlePrevWeek = () => setCurrentWeekStart(prev => addDays(prev, -7));
  const handleNextWeek = () => setCurrentWeekStart(prev => addDays(prev, 7));
  const handleCurrentWeek = () => setCurrentWeekStart(getStartOfWeek(new Date()));

  const openAddModal = () => {
    const today = new Date();
    const isThisWeek = today >= currentWeekStart && today <= weekEnd;
    
    setForm(prev => ({ 
      ...prev, 
      date: isThisWeek ? formatISODate(today) : formatISODate(currentWeekStart),
      batchId: selectedBatch || '' 
    }));
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.batchId) return toast.error('Please select a batch');
    setFormLoading(true);
    try {
      const res = await clientApi.post<TimetableEntry>('/admin/timetable', {
        batchId: form.batchId,
        subjectId: form.subjectId,
        facultyId: form.facultyId || undefined,
        date: form.date,
        startTime: form.startTime,
        endTime: form.endTime,
        room: form.room || undefined,
      });
      if (res.success && res.data) {
        // Only refetch if the added slot matches our current view
        if (!selectedBatch || selectedBatch === form.batchId) {
          fetchEntries();
        }
      }
      setShowModal(false);
      toast.success('Class scheduled successfully');
    } catch (err) {
      console.error(err);
      toast.error('Failed to schedule class');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remove this schedule?')) return;
    try {
      const res = await clientApi.delete(`/admin/timetable/${id}`);
      if (res.success) {
        setEntries(prev => prev.filter(e => e.id !== id));
        toast.success('Removed successfully');
      }
    } catch(err) {
      toast.error('Failed to remove');
    }
  };

  const handleCopyNextWeek = async () => {
    if (!selectedBatch) return toast('Select a specific batch to duplicate its week', { icon: '⚠️' });
    if (entries.length === 0) return toast('No schedule to duplicate this week', { icon: '⚠️' });
    if (!confirm(`Duplicate ${entries.length} classes from this week to next week?`)) return;
    
    setCopyingLoading(true);
    const toastId = toast.loading('Duplicating...');
    try {
      const daysWithSlots = Array.from(new Set(entries.map(e => formatISODate(new Date(e.date)))));
      
      let copied = 0;
      for (const sourceDateStr of daysWithSlots) {
        const sourceDate = new Date(sourceDateStr);
        const targetDateStr = formatISODate(addDays(sourceDate, 7));
        
        await clientApi.post('/admin/timetable/copy', {
          batchId: selectedBatch,
          sourceDate: sourceDateStr,
          targetDates: [targetDateStr],
        });
        copied++;
      }
      toast.success(`Schedule duplicated to next week`, { id: toastId });
      handleNextWeek();
    } catch(err) {
      console.error(err);
      toast.error('Failed to duplicate schedule', { id: toastId });
    } finally {
      setCopyingLoading(false);
    }
  };

  const handleRepeatDay = async (sourceDate: Date) => {
    if (!selectedBatch) return toast('Select a specific batch to repeat its day', { icon: '⚠️' });
    
    // Find how many entries are on this source day
    const sourceStr = formatISODate(sourceDate);
    const dayEntries = entries.filter(e => formatISODate(new Date(e.date)) === sourceStr);
    if (dayEntries.length === 0) return;

    if (!confirm(`Repeat these ${dayEntries.length} classes across the rest of the week?`)) return;

    setCopyingLoading(true);
    const toastId = toast.loading('Repeating schedule...');
    
    try {
      // Create an array of target dates (all days in current week EXCEPT the source day)
      const targetDates = daysOfWeek
        .map(d => formatISODate(d))
        .filter(dStr => dStr !== sourceStr);
      
      await clientApi.post('/admin/timetable/copy', {
        batchId: selectedBatch,
        sourceDate: sourceStr,
        targetDates: targetDates,
      });

      toast.success(`Schedule repeated across the week!`, { id: toastId });
      fetchEntries();
    } catch(err) {
      console.error(err);
      toast.error('Failed to repeat schedule', { id: toastId });
    } finally {
      setCopyingLoading(false);
    }
  };

  const daysOfWeek = Array.from({length: 7}).map((_, i) => addDays(currentWeekStart, i));

  return (
    <div className="flex flex-col h-full bg-background min-h-[calc(100vh-12rem)]">
      {/* Sleek Minimalist Header */}
      <div className="flex flex-col lg:flex-row items-center justify-between gap-4 py-4 mb-4 border-b border-border/40">
        
        {/* Left: View & Batch Selection */}
        <div className="flex items-center gap-4 w-full lg:w-auto">
          <div className="relative w-full lg:w-64">
            <select
              value={selectedBatch}
              onChange={e => setSelectedBatch(e.target.value)}
              className="w-full pl-4 pr-10 py-2.5 bg-surface hover:bg-surface-2 cursor-pointer border border-border/60 rounded-xl text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary-500/30 transition-all appearance-none shadow-sm"
            >
              <option value="">All Batches Timeline</option>
              {batches.map(b => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.program?.shortName}) - Sem {b.currentSemester}
                </option>
              ))}
            </select>
            <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-muted-foreground">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Center: Neo Navigation Controls */}
        <div className="flex items-center justify-center flex-1 w-full lg:w-auto">
          <div className="flex items-center gap-1 bg-surface-2/30 rounded-xl p-1 border border-border/40 backdrop-blur-sm self-center">
            <button onClick={handlePrevWeek} className="p-2 rounded-lg hover:bg-background shadow-none hover:shadow-sm text-muted-foreground hover:text-foreground transition-all">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button onClick={handleCurrentWeek} className="px-4 py-2 text-sm font-semibold tracking-wide text-foreground hover:bg-background rounded-lg hover:shadow-sm transition-all flex items-center gap-2">
               {currentWeekStart.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} 
               <span className="text-muted-foreground font-normal mx-1">to</span>
               {weekEnd.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
            </button>
            <button onClick={handleNextWeek} className="p-2 rounded-lg hover:bg-background shadow-none hover:shadow-sm text-muted-foreground hover:text-foreground transition-all">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-3 w-full lg:w-auto justify-end">
          {selectedBatch && (
             <button
               onClick={handleCopyNextWeek}
               disabled={copyingLoading || entries.length === 0}
               className="flex items-center justify-center gap-2 px-4 py-2.5 bg-surface text-foreground text-sm font-medium border border-border/60 rounded-xl hover:bg-surface-2 disabled:opacity-50 transition-all shadow-sm"
             >
               {copyingLoading ? <Loader2 className="w-4 h-4 animate-spin opacity-70" /> : <Copy className="w-4 h-4 opacity-70" />}
               <span>Duplicate Week</span>
             </button>
          )}

          {/* ADD CLASS BUTTON IS NOW GLOBALLY AVAILABLE */}
          <button
            onClick={openAddModal}
            className="flex items-center justify-center gap-2 px-5 py-2.5 bg-foreground text-background text-sm font-semibold rounded-xl hover:bg-foreground/90 transition-all shadow-sm shadow-foreground/10 active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>Add Class</span>
          </button>
        </div>
      </div>

      {/* Ultra Clean Matrix Calendar */}
      <div className="flex-1 rounded-2xl border border-border/40 bg-surface/30 overflow-hidden flex flex-col relative">
        {loading ? (
          <div className="absolute inset-0 bg-background/50 backdrop-blur-[2px] z-10 flex flex-col items-center justify-center text-muted-foreground transition-all opacity-100">
            <Loader2 className="w-8 h-8 animate-spin mb-3 text-primary-500" />
            <p className="text-sm font-medium tracking-wide">Syncing timeline...</p>
          </div>
        ) : null}

        <div className={`flex-1 grid grid-cols-1 lg:grid-cols-7 divide-y lg:divide-y-0 lg:divide-x divide-border/40 transition-opacity duration-300 ${loading ? 'opacity-40' : 'opacity-100'}`}>
          {daysOfWeek.map((dayObj, i) => {
            const dayStr = formatISODate(dayObj);
            const dayEntries = entries.filter(e => formatISODate(new Date(e.date)) === dayStr);
            dayEntries.sort((a, b) => a.startTime.localeCompare(b.startTime));
            
            const isToday = formatISODate(new Date()) === dayStr;

            return (
              <div key={dayStr} className={`flex flex-col ${isToday ? 'bg-primary-50/20 dark:bg-primary-500/5' : ''}`}>
                {/* Minimalist Day Header */}
                <div className={`p-4 flex flex-col items-center border-b group/header ${isToday ? 'border-primary-500/20' : 'border-border/40'} relative`}>
                  <span className={`text-[10px] sm:text-xs font-bold uppercase tracking-widest ${isToday ? 'text-primary-600 dark:text-primary-400' : 'text-muted-foreground/60'}`}>
                    {dayObj.toLocaleDateString(undefined, { weekday: 'short' })}
                  </span>
                  <div className={`mt-1 sm:mt-2 text-xl sm:text-2xl font-light tracking-tight ${isToday ? 'text-primary-600 dark:text-primary-400 font-medium' : 'text-foreground'}`}>
                    {dayObj.getDate()}
                  </div>
                  
                  {/* Repeat Day Button */}
                  {selectedBatch && dayEntries.length > 0 && (
                    <button 
                      onClick={() => handleRepeatDay(dayObj)}
                      disabled={copyingLoading}
                      title="Repeat this day across the week"
                      className="absolute bottom-2 right-2 opacity-0 group-hover/header:opacity-100 p-1.5 bg-surface-2 hover:bg-surface-3 border border-border/50 text-muted-foreground hover:text-foreground rounded-lg transition-all shadow-sm"
                    >
                      {copyingLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>

                {/* Day Content */}
                <div className="flex-1 p-3 space-y-3 overflow-y-auto min-h-[300px]">
                  {dayEntries.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center opacity-30 select-none">
                      <GripVertical className="w-5 h-5 mb-2" />
                      <span className="text-[10px] font-medium tracking-wider uppercase">Empty</span>
                    </div>
                  ) : (
                    dayEntries.map((entry) => {
                      const batchIndex = batches.findIndex(b => b.id === entry.batchId);
                      const colorClass = selectedBatch 
                        ? 'bg-surface border-border shadow-sm text-foreground' 
                        : BATCH_COLORS[Math.max(0, batchIndex % BATCH_COLORS.length)];

                      return (
                        <div 
                          key={entry.id} 
                          className={`group relative p-3 rounded-xl border flex flex-col gap-2 transition-all hover:shadow-md hover:-translate-y-0.5 ${colorClass}`}
                        >
                          <div className="flex items-start justify-between">
                            <span className="text-xs font-semibold tracking-wide opacity-75 flex items-center gap-1.5">
                              <Clock className="w-3 h-3" />
                              {entry.startTime}
                            </span>
                             <button onClick={() => handleDelete(entry.id)} className="opacity-0 group-hover:opacity-100 p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg transition-all -tracking-wider -mt-1 -mr-1">
                                <Trash2 className="w-3 h-3" />
                             </button>
                          </div>
                          
                          <div className="font-semibold text-sm leading-tight tracking-tight mt-0.5">
                            {entry.subject?.name}
                          </div>
                          
                          <div className="flex flex-wrap items-center gap-2 mt-2 text-xs opacity-80">
                            <span className="font-medium bg-foreground/5 dark:bg-background/40 px-2 py-0.5 rounded-md text-[10px] uppercase tracking-wider">
                              {entry.subject?.code}
                            </span>
                            
                            {!selectedBatch && entry.batch && (
                              <span className="font-medium flex items-center gap-1 text-[11px] truncate max-w-[120px]">
                                <GraduationCap className="w-3 h-3" />
                                {entry.batch.name}
                              </span>
                            )}

                            {entry.faculty && (
                              <span className="font-medium flex items-center gap-1 text-[11px] truncate max-w-[120px]">
                                <User className="w-3 h-3" />
                                {entry.faculty.profile.fullName}
                              </span>
                            )}
                            
                            {entry.room && (
                              <span className="flex items-center gap-1 mt-1 w-full text-[11px] font-medium opacity-90">
                                <MapPin className="w-3 h-3" /> {entry.room}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Slot Modal (Ultra-clean slide-up or centered modal) */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-background/60 backdrop-blur-sm transition-opacity" onClick={() => setShowModal(false)} />
          
          <div className="relative bg-surface border border-border/50 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 fade-in duration-200">
            {/* Header */}
            <div className="px-8 py-6 border-b border-border/30 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-foreground">Schedule a Class</h2>
                <p className="text-sm text-muted-foreground mt-1">Add a new class to the timetable timeline.</p>
              </div>
              <button onClick={() => setShowModal(false)} className="p-2 text-muted-foreground hover:bg-surface-2 hover:text-foreground rounded-full transition-colors self-start">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            {/* Body */}
            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              
              {/* Batch Selector in Form */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Target Batch</label>
                <div className="relative">
                  <select
                    value={form.batchId}
                    onChange={e => {
                      setForm(prev => ({ ...prev, batchId: e.target.value, subjectId: '' }));
                    }}
                    required
                    className="w-full pl-4 pr-10 py-3 bg-surface hover:bg-surface-2 border border-border rounded-xl text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-foreground/20 focus:border-foreground transition-all appearance-none"
                  >
                    <option value="" disabled>Select the target batch...</option>
                    {batches.map(b => <option key={b.id} value={b.id}>{b.name} ({b.program?.shortName}) - Sem {b.currentSemester}</option>)}
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center px-4 pointer-events-none text-muted-foreground">
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </div>
              </div>

              {/* Teacher / Faculty Selector */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Assigned Teacher <span className="opacity-60 normal-case font-normal">(Optional)</span></label>
                <div className="relative">
                  <select
                    value={form.facultyId}
                    onChange={e => setForm(prev => ({ ...prev, facultyId: e.target.value }))}
                    className="w-full pl-4 pr-10 py-3 bg-surface hover:bg-surface-2 border border-border rounded-xl text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-foreground/20 focus:border-foreground transition-all appearance-none"
                  >
                    <option value="">No teacher assigned</option>
                    {faculty.filter(f => f.isActive).map(f => (
                      <option key={f.id} value={f.id}>{f.profile.fullName} — {f.designation}</option>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center px-4 pointer-events-none text-muted-foreground">
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Subject</label>
                <div className="relative">
                  <select
                    value={form.subjectId}
                    onChange={e => setForm(prev => ({ ...prev, subjectId: e.target.value }))}
                    required
                    disabled={!form.batchId}
                    className="w-full pl-4 pr-10 py-3 bg-surface hover:bg-surface-2 border border-border rounded-xl text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-foreground/20 focus:border-foreground transition-all appearance-none disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="" disabled>
                      {!form.batchId ? "Select a batch first" : `Select subject for Sem ${batches.find(b => b.id === form.batchId)?.currentSemester}`}
                    </option>
                    {modalBatchSubjects.map(s => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center px-4 pointer-events-none text-muted-foreground">
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </div>
                {form.batchId && modalBatchSubjects.length === 0 && (
                  <p className="text-xs text-rose-500 mt-2 font-medium tracking-wide">
                    No subjects configured for this batch&apos;s current semester.
                  </p>
                )}
              </div>
              
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Date</label>
                <input
                  type="date" 
                  value={form.date}
                  onChange={e => setForm(prev => ({ ...prev, date: e.target.value }))} 
                  required
                  className="w-full px-4 py-3 bg-surface hover:bg-surface-2 border border-border rounded-xl text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-foreground/20 focus:border-foreground transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Start Time</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-muted-foreground/60">
                      <Clock className="w-4 h-4" />
                    </div>
                    <input
                      type="time" value={form.startTime}
                      step="900" // 15 minute snap
                      onChange={e => setForm(prev => ({ ...prev, startTime: e.target.value }))} required
                      className="w-full pl-11 pr-4 py-3 bg-surface hover:bg-surface-2 border border-border rounded-xl text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-foreground/20 focus:border-foreground transition-all [color-scheme:light_dark]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">End Time</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-muted-foreground/60">
                      <Clock className="w-4 h-4" />
                    </div>
                    <input
                      type="time" value={form.endTime}
                      step="900" // 15 minute snap
                      onChange={e => setForm(prev => ({ ...prev, endTime: e.target.value }))} required
                      className="w-full pl-11 pr-4 py-3 bg-surface hover:bg-surface-2 border border-border rounded-xl text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-foreground/20 focus:border-foreground transition-all [color-scheme:light_dark]"
                    />
                  </div>
                </div>
              </div>
              
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Classroom <span className="opacity-60 normal-case font-normal">(Optional)</span></label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-muted-foreground">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <input
                    type="text" value={form.room}
                    onChange={e => setForm(prev => ({ ...prev, room: e.target.value }))}
                    placeholder="e.g. Lab 3, Hall A"
                    className="w-full pl-11 pr-4 py-3 bg-surface hover:bg-surface-2 border border-border rounded-xl text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-foreground/20 focus:border-foreground transition-all"
                  />
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex gap-3 pt-6 w-full">
                <button type="button" onClick={() => setShowModal(false)} className="w-1/3 py-3 text-sm font-bold tracking-wide text-foreground border border-border hover:bg-surface-2 rounded-xl transition-all">
                  Cancel
                </button>
                <button type="submit" disabled={formLoading || modalBatchSubjects.length === 0} className="w-2/3 py-3 bg-foreground text-background text-sm font-bold tracking-wide rounded-xl shadow-md hover:bg-foreground/90 disabled:opacity-50 disabled:shadow-none transition-all active:scale-[0.98]">
                  {formLoading ? 'Scheduling...' : 'Confirm Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
