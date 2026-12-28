import React, { useEffect, useState } from 'react';
import {
  Save,
  Loader2,
  Calculator,
  Database,
  Download,
  Upload,
  Building2,
  ShieldCheck,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useAcademic } from '@/context/AcademicContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/toast';
import { api, downloadFile } from '@/lib/api';
import { getRawTotalMax } from '@/lib/marksCalculator';
import { formatDateTime } from '@/lib/utils';

export function SettingsPage() {
  const { isAdmin, refreshUser } = useAuth();
  const { settings, setSettings, refreshAcademicData } = useAcademic();
  const toast = useToast();

  const [form, setForm] = useState(null);
  const [recalculateAll, setRecalculateAll] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [rulesConfirmOpen, setRulesConfirmOpen] = useState(false);

  const [backupStats, setBackupStats] = useState(null);
  const [backupPreview, setBackupPreview] = useState(null);
  const [restoreMode, setRestoreMode] = useState('merge');
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    if (settings && !form) {
      setForm(JSON.parse(JSON.stringify(settings)));
    }
  }, [settings, form]);

  const loadBackupStats = () => {
    api
      .get('/backup/stats')
      .then((res) => setBackupStats(res.data))
      .catch(() => {});
  };

  useEffect(() => {
    loadBackupStats();
  }, []);

  const persistSettings = async (withRecalculate = false) => {
    if (!form) return;
    if (!isAdmin) {
      const msg = 'Only administrators can update assessment rules or system settings.';
      setSaveError(msg);
      toast.error('Permission denied', msg);
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      const qs = withRecalculate ? '?recalculate=true' : '';
      const res = await api.put(`/settings${qs}`, {
        collegeName: form.collegeName,
        collegeCode: form.collegeCode,
        collegeSubtitle: form.collegeSubtitle,
        departments: form.departments,
        allowStaffEditAfterSubmit: form.allowStaffEditAfterSubmit,
        requireReasonForSubmittedEdit: form.requireReasonForSubmittedEdit,
        assessmentRules: {
          ciaBestCount: Number(form.assessmentRules.ciaBestCount),
          ciaAggregation: form.assessmentRules.ciaAggregation,
          finalMax: Number(form.assessmentRules.finalMax),
          decimalPlaces: Number(form.assessmentRules.decimalPlaces),
          passPercentage: Number(form.assessmentRules.passPercentage),
          allowDecimalEntry: form.assessmentRules.allowDecimalEntry,
          roundingMode: form.assessmentRules.roundingMode,
          components: form.assessmentRules.components.map((c) => ({
            ...c,
            maxMarks: Number(c.maxMarks),
          })),
        },
      });
      if (!res?.success || !res?.data) {
        throw new Error(res?.message || 'Database did not confirm the settings save.');
      }
      setSettings(res.data);
      setForm(JSON.parse(JSON.stringify(res.data)));
      setRulesConfirmOpen(false);
      toast.success('Settings saved successfully.', res.message !== 'Settings saved successfully.' ? res.message : undefined);
      refreshAcademicData();
    } catch (err) {
      const msg = err.message || 'Could not save settings to the database. Please try again.';
      setSaveError(msg);
      toast.error('Failed to save settings', msg);
      if (err.status === 403) {
        refreshUser();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRulesSubmit = (e) => {
    e.preventDefault();
    if (!form) return;
    if (recalculateAll) {
      setRulesConfirmOpen(true);
      return;
    }
    persistSettings(false);
  };

  const handleSaveInstitutionSubmit = (e) => {
    e.preventDefault();
    persistSettings(false);
  };

  const handleExportBackup = async () => {
    try {
      const file = await downloadFile('/backup/export', 'cims_backup.json');
      toast.success('Backup exported', file);
      loadBackupStats();
    } catch (err) {
      toast.error('Backup export failed', err.message);
    }
  };

  const handleBackupFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed?.collections) {
          throw new Error('Invalid backup JSON: missing collections object.');
        }
        setBackupPreview(parsed);
        toast.info('Backup file loaded', 'Review record counts below and click Restore.');
      } catch (err) {
        setBackupPreview(null);
        toast.error('Invalid backup file', err.message);
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = async () => {
    if (!backupPreview) return;
    setRestoring(true);
    try {
      const res = await api.post('/backup/restore', {
        backup: backupPreview,
        mode: restoreMode,
      });
      toast.success('Database restored', res.message);
      setRestoreConfirmOpen(false);
      setBackupPreview(null);
      loadBackupStats();
      refreshAcademicData();
    } catch (err) {
      toast.error('Restore failed', err.message);
    } finally {
      setRestoring(false);
    }
  };

  if (!form) return null;
  const rawTotalPreview = getRawTotalMax(form.assessmentRules);

  return (
    <AppShell
      title="Settings, Rules & Backup"
      subtitle="Configure college branding, centralized internal assessment rules, and database backups"
    >
      <Tabs defaultValue="rules" className="space-y-5">
        <TabsList>
          <TabsTrigger value="rules">
            <Calculator className="h-3.5 w-3.5" />
            Assessment Rules
          </TabsTrigger>
          <TabsTrigger value="institution">
            <Building2 className="h-3.5 w-3.5" />
            Institution & Policies
          </TabsTrigger>
          <TabsTrigger value="backup">
            <Database className="h-3.5 w-3.5" />
            Backup & Restore
          </TabsTrigger>
        </TabsList>

        {/* Assessment Calculation Rules */}
        <TabsContent value="rules">
          <form onSubmit={handleSaveRulesSubmit} className="space-y-5">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <CardTitle>Centralized Assessment Calculation Engine</CardTitle>
                    <CardDescription>
                      Update component maximums, CIA best-count, or final scaling without changing application code.
                    </CardDescription>
                  </div>
                  <Badge variant="lavender">Rules v{form.assessmentRules?.version || 1}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="space-y-1.5">
                    <Label>Best CIA Count</Label>
                    <Input
                      type="number"
                      min="1"
                      max="3"
                      value={form.assessmentRules.ciaBestCount}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          assessmentRules: { ...p.assessmentRules, ciaBestCount: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Final Internal Max</Label>
                    <Input
                      type="number"
                      min="1"
                      max="100"
                      value={form.assessmentRules.finalMax}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          assessmentRules: { ...p.assessmentRules, finalMax: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Pass Percentage (%)</Label>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      value={form.assessmentRules.passPercentage}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          assessmentRules: { ...p.assessmentRules, passPercentage: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Decimal Places</Label>
                    <Input
                      type="number"
                      min="0"
                      max="4"
                      value={form.assessmentRules.decimalPlaces}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          assessmentRules: { ...p.assessmentRules, decimalPlaces: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>

                {/* Component maximums */}
                <div className="space-y-2.5">
                  <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Component Maximum Marks
                  </Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {form.assessmentRules.components.map((comp, idx) => (
                      <div
                        key={comp.key}
                        className="rounded-xl border border-border bg-lavender-50/40 p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800">{comp.label}</span>
                          <Badge variant="outline" className="uppercase text-[10px]">
                            {comp.group}
                          </Badge>
                        </div>
                        <Input
                          type="number"
                          min="1"
                          max="500"
                          value={comp.maxMarks}
                          onChange={(e) => {
                            const updated = [...form.assessmentRules.components];
                            updated[idx] = { ...updated[idx], maxMarks: Number(e.target.value) };
                            setForm((p) => ({
                              ...p,
                              assessmentRules: { ...p.assessmentRules, components: updated },
                            }));
                          }}
                          className="h-9 bg-white tabular-nums font-semibold"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Formula Preview */}
                <div className="rounded-xl border border-lavender-200 bg-lavender-50/80 p-4 text-xs text-navy-700 space-y-1">
                  <p className="font-bold text-lavender-900">Active Formula Preview</p>
                  <p>
                    1. Select best <strong>{form.assessmentRules.ciaBestCount}</strong> CIA exam marks and calculate their{' '}
                    <strong>{form.assessmentRules.ciaAggregation}</strong>.
                  </p>
                  <p>
                    2. Total = CIA Average + Assignments + Seminar + Model Exam ={' '}
                    <strong>Max {rawTotalPreview}</strong>
                  </p>
                  <p>
                    3. Final Internal Mark = (Total / {rawTotalPreview}) ×{' '}
                    <strong>{form.assessmentRules.finalMax}</strong> (displayed to{' '}
                    <strong>{form.assessmentRules.decimalPlaces}</strong> decimal places)
                  </p>
                </div>

                {saveError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    {saveError}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border/70">
                  <div className="flex items-center gap-3">
                    <Switch
                      id="recalc-toggle"
                      checked={recalculateAll}
                      onCheckedChange={setRecalculateAll}
                    />
                    <Label htmlFor="recalc-toggle" className="cursor-pointer">
                      Recalculate all existing mark entries with the updated rules
                    </Label>
                  </div>
                  <Button type="submit" disabled={saving}>
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving Changes...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        Save Changes
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>
        </TabsContent>

        {/* Institution Branding & Policies */}
        <TabsContent value="institution">
          <form onSubmit={handleSaveInstitutionSubmit}>
            <Card>
              <CardHeader>
                <CardTitle>Institution Details & Staff Editing Policies</CardTitle>
                <CardDescription>
                  Appears on login screen, official marksheets, PDF exports, and Excel reports.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2 space-y-1.5">
                    <Label>College / Institution Name</Label>
                    <Input
                      value={form.collegeName}
                      onChange={(e) => setForm((p) => ({ ...p, collegeName: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Short Code</Label>
                    <Input
                      value={form.collegeCode}
                      onChange={(e) => setForm((p) => ({ ...p, collegeCode: e.target.value }))}
                    />
                  </div>
                  <div className="sm:col-span-3 space-y-1.5">
                    <Label>Subtitle / Accreditation Line</Label>
                    <Input
                      value={form.collegeSubtitle}
                      onChange={(e) => setForm((p) => ({ ...p, collegeSubtitle: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between rounded-xl border border-border bg-lavender-50/40 p-3.5">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        Allow Staff to Edit Submitted Marks
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        When disabled, only administrators can modify marks after final submission.
                      </p>
                    </div>
                    <Switch
                      checked={form.allowStaffEditAfterSubmit}
                      onCheckedChange={(v) =>
                        setForm((p) => ({ ...p, allowStaffEditAfterSubmit: v }))
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-border bg-lavender-50/40 p-3.5">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        Require Audit Reason for Submitted Edits
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Staff must provide a written justification before changing submitted marks.
                      </p>
                    </div>
                    <Switch
                      checked={form.requireReasonForSubmittedEdit}
                      onCheckedChange={(v) =>
                        setForm((p) => ({ ...p, requireReasonForSubmittedEdit: v }))
                      }
                    />
                  </div>
                </div>

                {saveError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    {saveError}
                  </div>
                )}

                <div className="flex justify-end pt-3 border-t border-border/70">
                  <Button type="submit" disabled={saving}>
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving Changes...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        Save Changes
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>
        </TabsContent>

        {/* Database Backup & Restore */}
        <TabsContent value="backup">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Download className="h-5 w-5 text-erpblue-600" />
                  Export Database Backup
                </CardTitle>
                <CardDescription>
                  Download a complete JSON snapshot of users, students, subjects, marks, settings, and audit logs.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {backupStats?.counts && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {Object.entries(backupStats.counts).map(([k, v]) => (
                      <div
                        key={k}
                        className="rounded-lg border border-border bg-lavender-50/50 p-2.5 text-center"
                      >
                        <p className="text-lg font-extrabold text-slate-900 tabular-nums">{v}</p>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          {k}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                {backupStats?.lastExportedAt && (
                  <p className="text-xs text-muted-foreground">
                    Last exported: <strong>{formatDateTime(backupStats.lastExportedAt)}</strong> by{' '}
                    {backupStats.lastExportedBy}
                  </p>
                )}
                <Button onClick={handleExportBackup} className="w-full">
                  <Download className="h-4 w-4" />
                  Download Full JSON Backup
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Upload className="h-5 w-5 text-lavender-600" />
                  Restore from Backup
                </CardTitle>
                <CardDescription>
                  Upload a previously exported backup JSON file. Your current admin account is always preserved.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="backup-file">Select Backup JSON File</Label>
                  <Input
                    id="backup-file"
                    type="file"
                    accept="application/json,.json"
                    onChange={handleBackupFileSelect}
                    className="cursor-pointer"
                  />
                </div>

                {backupPreview && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs space-y-2">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                      <ShieldCheck className="h-4 w-4" />
                      <span>Valid backup file ready</span>
                    </div>
                    <p className="text-slate-700">
                      Exported: {formatDateTime(backupPreview.meta?.exportedAt)}
                    </p>
                    <p className="text-slate-700">
                      Students: <strong>{backupPreview.collections.students?.length || 0}</strong> ·
                      Subjects: <strong>{backupPreview.collections.subjects?.length || 0}</strong> ·
                      Marks: <strong>{backupPreview.collections.marks?.length || 0}</strong>
                    </p>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                    <input
                      type="radio"
                      name="restoreMode"
                      checked={restoreMode === 'merge'}
                      onChange={() => setRestoreMode('merge')}
                    />
                    Merge (upsert records)
                  </label>
                  <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer text-rose-700">
                    <input
                      type="radio"
                      name="restoreMode"
                      checked={restoreMode === 'replace'}
                      onChange={() => setRestoreMode('replace')}
                    />
                    Replace existing collections
                  </label>
                </div>

                <Button
                  variant={restoreMode === 'replace' ? 'destructive' : 'secondary'}
                  className="w-full"
                  disabled={!backupPreview}
                  onClick={() => setRestoreConfirmOpen(true)}
                >
                  <Upload className="h-4 w-4" />
                  Restore Backup ({restoreMode})
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={rulesConfirmOpen}
        onOpenChange={(open) => {
          setRulesConfirmOpen(open);
          if (!open) setSaveError('');
        }}
        title="Confirm Assessment Rules Update"
        description="You enabled recalculating all existing mark entries. Saving will update the calculation rules and recompute stored internal marks across the database."
        confirmLabel="Confirm & Save Changes"
        loading={saving}
        onConfirm={() => persistSettings(true)}
      >
        {saveError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {saveError}
          </div>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={restoreConfirmOpen}
        onOpenChange={setRestoreConfirmOpen}
        title="Confirm Database Restore"
        description={
          restoreMode === 'replace'
            ? 'Replace mode will overwrite existing students, subjects, semesters, academic years, and marks with the backup snapshot.'
            : 'Merge mode will upsert records from the backup file into your current database.'
        }
        confirmLabel={`Confirm ${restoreMode === 'replace' ? 'Replace' : 'Merge'} Restore`}
        variant={restoreMode === 'replace' ? 'destructive' : 'default'}
        loading={restoring}
        onConfirm={handleConfirmRestore}
      />
    </AppShell>
  );
}

