import { useParams } from 'react-router-dom';
import RedirectWithState from './RedirectWithState';

function LegacyReceiptRedirect() {
  const { id } = useParams();
  return <RedirectWithState to={`/approvals/whatsapp/${encodeURIComponent(id)}`} />;
}

export default LegacyReceiptRedirect;
