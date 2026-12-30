import React, { useEffect, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { db } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { usePlatform } from '../../contexts/PlatformContext';
import { ROLE_LABELS, formatMoney } from '../../lib/constants';
import {
  Assignment,
  AssignmentSubmission,
  MarketplaceTask,
  TaskProposal,
  UserRecord,
  VideoCampaign,
  VideoCompletion,
  WalletTransaction,
  Withdrawal,
} from '../../lib/types';
import { LoadingRows, MetricBlock, PageHeader } from '../../components/UIPrimitives';

interface OverviewStats {
  totalClients: number;
  totalWorkers: number;
  totalStudents: number;
  totalAgents: number;
  pendingAccounts: number;
  activeAccounts: number;
  suspendedAccounts: number;
  openMarketplaceJobs: number;
  inProgressMarketplaceJobs: number;
  submittedMarketplaceJobs: number;
  completedMarketplaceJobs: number;
  disputedMarketplaceJobs: number;
  pendingProposals: number;
  totalAssignments: number;
  pendingSubmissions: number;
  approvedSubmissions: number;
  activeVideos: number;
  pendingVideoReviews: number;
  activePremiumCount: number;
  totalPremiumCount: number;
  totalCredited: number;
  totalDebited: number;
  pendingWithdrawals: number;
  completedWithdrawals: number;
}

const INITIAL_STATS: OverviewStats = {
  totalClients: 0,
  totalWorkers: 0,
  totalStudents: 0,
  totalAgents: 0,
  pendingAccounts: 0,
  activeAccounts: 0,
  suspendedAccounts: 0,
  openMarketplaceJobs: 0,
  inProgressMarketplaceJobs: 0,
  submittedMarketplaceJobs: 0,
  completedMarketplaceJobs: 0,
  disputedMarketplaceJobs: 0,
  pendingProposals: 0,
  totalAssignments: 0,
  pendingSubmissions: 0,
  approvedSubmissions: 0,
  activeVideos: 0,
  pendingVideoReviews: 0,
  activePremiumCount: 0,
  totalPremiumCount: 0,
  totalCredited: 0,
  totalDebited: 0,
  pendingWithdrawals: 0,
  completedWithdrawals: 0,
};

export function AdminOverview() {
  const { effectiveRole, hasPermission } = useAuth();
  const { settings, portalSettings } = usePlatform();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<OverviewStats>(INITIAL_STATS);

  const canUsers = hasPermission('manage_students');
  const canAssignments = hasPermission('manage_assignments') || hasPermission('review_submissions');
  const canVideos = hasPermission('manage_videos') || hasPermission('review_videos');
  const canFinance = hasPermission('view_finance') || hasPermission('manage_withdrawals');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [uRes, mRes, pRes, aRes, subRes, vRes, vcRes, txRes, wdRes, premRes] = await Promise.allSettled([
          canUsers ? getDocs(collection(db, 'users')) : Promise.resolve(null),
          canAssignments ? getDocs(collection(db, 'marketplaceTasks')) : Promise.resolve(null),
          canAssignments ? getDocs(collection(db, 'taskProposals')) : Promise.resolve(null),
          canAssignments ? getDocs(collection(db, 'assignments')) : Promise.resolve(null),
          canAssignments ? getDocs(collection(db, 'assignmentSubmissions')) : Promise.resolve(null),
          canVideos ? getDocs(collection(db, 'videoCampaigns')) : Promise.resolve(null),
          canVideos ? getDocs(collection(db, 'videoCompletions')) : Promise.resolve(null),
          canFinance ? getDocs(collection(db, 'walletTransactions')) : Promise.resolve(null),
          canFinance ? getDocs(collection(db, 'withdrawals')) : Promise.resolve(null),
          canFinance ? getDocs(collection(db, 'premiumSubscriptions')) : Promise.resolve(null),
        ]);
        if (!active) return;

        const users =
          uRes.status === 'fulfilled' && uRes.value
            ? uRes.value.docs.map((d) => d.data() as UserRecord)
            : [];
        const marketplace =
          mRes.status === 'fulfilled' && mRes.value
            ? mRes.value.docs.map((d) => d.data() as MarketplaceTask)
            : [];
        const proposals =
          pRes.status === 'fulfilled' && pRes.value
            ? pRes.value.docs.map((d) => d.data() as TaskProposal)
            : [];
        const assignments =
          aRes.status === 'fulfilled' && aRes.value
            ? aRes.value.docs.map((d) => d.data() as Assignment)
            : [];
        const subs =
          subRes.status === 'fulfilled' && subRes.value
            ? subRes.value.docs.map((d) => d.data() as AssignmentSubmission)
            : [];
        const videos =
          vRes.status === 'fulfilled' && vRes.value
            ? vRes.value.docs.map((d) => d.data() as VideoCampaign)
            : [];
        const comps =
          vcRes.status === 'fulfilled' && vcRes.value
            ? vcRes.value.docs.map((d) => d.data() as VideoCompletion)
            : [];
        const txs =
          txRes.status === 'fulfilled' && txRes.value
            ? txRes.value.docs.map((d) => d.data() as WalletTransaction)
            : [];
        const wds =
          wdRes.status === 'fulfilled' && wdRes.value
            ? wdRes.value.docs.map((d) => d.data() as Withdrawal)
            : [];
        const premiums =
          premRes.status === 'fulfilled' && premRes.value
            ? premRes.value.docs.map((d) => d.data() as Record<string, unknown>)
            : [];

        const memberUsers = users.filter((u) =>
          ['student', 'client', 'worker', 'agent'].includes(u.role)
        );
        const totalCredited = txs
          .filter((t) => t.amount > 0 && t.status === 'completed')
          .reduce((s, t) => s + t.amount, 0);
        const totalDebited = txs
          .filter((t) => t.amount < 0 && t.status === 'completed')
          .reduce((s, t) => s + Math.abs(t.amount), 0);

        setStats({
          totalClients: users.filter((u) => u.role === 'client').length,
          totalWorkers: users.filter((u) => u.role === 'worker').length,
          totalStudents: users.filter((u) => u.role === 'student').length,
          totalAgents: users.filter((u) => u.role === 'agent').length,
          pendingAccounts: memberUsers.filter((u) =>
            ['pending_approval', 'pending_review'].includes(u.accountStatus)
          ).length,
          activeAccounts: memberUsers.filter((u) =>
            ['active', 'approved'].includes(u.accountStatus)
          ).length,
          suspendedAccounts: memberUsers.filter((u) => u.accountStatus === 'suspended').length,
          openMarketplaceJobs: marketplace.filter((m) =>
            ['open', 'published', 'proposal_pending'].includes(m.status)
          ).length,
          inProgressMarketplaceJobs: marketplace.filter((m) =>
            ['assigned', 'accepted', 'in_progress', 'correction_requested'].includes(m.status)
          ).length,
          submittedMarketplaceJobs: marketplace.filter((m) =>
            ['submitted', 'resubmitted', 'under_client_review', 'under_admin_review'].includes(m.status)
          ).length,
          completedMarketplaceJobs: marketplace.filter((m) =>
            ['approved', 'completed'].includes(m.status)
          ).length,
          disputedMarketplaceJobs: marketplace.filter((m) => m.status === 'disputed').length,
          pendingProposals: proposals.filter((p) =>
            ['pending', 'under_review'].includes(p.status)
          ).length,
          totalAssignments: assignments.length,
          pendingSubmissions: subs.filter((s) =>
            ['submitted', 'under_review', 'correction_required'].includes(s.status)
          ).length,
          approvedSubmissions: subs.filter((s) => s.status === 'approved' || s.status === 'paid').length,
          activeVideos: videos.filter((v) => v.status === 'active').length,
          pendingVideoReviews: comps.filter((c) => c.status === 'pending_review').length,
          activePremiumCount: premiums.filter(
            (p) => p['status'] === 'active' || p['active'] === true
          ).length,
          totalPremiumCount: premiums.length,
          totalCredited,
          totalDebited,
          pendingWithdrawals: wds.filter((w) =>
            ['pending', 'under_review', 'approved', 'processing'].includes(w.status)
          ).length,
          completedWithdrawals: wds.filter((w) => w.status === 'paid').length,
        });
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canUsers, canAssignments, canVideos, canFinance]);

  if (loading) return <LoadingRows rows={6} />;

  const chartData = [
    ...(canUsers ? [{ name: 'Pending Users', count: stats.pendingAccounts }] : []),
    ...(canAssignments
      ? [
          { name: 'Open Jobs', count: stats.openMarketplaceJobs },
          { name: 'Pending Proposals', count: stats.pendingProposals },
          { name: 'Review Queue', count: stats.submittedMarketplaceJobs + stats.pendingSubmissions },
          { name: 'Completed Jobs', count: stats.completedMarketplaceJobs },
        ]
      : []),
    ...(canVideos ? [{ name: 'Video Reviews', count: stats.pendingVideoReviews }] : []),
    ...(canFinance ? [{ name: 'Pending Payouts', count: stats.pendingWithdrawals }] : []),
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Administration Overview"
        subtitle={`${ROLE_LABELS[effectiveRole]} workspace · Live metrics pulled from Cloud Firestore collections you are authorized to access.`}
        action={
          <div className="flex flex-wrap gap-2">
            {hasPermission('manage_assignments') && (
              <Link
                to="/admin/marketplace"
                className="inline-flex items-center px-4 py-2.5 rounded-xl bg-[#00D98B] text-[#050A12] text-sm font-semibold hover:bg-[#00c47d]"
              >
                Marketplace Control
              </Link>
            )}
            {hasPermission('manage_settings') && (
              <Link
                to="/admin/commercial-control"
                className="inline-flex items-center px-4 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.1] text-[#F8FAFC] text-sm font-semibold hover:bg-white/[0.1]"
              >
                Commercial Control
              </Link>
            )}
            {!hasPermission('manage_assignments') && hasPermission('review_submissions') && (
              <Link
                to="/admin/submissions"
                className="inline-flex items-center px-4 py-2.5 rounded-xl bg-[#00D98B] text-[#050A12] text-sm font-semibold hover:bg-[#00c47d]"
              >
                Review Submissions
              </Link>
            )}
            {!hasPermission('manage_assignments') && hasPermission('review_videos') && (
              <Link
                to="/admin/video-reviews"
                className="inline-flex items-center px-4 py-2.5 rounded-xl bg-[#00D98B] text-[#050A12] text-sm font-semibold hover:bg-[#00c47d]"
              >
                Review Videos
              </Link>
            )}
            {!hasPermission('manage_assignments') && hasPermission('manage_withdrawals') && (
              <Link
                to="/admin/withdrawals"
                className="inline-flex items-center px-4 py-2.5 rounded-xl bg-[#00D98B] text-[#050A12] text-sm font-semibold hover:bg-[#00c47d]"
              >
                Process Withdrawals
              </Link>
            )}
          </div>
        }
      />

      {portalSettings.maintenanceMode && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-5 py-4 text-sm text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <strong>Maintenance mode is currently active.</strong> Non-staff users see the scheduled maintenance screen.
          </div>
          {hasPermission('manage_settings') && (
            <Link to="/admin/portal-settings" className="underline text-amber-200 font-semibold shrink-0">
              Manage in Portal Settings
            </Link>
          )}
        </div>
      )}

      {canUsers && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold tracking-wider text-[#64748B]">USERS & ACCOUNTS</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricBlock label="Clients" value={stats.totalClients} accent="blue" />
            <MetricBlock label="Workers" value={stats.totalWorkers} accent="purple" />
            <MetricBlock
              label="Students / Legacy"
              value={stats.totalStudents}
              hint={`${stats.totalAgents} agent(s)`}
            />
            <MetricBlock
              label="Active Accounts"
              value={stats.activeAccounts}
              hint={`${stats.pendingAccounts} pending · ${stats.suspendedAccounts} suspended`}
              accent="emerald"
            />
          </div>
        </section>
      )}

      {canAssignments && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold tracking-wider text-[#64748B]">MARKETPLACE & ASSIGNMENTS</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricBlock
              label="Open Jobs"
              value={stats.openMarketplaceJobs}
              hint={`${stats.pendingProposals} pending proposal(s)`}
              accent="blue"
            />
            <MetricBlock
              label="In Progress"
              value={stats.inProgressMarketplaceJobs}
              hint={`${stats.disputedMarketplaceJobs} disputed`}
              accent="purple"
            />
            <MetricBlock
              label="Submitted Work Queue"
              value={stats.submittedMarketplaceJobs}
              hint={`${stats.pendingSubmissions} legacy task review(s)`}
              accent="blue"
            />
            <MetricBlock
              label="Completed Jobs"
              value={stats.completedMarketplaceJobs}
              hint={`${stats.totalAssignments} platform assignment(s)`}
              accent="emerald"
            />
          </div>
        </section>
      )}

      {(canFinance || canVideos) && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold tracking-wider text-[#64748B]">FINANCE, PREMIUM & VIDEOS</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {canFinance && (
              <>
                <MetricBlock
                  label="Total Earnings Credited"
                  value={formatMoney(stats.totalCredited, settings.currency)}
                  hint={`Debits: ${formatMoney(stats.totalDebited, settings.currency)}`}
                  accent="emerald"
                />
                <MetricBlock
                  label="Withdrawals"
                  value={stats.pendingWithdrawals}
                  hint={`${stats.completedWithdrawals} paid out`}
                  accent="blue"
                />
                <MetricBlock
                  label="Premium Subscriptions"
                  value={stats.activePremiumCount}
                  hint={`${stats.totalPremiumCount} total record(s)`}
                  accent="purple"
                />
              </>
            )}
            {canVideos && (
              <MetricBlock
                label="Active Video Campaigns"
                value={stats.activeVideos}
                hint={`${stats.pendingVideoReviews} pending review(s)`}
                accent="purple"
              />
            )}
          </div>
        </section>
      )}

      {chartData.length > 0 && (
        <div className="bg-[#0D1726] border border-white/[0.08] rounded-2xl p-6">
          <h2 className="text-base font-bold text-[#F8FAFC] mb-1">Operational Queue Snapshot</h2>
          <p className="text-xs text-[#94A3B8] mb-6">
            Real counts pulled directly from Cloud Firestore collections you are authorized to access.
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid stroke="rgba(248,250,252,0.06)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#080F1B',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                  }}
                />
                <Bar dataKey="count" fill="#00D98B" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
