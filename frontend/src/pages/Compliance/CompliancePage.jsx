import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useFeatureFlags } from '@/contexts/FeatureFlagsContext';
import useUrlFilter from '@/hooks/useUrlFilter';
import EmployeePapersTab from '../Profile/EmployeePapersTab';
import VehicleDashboardPage from '../Profile/VehicleDashboardPage';

/**
 * Compliance: which trucks may run, which papers and licences expire, and what is missing.
 * One tab for the trucks (with the licence of each driver), one for the employees. Somebody
 * who manages only one of the two sees that one alone.
 */
export default function CompliancePage() {
  const { canAccess } = useFeatureFlags();
  const [tab, setTab] = useUrlFilter('tab', 'vehicles', ['vehicles', 'employees']);
  const withDrivers = canAccess('drivers');
  if (!withDrivers) return <VehicleDashboardPage />;
  if (!canAccess('vehicles')) return <EmployeePapersTab />;

  // A filter of one tab means nothing in the other.
  const change = (next) => setTab(next, { docFilter: null, from: null, to: null, employee: null });
  const tabs = (
    <Tabs value={tab} onValueChange={change}>
      <TabsList aria-label="Compliance of">
        <TabsTrigger value="vehicles">Vehicles</TabsTrigger>
        <TabsTrigger value="employees">Employees</TabsTrigger>
      </TabsList>
    </Tabs>
  );
  return tab === 'employees' ? (
    <EmployeePapersTab tabs={tabs} />
  ) : (
    <VehicleDashboardPage tabs={tabs} withDrivers />
  );
}
