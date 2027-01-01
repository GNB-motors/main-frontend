import React, { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'react-toastify';
import { ArrowLeft, Info, Pencil, Trash2 } from 'lucide-react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { listAccounts, updateAccount, deleteAccount } from '../Profile/FleetEdgeAccountService';
import { getUserRole } from '../../utils/session.js';
import { useConfirm } from '../../components/ui/confirmContext';
import PageShell from '../../components/ui/PageShell';
import StatusBadge from './fleetEdgeAccountsStatus';
import Modal from './fleetEdgeAccountsModal';
import RenameForm from './fleetEdgeAccountsRenameForm';
import DriftTab from './fleetEdgeAccountsDrift';
import FleetEdgeAccountLink from './fleetEdgeAccountsLink';
import WheelseyeAccountsSection from './WheelseyeAccountsSection.jsx';
import { canViewWheelseyeAccounts } from './wheelseyeAccountsModel.js';
import { useApi } from '../../hooks/useApi';
import { useFleetLink } from '../../contexts/fleetLinkContext';
import { canViewIalertAccounts, ialertStatusForAccount } from './ialertAccountsModel.js';
import { fetchIalertStatus } from './ialertStatusApi.js';
import IalertAccountLink from './IalertAccountLink.jsx';
import FleetEdgeConnectGuideModal from './FleetEdgeConnectGuideModal.jsx';

export default function FleetEdgeAccountsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // Where "Back" should return to. A caller (e.g. the Intelligence reconnect
  // CTA) may pass `state.backTo`; otherwise fall back to the Settings page.
  const backTo =
    typeof location.state?.backTo === 'string'
      ? location.state.backTo
      : '/settings?section=fleet-data';
  // A warning elsewhere (Digest, Intelligence) links to the account it is about.
  const [searchParams] = useSearchParams();
  const linkedId = searchParams.get('account');
  const linkedCard = useRef(null);
  const [accounts, setAccounts] = useState([]);
  const confirm = useConfirm();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('accounts');
  // Modal is a discriminated union, never parallel booleans.
  const [modal, setModal] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const userRole = getUserRole() || '';
  const isOwner = ['OWNER', 'SUPER_ADMIN'].includes(userRole);
  const ialertStatus = useApi(fetchIalertStatus, [], {
    enabled: canViewIalertAccounts(userRole) && accounts.some((a) => a.source === 'IALERT_PORTAL'),
  });
  const { enabled: linkPanelEnabled, openPanel } = useFleetLink();
  // An iALERT warning carries the iALERT account's id, which is not the id of
  // the portal account shown here for it.
  const isLinked = (account) =>
    Boolean(linkedId) &&
    (account._id === linkedId ||
      (account.source === 'IALERT_PORTAL' &&
        ialertStatusForAccount(ialertStatus.data, account)?.accountId === linkedId));
  const linkedFound = accounts.some(isLinked);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listAccounts();
      setAccounts(data);
    } catch {
      toast.error('Failed to load FleetEdge accounts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!linkedFound || !linkedCard.current) return;
    linkedCard.current.scrollIntoView?.({ block: 'center' });
    linkedCard.current.focus({ preventScroll: true });
  }, [linkedFound, linkedId]);

  // PageShell owns its padding — drop .page-content's default padding while mounted.
  useEffect(() => {
    const el = document.querySelector('.page-content');
    if (el) el.classList.add('no-padding');
    return () => {
      if (el) el.classList.remove('no-padding');
    };
  }, []);

  const closeModal = () => setModal(null);

  const handleDelete = async (account) => {
    const ok = await confirm({
      title: `Delete account "${account.friendlyName || account.externalAccountId}"?`,
      body: 'Live data from this FleetEdge account stops flowing in.',
      confirmLabel: 'Delete account',
      danger: true,
    });
    if (!ok) return;
    setDeletingId(account._id);
    try {
      const res = await deleteAccount(account._id);
      toast.success(res.message || 'Account removed');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleStatus = async (account) => {
    const newStatus = account.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    try {
      await updateAccount(account._id, { status: newStatus });
      toast.success(`Account ${newStatus === 'ACTIVE' ? 'enabled' : 'disabled'}`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Status change failed');
    }
  };

  return (
    <PageShell
      title={
        <span className="inline-flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate(backTo)}
            className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100"
            title="Back"
            aria-label="Back"
          >
            <ArrowLeft size={16} />
          </button>
          <span>FleetEdge Accounts</span>
          <button
            type="button"
            onClick={() => setModal({ kind: 'guide' })}
            aria-label="How to connect or reconnect account"
            title="How to connect or reconnect account"
            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-500 transition hover:border-blue-500 hover:bg-blue-50 hover:text-blue-600"
          >
            <Info size={13} />
          </button>
        </span>
      }
      subtitle="Manage the FleetEdge and WheelsEye accounts supplying data to this organisation"
      count={activeTab === 'accounts' && !loading ? accounts.length : null}
      footer={
        activeTab === 'accounts' && !loading && accounts.length > 0
          ? `${accounts.length} account${accounts.length !== 1 ? 's' : ''}`
          : null
      }
    >
      {/* Tabs */}
      <div className="mb-5 flex gap-1 rounded-xl bg-slate-100 p-1 w-fit">
        {[
          ['accounts', 'Accounts'],
          ['drift', 'Drift Log'],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors ${activeTab === key ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'drift' && <DriftTab />}

      {activeTab === 'accounts' &&
        (loading ? (
          <p className="py-12 text-center text-sm text-slate-400">Loading…</p>
        ) : accounts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
            <p className="text-sm font-semibold text-slate-500">No FleetEdge accounts configured</p>
            <p className="mt-1 text-xs text-slate-400">
              Connect FleetEdge from the GNB Edge Chrome extension to start syncing vehicle data
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {linkedId && !linkedFound && !ialertStatus.loading ? (
              <p className="text-sm text-slate-500" role="status">
                The account you were sent to is not in this list.{' '}
                {linkPanelEnabled ? (
                  <button
                    type="button"
                    className="font-semibold text-blue-600 hover:underline"
                    onClick={() => openPanel(linkedId)}
                  >
                    See all connections
                  </button>
                ) : null}
              </p>
            ) : null}
            {accounts.map((account) => {
              const linked = isLinked(account);
              const isIalert = account.source === 'IALERT_PORTAL';
              const ialertRow = isIalert
                ? ialertStatusForAccount(ialertStatus.data, account)
                : null;
              const vehicleCount = ialertRow?.vehicleCount ?? account.vehicleCount;
              const lastSeenAt = ialertRow?.lastDataAt ?? account.lastSeenAt;
              return (
                <div
                  key={account._id}
                  ref={linked ? linkedCard : null}
                  tabIndex={linked ? -1 : undefined}
                  aria-current={linked ? 'true' : undefined}
                  className={`rounded-2xl border bg-white p-5 shadow-sm outline-none transition-shadow hover:shadow-md ${linked ? 'ring-2 ring-blue-500' : ''} ${account.status === 'DISABLED' ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="text-sm font-bold text-slate-800">
                          {account.friendlyName || account.externalAccountId}
                        </span>
                        <StatusBadge status={account.status} />
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">
                          {account.source}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400 font-mono">
                        {account.externalAccountId}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
                        <span>
                          {vehicleCount} vehicle{vehicleCount !== 1 ? 's' : ''}
                        </span>
                        {lastSeenAt && (
                          <span>Last seen {new Date(lastSeenAt).toLocaleString()}</span>
                        )}
                        {account.status === 'AUTH_FAILED' && account.lastErrorMessage && (
                          <span className="text-red-500">
                            {account.lastErrorMessage.slice(0, 80)}
                          </span>
                        )}
                      </div>
                      {isIalert ? (
                        <IalertAccountLink
                          account={account}
                          row={ialertRow}
                          loading={ialertStatus.loading}
                        />
                      ) : (
                        <FleetEdgeAccountLink accountId={account._id} status={account.status} />
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        onClick={() => setModal({ kind: 'rename', account })}
                        title="Rename"
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                      >
                        <Pencil size={15} />
                      </button>
                      {isOwner && (
                        <>
                          <button
                            onClick={() => handleToggleStatus(account)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${account.status === 'ACTIVE' ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}`}
                          >
                            {account.status === 'ACTIVE' ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            onClick={() => handleDelete(account)}
                            disabled={deletingId === account._id}
                            className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {activeTab === 'accounts' && canViewWheelseyeAccounts(getUserRole()) && (
        <WheelseyeAccountsSection />
      )}

      {modal?.kind === 'rename' && (
        <Modal title="Rename Account" onClose={closeModal}>
          <RenameForm
            account={modal.account}
            onSuccess={() => {
              closeModal();
              load();
            }}
            onClose={closeModal}
          />
        </Modal>
      )}
      {modal?.kind === 'guide' && <FleetEdgeConnectGuideModal onClose={closeModal} />}
    </PageShell>
  );
}
