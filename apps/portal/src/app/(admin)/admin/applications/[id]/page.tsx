import { api, getServerToken } from '@/lib/api-client';
import ApplicationDetail from '../_components/ApplicationDetail';
import { notFound } from 'next/navigation';
import type { Application } from '@wmchpro/types';

export async function generateMetadata(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return { title: `Application ${params.id} | WMCH Portal` };
}

export default async function ApplicationPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const token = await getServerToken();
  const result = await api.get<Application>(`/applications/${params.id}`, { token });
  const application = result.data;

  if (!application) return notFound();

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center pb-4 border-b border-gray-100">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">Application Details</h2>
        </div>
      </div>
      <ApplicationDetail application={application} />
    </div>
  );
}
