import { api, getServerToken } from "@/lib/api-client";
import { Metadata } from "next";
import { ResultsDashboard } from "./_components/ResultsDashboard";
import { ModuleHelpClient } from "../_components/ModuleHelpClient";

export const metadata: Metadata = {
  title: "Results | WMCH Pro Admin",
  description: "Browse student results, view analytics, and track academic performance.",
};

export default async function AdminResultsPage(props: { searchParams: Promise<{ page?: string }> }) {
  const token = await getServerToken();
  const searchParams = await props.searchParams;
  const page = searchParams.page ? parseInt(searchParams.page) : 1;
  
  const res = await api.getPaginated<any>(`/admin/results?page=${page}&limit=50`, { token });
  
  const initialResults = res.success && res.data ? res.data : [];
  const initialTotalCount = res.success && res.pagination?.total ? res.pagination.total : 0;

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Results</h1>
          <p className="text-muted text-sm mt-2">Browse results, view analytics, and track academic performance across all batches.</p>
        </div>
        <ModuleHelpClient moduleId="results" />
      </div>

      <ResultsDashboard 
        initialResults={initialResults} 
        initialTotalCount={initialTotalCount} 
      />
    </div>
  );
}
