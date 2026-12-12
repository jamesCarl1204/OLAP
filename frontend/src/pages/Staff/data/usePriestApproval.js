import { useApi } from './useApi.js';

// Has the Parish Priest approved this request? kind: 'certificate' | 'baptism' | 'mass' | 'marriage'
export function usePriestApproval(kind, id) {
  const { data, loading } = useApi('/api/staff/priest-approvals');
  return { loading, approved: !!data?.approved?.[kind]?.includes(id) };
}