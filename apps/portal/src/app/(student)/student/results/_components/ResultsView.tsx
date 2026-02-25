"use client";

import React, { useMemo } from "react";
import { Download, FileText, CheckCircle } from "lucide-react";
import { Badge } from "@wmchpro/ui";

interface ExamResult {
  id: string;
  marksObtained: number;
  grade?: string;
  remarks?: string;
  createdAt: string;
  exam: {
    maxMarks: number;
    date: string;
    subject: {
      name: string;
      code: string;
      semester: number;
      credits: number;
    };
    batch: {
      name: string;
    }
  };
}

export function ResultsView({ initialResults }: { initialResults: ExamResult[] }) {
  
  // Group results by semester
  const groupedResults = useMemo(() => {
    const map = new Map<number, ExamResult[]>();
    initialResults.forEach(r => {
      const sem = r.exam.subject.semester;
      if (!map.has(sem)) map.set(sem, []);
      map.get(sem)!.push(r);
    });
    
    // Sort keys (semesters) descending
    return Array.from(map.entries()).sort((a, b) => b[0] - a[0]);
  }, [initialResults]);

  if (initialResults.length === 0) {
    return (
      <div className="bg-surface rounded-xl border border-border p-12 flex flex-col items-center justify-center text-center">
         <div className="w-16 h-16 bg-surface-2 rounded-full flex items-center justify-center mb-4">
             <FileText className="w-8 h-8 text-muted" />
         </div>
         <h2 className="text-xl font-semibold mb-2">No Results Found</h2>
         <p className="text-muted text-sm max-w-sm">We couldn&apos;t find any published results for your account yet. You will be notified when your marks are available.</p>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      {groupedResults.map(([semester, results]) => {
        // Simple GPA calculation placeholder if needed, right now we just total marks
        const totalObtained = results.reduce((acc, r) => acc + r.marksObtained, 0);
        const totalMax = results.reduce((acc, r) => acc + r.exam.maxMarks, 0);
        const percentage = ((totalObtained / totalMax) * 100).toFixed(2);

        return (
          <div key={semester} className="space-y-4 print:space-y-2 print:break-inside-avoid">
            
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface print:bg-transparent p-6 rounded-xl border border-border print:border-none shadow-sm print:shadow-none">
               <div>
                  <div className="flex items-center gap-3 mb-1">
                    <h2 className="text-xl font-semibold text-foreground">Semester {semester}</h2>
                    <Badge variant="success" className="print:hidden">Published</Badge>
                  </div>
                  <p className="text-sm text-muted">
                    Total Marks: <span className="font-medium text-foreground">{totalObtained} / {totalMax}</span> ({percentage}%)
                  </p>
               </div>
               
               <button 
                  onClick={() => window.print()}
                  className="print:hidden flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border border-border bg-surface-2 hover:bg-surface-3 transition-colors"
                >
                  <Download className="w-4 h-4" /> Download Report Card
               </button>
            </div>

            <div className="bg-surface print:bg-transparent rounded-xl border border-border print:border-black shadow-sm print:shadow-none overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse print:text-sm">
                  <thead>
                    <tr className="bg-surface-2/50 print:bg-gray-100 border-b border-border print:border-black">
                      <th className="px-6 py-4 print:py-2 text-xs font-semibold text-muted print:text-black uppercase tracking-wider">Subject</th>
                      <th className="px-6 py-4 print:py-2 text-xs font-semibold text-muted print:text-black uppercase tracking-wider">Type / Date</th>
                      <th className="px-6 py-4 print:py-2 text-xs font-semibold text-muted print:text-black uppercase tracking-wider text-right">Marks Obtained</th>
                      <th className="px-6 py-4 print:py-2 text-xs font-semibold text-muted print:text-black uppercase tracking-wider">Grade</th>
                      <th className="px-6 py-4 print:py-2 text-xs font-semibold text-muted print:text-black uppercase tracking-wider">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border print:divide-black/20">
                    {results.map((res) => (
                      <tr key={res.id} className="hover:bg-surface-2/50 print:hover:bg-transparent transition-colors">
                        <td className="px-6 py-4 print:py-2 whitespace-nowrap">
                          <p className="text-sm font-medium text-foreground print:text-black">{res.exam.subject.name}</p>
                          <p className="text-xs text-muted print:text-gray-700">{res.exam.subject.code} • {res.exam.subject.credits} Credits</p>
                        </td>
                        <td className="px-6 py-4 print:py-2 whitespace-nowrap">
                          <p className="text-sm text-foreground print:text-black">{new Date(res.exam.date).toLocaleDateString()}</p>
                        </td>
                        <td className="px-6 py-4 print:py-2 whitespace-nowrap text-right">
                          <span className="text-sm font-semibold text-foreground print:text-black">{res.marksObtained}</span>
                          <span className="text-xs text-muted print:text-gray-700"> / {res.exam.maxMarks}</span>
                        </td>
                        <td className="px-6 py-4 print:py-2 whitespace-nowrap">
                          <span className="text-sm font-medium text-foreground print:text-black">{res.grade || '-'}</span>
                        </td>
                        <td className="px-6 py-4 print:py-2 text-sm text-muted print:text-gray-700 max-w-[200px] truncate">
                          {res.remarks || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {/* Footer for total */}
                  <tfoot className="bg-surface-2 bg-opacity-30 print:bg-transparent border-t border-border print:border-black">
                     <tr>
                        <td colSpan={2} className="px-6 py-4 print:py-2 text-sm font-semibold text-foreground print:text-black text-right">Term Total</td>
                        <td className="px-6 py-4 print:py-2 text-sm font-bold text-foreground print:text-black text-right">{totalObtained} / {totalMax}</td>
                        <td colSpan={2}></td>
                     </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        );
      })}
      
      {/* Print only header/footer for the report card */}
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
           @page { margin: 20mm; size: A4 portrait; }
           body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
           
           /* Insert a print-only generic header */
           .print-header { display: block !important; text-align: center; margin-bottom: 2rem; border-bottom: 2px solid black; padding-bottom: 1rem; }
        }
      `}} />
      
      <div className="hidden print:block print-header">
         <h1 className="text-2xl font-bold">Wadeh Medical College & Hospital</h1>
         <h2 className="text-xl mt-2">Official Result Report Card</h2>
         <p className="text-sm mt-1">Date Generated: {new Date().toLocaleDateString()}</p>
      </div>
    </div>
  );
}
