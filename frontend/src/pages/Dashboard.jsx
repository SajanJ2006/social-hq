import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import DashboardTotals from '../components/DashboardTotals';
import NextEventCard from '../components/NextEventCard';
import EventPerformanceChart from '../components/EventPerformanceChart';
import TopPromotersCard from '../components/TopPromotersCard';
import UpcomingEventsTable from '../components/UpcomingEventsTable';
import ActionButton from '../components/ActionButton';
import { useAuth } from '../context/AuthContext';
import { loadDashboardEvents } from '../api/dashboard';

function Dashboard() {
  const {user,request} = useAuth();
  const scope = `${user?.person_id}:${user?.roles?.join(',')}:${user?.promoterID}`;
  const [result,setResult] = useState({scope:null,data:null,error:''});
  const [reload,setReload] = useState(0);
  useEffect(() => {
    let active = true;
    loadDashboardEvents(request).then(data => {
      if (active) setResult({scope,data,error:''});
    }).catch(error => { if (active) setResult({scope,data:null,error:error.message}); });
    return () => { active = false; };
  },[request,scope,reload]);
  const current = result.scope === scope;
  const data = current ? result.data : null;
  const error = current ? result.error : '';
  const loading = !current;
  const next = data?.next_event;
  return <div className="dashboard">
    <PageHeader title="Command Center" description="Your nightlife operations, at a glance." />
    {error && <div role="alert"><p>{error}</p><ActionButton onClick={() => {setResult({scope:null,data:null,error:''});setReload(value => value+1);}}>Retry events</ActionButton></div>}
    <NextEventCard loading={loading} error={error} empty={!next}
      name={next?.Event_name || (next ? `Event #${next.Event_id}` : '')}
      date={next?.Event_date ? new Date(`${next.Event_date}T00:00:00`).toLocaleDateString('en-CA',{year:'numeric',month:'long',day:'numeric'}) : 'Date not set'}
      venue={next?.Venue_name || 'Venue not set'} registrations={next?.registrations ?? 0} target={next?.Capacity ?? null} />
    <DashboardTotals />
    <div className="dashboard-analytics-grid">
      <EventPerformanceChart events={data?.completed_events ?? []} loading={loading} error={error} />
      <TopPromotersCard />
    </div>
    <UpcomingEventsTable events={data?.scheduled_events ?? []} loading={loading} error={error} />
  </div>;
}
export default Dashboard;
