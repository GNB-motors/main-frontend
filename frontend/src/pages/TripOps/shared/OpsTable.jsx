import DataTable from '../../../components/ui/DataTable';
import '../../../components/ui/designScope.css';
import './tripOps.css';

/** A fixed-column cursor stream inside a card; each body owns its data state. */
export default function OpsTable(props) {
  return <DataTable {...props} className="ui-design tops-data-table" />;
}
