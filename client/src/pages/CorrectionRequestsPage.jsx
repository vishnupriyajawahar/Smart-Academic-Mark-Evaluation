import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  RefreshCw,
  MessageSquareWarning,
  Clock,
  SearchCheck,
  CheckCircle2,
  XCircle,
  Loader2,
  ClipboardEdit,
  ShieldAlert,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { EmptyState } from '@/components/shared/EmptyState';
import { LoadingState } from '@/components/shared/LoadingState';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { buildQuery, cn, formatDate, formatScore } from '@/lib/utils';

const STATUS_META = {
  pending: { label: 'Pending', variant: 'warning', icon: Clock },
  under_review: { label: 'Under Review', variant: 'default', icon: SearchCheck },
  approved: { label: 'Approved', variant: 'lavender', icon: CheckCircle2 },
  rejected: { label: 'Rejected', variant: 'danger', icon: XCircle },
  resolved: { label: 'Resolved', variant: 'success', icon: CheckCircle2 },
};

const FILTER_TABS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'resolved', label: 'Resolved' },
];

export function CorrectionRequestsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [requests, setRequests] = useState([]);
  const [counts, setCounts] = useState({
    total: 0,
    pending: 0,
    under_review: 0,
    approved: 0,
    rejected: 0,
    resolved: 0,
  });
  const [loading, setLoading] = useState(true);

  const [activeReq, setActiveReq] = useState(null);
  const [targetAction, setTargetAction] = useState('under_review');
  const [staffResponse, setStaffResponse] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [saving, setSaving] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const qs = buildQuery({ status: statusFilter, search });
      const res = await api.get(`/correction-requests${qs}`);
      setRequests(res.data?.requests || []);
      if (res.data?.counts) setCounts(res.data.counts);
    } catch (err) {
      toast.error('Failed to load correction requests', err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, toast]);

  useEffect(() => {
    const t = setTimeout(loadRequests, 180);
    return () => clearTimeout(t);
  }, [loadRequests]);

  const openReview = (reqItem) => {
    setActiveReq(reqItem);
    setStaffResponse(reqItem.staffResponse || '');
    setRejectionReason(reqItem.rejectionReason || '');
    if (reqItem.status === 'pending') setTargetAction('under_review');
    else if (reqItem.status === 'under_review') setTargetAction('approved');
    else if (reqItem.status === 'approved') setTargetAction('resolved');
    else setTargetAction(reqItem.status);
  };

  const handleUpdateStatus = async (statusToSet) => {
    if (!activeReq) return;
    if (statusToSet === 'rejected' && rejectionReason.trim().length < 3) {
      toast.error('Rejection reason required', 'Please enter a reason before rejecting this request.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.put(`/correction-requests/${activeReq._id}/status`, {
        status: statusToSet,
        staffResponse: staffResponse.trim(),
        rejectionReason: statusToSet === 'rejected' ? rejectionReason.trim() : '',
      });
      toast.success('Request updated', res.message);
      setActiveReq(null);
      loadRequests();
    } catch (err) {
      toast.error('Update failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Mark Correction Requests"
      subtitle={
        isAdmin
          ? 'Review all student mark correction requests across departments'
          : 'Review student mark correction requests for your assigned subjects'
      }
    >
      <div className="space-y-5">
        {/* Filter Tabs & Search */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {FILTER_TABS.map((tab) => {
                  const countVal = tab.key === 'all' ? counts.total : counts[tab.key] || 0;
                  const active = statusFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setStatusFilter(tab.key)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all',
                        active
                          ? 'bg-gradient-to-r from-lavender-800 to-lavender-600 text-white border-lavender-700 shadow-sm'
                          : 'bg-white text-navy-700 border-lavender-200 hover:bg-lavender-50'
                      )}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={cn(
                          'rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums',
                          active ? 'bg-white/20 text-white' : 'bg-lavender-100 text-lavender-800'
                        )}
                      >
                        {countVal}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-lavender-600/70 absolute left-3 top-3 pointer-events-none" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search student, reg no, subject..."
                    className="h-9 pl-8 w-56 text-xs"
                  />
                </div>
                <Button variant="outline" size="sm" onClick={loadRequests}>
                  <RefreshCw className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <LoadingState rows={6} />
        ) : requests.length === 0 ? (
          <EmptyState
            icon={MessageSquareWarning}
            title="No correction requests found"
            description="No student mark correction requests match your current filter."
          />
        ) : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Semester</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Assessment</TableHead>
                    <TableHead className="text-center">Current Mark</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((r) => {
                    const meta = STATUS_META[r.status] || STATUS_META.pending;
                    return (
                      <TableRow key={r._id}>
                        <TableCell>
                          <p className="font-semibold text-navy-900 text-xs">{r.studentName}</p>
                          <p className="font-mono text-[11px] font-bold text-lavender-800">
                            {r.registerNumber}
                          </p>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {r.semesterName}
                        </TableCell>
                        <TableCell className="text-xs">
                          <Badge variant="lavender" className="font-mono">
                            {r.subjectCode}
                          </Badge>
                          <p className="text-[11px] text-muted-foreground mt-0.5 max-w-[160px] truncate">
                            {r.subjectName}
                          </p>
                        </TableCell>
                        <TableCell className="text-xs font-semibold text-navy-800 whitespace-nowrap">
                          {r.assessmentLabel}
                        </TableCell>
                        <TableCell className="text-center tabular-nums font-bold text-lavender-800 text-xs whitespace-nowrap">
                          {formatScore(r.currentMark)} / {r.maxMark}
                        </TableCell>
                        <TableCell className="text-xs text-navy-800 max-w-[200px]">
                          <p className="line-clamp-2">{r.reason}</p>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatDate(r.createdAt)}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="secondary" size="sm" onClick={() => openReview(r)}>
                            {['rejected', 'resolved'].includes(r.status) ? 'View' : 'Review'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Review / Action Dialog */}
      <Dialog open={Boolean(activeReq)} onOpenChange={(o) => !saving && !o && setActiveReq(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Review Mark Correction Request</DialogTitle>
            <DialogDescription>
              {activeReq?.registerNumber} · {activeReq?.studentName} — {activeReq?.subjectCode} (
              {activeReq?.assessmentLabel})
            </DialogDescription>
          </DialogHeader>

          {activeReq && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl bg-lavender-50 border border-lavender-200 p-3.5 text-xs">
                <div>
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">Semester</p>
                  <p className="font-bold text-navy-900 mt-0.5">{activeReq.semesterName}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">Assessment</p>
                  <p className="font-bold text-navy-900 mt-0.5">{activeReq.assessmentLabel}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">
                    Current Mark
                  </p>
                  <p className="font-extrabold text-lavender-800 tabular-nums mt-0.5">
                    {formatScore(activeReq.currentMark)} / {activeReq.maxMark}
                  </p>
                </div>
              </div>

              <div className="space-y-1 text-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Student’s Reason
                </p>
                <p className="font-semibold text-navy-900">{activeReq.reason}</p>
                {activeReq.explanation && (
                  <p className="text-muted-foreground leading-relaxed pt-1">
                    {activeReq.explanation}
                  </p>
                )}
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Approving a request does <strong>not</strong> directly edit locked marks. After
                  approval, follow the standard <strong>Admin Unlock → Marks Entry → Final Submit</strong>{' '}
                  workflow, then mark this request <strong>Resolved</strong>.
                </span>
              </div>

              {!['rejected', 'resolved'].includes(activeReq.status) ? (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="staffResp">Response for Student (optional)</Label>
                    <textarea
                      id="staffResp"
                      rows={2}
                      value={staffResponse}
                      onChange={(e) => setStaffResponse(e.target.value)}
                      placeholder="e.g. Checked answer script; forwarded to Admin for unlock and update."
                      className="flex w-full rounded-xl border border-input bg-white px-3.5 py-2 text-sm text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender-500/35"
                    />
                  </div>

                  {activeReq.status !== 'approved' && (
                    <div className="space-y-1.5">
                      <Label htmlFor="rejReason">
                        Rejection Reason (required only if rejecting)
                      </Label>
                      <Input
                        id="rejReason"
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="e.g. Mark matches verified answer script total"
                      />
                    </div>
                  )}

                  <DialogFooter className="flex-wrap gap-2">
                    {activeReq.status === 'pending' && (
                      <Button
                        variant="secondary"
                        disabled={saving}
                        onClick={() => handleUpdateStatus('under_review')}
                      >
                        <SearchCheck className="h-4 w-4" />
                        Under Review
                      </Button>
                    )}

                    {['pending', 'under_review'].includes(activeReq.status) && (
                      <>
                        <Button
                          variant="destructive"
                          disabled={saving}
                          onClick={() => handleUpdateStatus('rejected')}
                        >
                          <XCircle className="h-4 w-4" />
                          Reject
                        </Button>
                        <Button disabled={saving} onClick={() => handleUpdateStatus('approved')}>
                          {saving ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4" />
                          )}
                          Approve Request
                        </Button>
                      </>
                    )}

                    {activeReq.status === 'approved' && (
                      <>
                        <Button asChild variant="outline">
                          <Link to="/marks-entry">
                            <ClipboardEdit className="h-4 w-4" />
                            Go to Marks Entry
                          </Link>
                        </Button>
                        <Button disabled={saving} onClick={() => handleUpdateStatus('resolved')}>
                          {saving ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4" />
                          )}
                          Mark as Resolved
                        </Button>
                      </>
                    )}
                  </DialogFooter>
                </>
              ) : (
                <div className="space-y-2 text-xs rounded-xl border border-lavender-200 bg-white p-3.5">
                  <p>
                    Status:{' '}
                    <Badge variant={STATUS_META[activeReq.status]?.variant}>
                      {STATUS_META[activeReq.status]?.label}
                    </Badge>
                  </p>
                  {activeReq.staffResponse && (
                    <p>
                      <strong>Response:</strong> {activeReq.staffResponse}
                    </p>
                  )}
                  {activeReq.rejectionReason && (
                    <p className="text-rose-700">
                      <strong>Rejection Reason:</strong> {activeReq.rejectionReason}
                    </p>
                  )}
                  <p className="text-muted-foreground">
                    Reviewed by {activeReq.reviewedByName || 'Staff'}
                  </p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

