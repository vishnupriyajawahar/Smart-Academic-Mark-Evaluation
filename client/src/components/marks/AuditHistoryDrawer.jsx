import React, { useEffect, useState } from 'react';
import { History, ArrowRight, User, Clock } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import { EmptyState } from '@/components/shared/EmptyState';
import { LoadingState } from '@/components/shared/LoadingState';

export function AuditHistoryDrawer({ open, onOpenChange, student, subject }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !subject?._id) return;
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ subject: subject._id, limit: '50' });
    if (student?._id) params.set('student', student._id);

    api
      .get(`/audit?${params.toString()}`)
      .then((res) => {
        if (active) setLogs(res.data || []);
      })
      .catch(() => {
        if (active) setLogs([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, student?._id, subject?._id]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-lavender-700" />
            Change History
          </DialogTitle>
          <DialogDescription>
            {student
              ? `${student.registerNumber} · ${student.name} — ${subject?.code} (${subject?.name})`
              : `All changes recorded for ${subject?.code} (${subject?.name})`}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <LoadingState rows={3} />
        ) : logs.length === 0 ? (
          <EmptyState
            icon={History}
            title="No audit history yet"
            description="Every mark entry, update, recalculation, and submission will be tracked here with user and timestamp."
          />
        ) : (
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            {logs.map((log) => (
              <div
                key={log._id}
                className="rounded-xl border border-lavender-200/80 bg-lavender-50/40 p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <Badge
                    variant={
                      log.action === 'SUBMIT'
                        ? 'success'
                        : log.action === 'UPDATE'
                          ? 'default'
                          : log.action === 'UNLOCK'
                            ? 'warning'
                            : 'lavender'
                    }
                  >
                    {log.action}
                  </Badge>
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {formatDateTime(log.createdAt)}
                  </span>
                </div>
                <p className="text-xs font-semibold text-navy-900">{log.description}</p>
                {log.changes?.length > 0 && (
                  <div className="rounded-lg bg-white border border-lavender-200/70 p-2 space-y-1">
                    {log.changes.map((c, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 text-[11px] tabular-nums"
                      >
                        <span className="font-semibold text-navy-700 min-w-[110px]">
                          {c.label}:
                        </span>
                        <span className="text-rose-600 line-through">
                          {c.oldValue === null || c.oldValue === undefined ? 'empty' : String(c.oldValue)}
                        </span>
                        <ArrowRight className="h-3 w-3 text-slate-400" />
                        <span className="font-bold text-emerald-700">
                          {c.newValue === null || c.newValue === undefined ? 'empty' : String(c.newValue)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {log.reason && (
                  <p className="text-[11px] italic text-navy-700">
                    Reason: “{log.reason}”
                  </p>
                )}
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <User className="h-3 w-3" />
                  <span>
                    {log.performedByName} ({log.performedByRole})
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
