import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageSquareWarning,
  CheckCircle2,
  Clock,
  XCircle,
  SearchCheck,
  RefreshCw,
} from 'lucide-react';
import { StudentShell } from '@/components/layout/StudentShell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/EmptyState';
import { LoadingState } from '@/components/shared/LoadingState';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { formatDateTime, formatScore } from '@/lib/utils';

const STATUS_META = {
  pending: { label: 'Pending', variant: 'warning', icon: Clock },
  under_review: { label: 'Under Review', variant: 'default', icon: SearchCheck },
  approved: { label: 'Approved', variant: 'lavender', icon: CheckCircle2 },
  rejected: { label: 'Rejected', variant: 'danger', icon: XCircle },
  resolved: { label: 'Resolved', variant: 'success', icon: CheckCircle2 },
};

export function StudentCorrectionRequestsPage() {
  const toast = useToast();
  const [requests, setRequests] = useState([]);
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/correction-requests/student/mine');
      setRequests(res.data?.requests || []);
      setCounts(res.data?.counts || null);
      if (res.data?.counts?.unreadUpdatesCount > 0) {
        await api.post('/correction-requests/student/mark-seen').catch(() => {});
      }
    } catch (err) {
      toast.error('Failed to load requests', err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  return (
    <StudentShell
      title="My Correction Requests"
      subtitle="Track the status of your mark verification and correction requests"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="lavender">Total: {counts?.total ?? 0}</Badge>
            <Badge variant="warning">Pending: {counts?.pending ?? 0}</Badge>
            <Badge variant="default">Under Review: {counts?.under_review ?? 0}</Badge>
            <Badge variant="success">Resolved: {counts?.resolved ?? 0}</Badge>
          </div>
          <Button variant="outline" size="sm" onClick={loadRequests}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>

        {loading ? (
          <LoadingState rows={5} />
        ) : requests.length === 0 ? (
          <EmptyState
            icon={MessageSquareWarning}
            title="No correction requests yet"
            description="If you spot a discrepancy in any published subject mark, open My Marks or Marksheet and click “Raise a Correction Request”."
            action={
              <Button asChild size="sm">
                <Link to="/student/marks">View My Marks</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {requests.map((req) => {
              const meta = STATUS_META[req.status] || STATUS_META.pending;
              const Icon = meta.icon;
              return (
                <Card key={req._id}>
                  <CardHeader className="pb-3 border-b border-lavender-100">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="lavender" className="font-mono">
                            {req.subjectCode}
                          </Badge>
                          <Badge variant="outline">{req.assessmentLabel}</Badge>
                        </div>
                        <CardTitle className="mt-2">{req.subjectName}</CardTitle>
                        <CardDescription>
                          {req.semesterName} · Submitted {formatDateTime(req.createdAt)}
                        </CardDescription>
                      </div>
                      <Badge variant={meta.variant} className="py-1 px-2.5">
                        <Icon className="h-3 w-3" />
                        {meta.label}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="p-4 space-y-3 text-xs">
                    <div className="flex items-center justify-between rounded-xl bg-lavender-50/70 border border-lavender-100 px-3.5 py-2.5">
                      <span className="text-muted-foreground font-medium">
                        Mark at Request Time
                      </span>
                      <span className="font-extrabold text-lavender-800 tabular-nums text-sm">
                        {formatScore(req.currentMark)} / {req.maxMark}
                      </span>
                    </div>

                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Your Reason
                      </p>
                      <p className="text-navy-900 font-medium mt-0.5 leading-relaxed">
                        {req.reason}
                      </p>
                      {req.explanation && (
                        <p className="text-muted-foreground mt-1 leading-relaxed">
                          {req.explanation}
                        </p>
                      )}
                    </div>

                    {req.staffResponse && (
                      <div className="rounded-xl border border-erpblue-200 bg-erpblue-50/60 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-erpblue-800">
                          Faculty / Admin Response
                        </p>
                        <p className="text-navy-900 mt-1 leading-relaxed">
                          {req.staffResponse}
                        </p>
                        {req.reviewedByName && (
                          <p className="text-[10.5px] text-muted-foreground mt-1">
                            — {req.reviewedByName} · {formatDateTime(req.reviewedAt)}
                          </p>
                        )}
                      </div>
                    )}

                    {req.status === 'rejected' && req.rejectionReason && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-rose-800">
                          Rejection Reason
                        </p>
                        <p className="text-rose-900 mt-1 leading-relaxed">
                          {req.rejectionReason}
                        </p>
                      </div>
                    )}

                    {req.status === 'approved' && (
                      <div className="rounded-xl border border-lavender-200 bg-lavender-50 p-3 text-lavender-900">
                        <strong>Correction Approved:</strong> Awaiting official Admin unlock,
                        mark update, and re-publication. Results may briefly show as temporarily
                        unavailable while corrections are finalized.
                      </div>
                    )}

                    {req.status === 'resolved' && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                        <span>
                          <strong>Correction Completed:</strong> Updated official marks have been
                          processed{req.resolvedAt ? ` on ${formatDateTime(req.resolvedAt)}` : ''}.
                        </span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </StudentShell>
  );
}

