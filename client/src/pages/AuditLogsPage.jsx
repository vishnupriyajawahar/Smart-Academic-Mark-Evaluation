import React, { useEffect, useState } from 'react';
import { History, ArrowRight, RefreshCw } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { buildQuery, formatDateTime } from '@/lib/utils';

export function AuditLogsPage() {
  const toast = useToast();
  const [entityType, setEntityType] = useState('all');
  const [action, setAction] = useState('all');
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const qs = buildQuery({ entityType, action, limit: 100 });
      const res = await api.get(`/audit${qs}`);
      setLogs(res.data || []);
    } catch (err) {
      toast.error('Failed to load audit logs', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityType, action]);

  return (
    <AppShell
      title="Audit History"
      subtitle="Immutable trail of mark changes, submissions, user logins, and system updates"
    >
      <div className="space-y-5">
        <Card>
          <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Select value={entityType} onValueChange={setEntityType}>
                <SelectTrigger className="w-44">
                  <SelectValue placeholder="Module" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Modules</SelectItem>
                  <SelectItem value="mark">Marks</SelectItem>
                  <SelectItem value="correction_request">Correction Requests</SelectItem>
                  <SelectItem value="student">Students</SelectItem>
                  <SelectItem value="student_account">Student Accounts</SelectItem>
                  <SelectItem value="subject">Subjects</SelectItem>
                  <SelectItem value="staff">Staff</SelectItem>
                  <SelectItem value="settings">Settings</SelectItem>
                  <SelectItem value="backup">Backup / Restore</SelectItem>
                  <SelectItem value="auth">Authentication</SelectItem>
                </SelectContent>
              </Select>

              <Select value={action} onValueChange={setAction}>
                <SelectTrigger className="w-44">
                  <SelectValue placeholder="Action" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  <SelectItem value="CREATE">CREATE</SelectItem>
                  <SelectItem value="UPDATE">UPDATE</SelectItem>
                  <SelectItem value="DELETE">DELETE</SelectItem>
                  <SelectItem value="CALCULATE">CALCULATE</SelectItem>
                  <SelectItem value="SUBMIT">SUBMIT</SelectItem>
                  <SelectItem value="UNLOCK">UNLOCK</SelectItem>
                  <SelectItem value="SETTINGS_UPDATE">SETTINGS_UPDATE</SelectItem>
                  <SelectItem value="BACKUP_EXPORT">BACKUP_EXPORT</SelectItem>
                  <SelectItem value="BACKUP_RESTORE">BACKUP_RESTORE</SelectItem>
                  <SelectItem value="LOGIN">LOGIN</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button variant="outline" size="sm" onClick={loadLogs}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </CardContent>
        </Card>

        {loading ? (
          <LoadingState rows={7} />
        ) : logs.length === 0 ? (
          <EmptyState
            icon={History}
            title="No audit events found"
            description="No events match your current filters."
          />
        ) : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Module</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Description & Diff</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log._id}>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            log.action === 'SUBMIT' || log.action === 'CREATE'
                              ? 'success'
                              : log.action === 'DELETE'
                                ? 'danger'
                                : log.action === 'UNLOCK'
                                  ? 'warning'
                                  : 'lavender'
                          }
                        >
                          {log.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs uppercase font-semibold text-slate-500">
                        {log.entityType}
                      </TableCell>
                      <TableCell className="text-xs">
                        <p className="font-semibold text-slate-900">{log.performedByName}</p>
                        <p className="text-[11px] text-muted-foreground capitalize">
                          {log.performedByRole}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs max-w-md">
                        <p className="font-medium text-slate-800">{log.description}</p>
                        {log.reason && (
                          <p className="text-[11px] italic text-slate-500 mt-0.5">
                            Reason: “{log.reason}”
                          </p>
                        )}
                        {log.changes?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {log.changes.slice(0, 4).map((c, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 rounded bg-lavender-50 border border-lavender-100 px-1.5 py-0.5 text-[10px] tabular-nums"
                              >
                                <strong>{c.label}:</strong>
                                <span className="text-rose-600 line-through">
                                  {c.oldValue ?? '—'}
                                </span>
                                <ArrowRight className="h-2.5 w-2.5 text-slate-400" />
                                <span className="text-emerald-700 font-bold">
                                  {c.newValue ?? '—'}
                                </span>
                              </span>
                            ))}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}

