import { useEffect, useState } from 'react';
import { Users, CalendarDays, Megaphone, Building2 } from 'lucide-react';
import StatCard from './StatCard';
import ActionButton from './ActionButton';
import { useAuth } from '../context/AuthContext';
import { loadOverviewTotals } from '../api/dashboard';

function DashboardTotals() {
  const { user, request } = useAuth();
  // Both final overview screens show global count cards; individual metrics stay scoped.
  const canView = user?.roles?.some(role => ['manager','promoter'].includes(role)) ?? false;
  const scope = canView ? `${user?.person_id}:${user?.roles?.join(',')}` : 'unavailable';
  const [result, setResult] = useState({scope:null,data:null,error:''});
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (!canView) return;
    let active = true;
    loadOverviewTotals(request).then(data => {
      if (active) setResult({scope,data,error:''});
    }).catch(error => {
      if (active) setResult({scope,data:null,error:error.message});
    });
    return () => { active = false; };
  }, [request,canView,scope,reload]);
  const current = canView && result.scope === scope;
  const data = current ? result.data : null;
  return <>
    <div className="dashboard-stats">
      <StatCard title="Total Guests" value={data?.total_guests ?? '—'} description="Registered Guests" icon={Users} color="blue" />
      <StatCard title="Upcoming Events" value={data?.total_upcoming_events ?? '—'} description="Scheduled Events" icon={CalendarDays} color="red" />
      <StatCard title="Total Promoters" value={data?.total_promoters ?? '—'} description="Promoter network" icon={Megaphone} color="yellow" />
      <StatCard title="Total Venues" value={data?.total_venues ?? '—'} description="Managed locations" icon={Building2} color="blue" />
    </div>
    {current && result.error && <div role="alert"><p>{result.error}</p><ActionButton onClick={() => setReload(value => value + 1)}>Retry totals</ActionButton></div>}
  </>;
}
export default DashboardTotals;
