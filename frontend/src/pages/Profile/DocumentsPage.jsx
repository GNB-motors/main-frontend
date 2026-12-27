import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useFeatureFlags } from '@/contexts/FeatureFlagsContext';
import useUrlFilter from '@/hooks/useUrlFilter';
import EmployeePapersTab from './EmployeePapersTab';
import VehicleDashboardPage from './VehicleDashboardPage';

/**
 * Papers of vehicles and of employees. The second tab is for people who manage employees;
 * everybody else sees the vehicle papers alone, as before.
 */
export default function DocumentsPage() {
  const { canAccess } = useFeatureFlags();
  const [tab, setTab] = useUrlFilter('tab', 'vehicles', ['vehicles', 'employees']);
  if (!canAccess('drivers')) return <VehicleDashboardPage />;

  // A filter of one tab means nothing in the other.
  const change = (next) => setTab(next, { docFilter: null, from: null, to: null });
  const tabs = (
    <Tabs value={tab} onValueChange={change}>
      <TabsList aria-label="Documents of">
        <TabsTrigger value="vehicles">Vehicles</TabsTrigger>
        <TabsTrigger value="employees">Employees</TabsTrigger>
      </TabsList>
    </Tabs>
  );
  return tab === 'employees' ? (
    <EmployeePapersTab tabs={tabs} />
  ) : (
    <VehicleDashboardPage tabs={tabs} />
  );
}
