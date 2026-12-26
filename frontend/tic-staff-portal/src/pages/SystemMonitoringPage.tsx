import React from 'react';
import { CheckCircle2, Database, HardDrive, RefreshCw, Server } from 'lucide-react';
import { usePortal } from '../context/PortalContext';

export function SystemMonitoringPage() {
  const { systemHealth, triggerDemoBackup } = usePortal();
  const storagePct = Math.round((systemHealth.storageUsedGb / systemHealth.storageTotalGb) * 100);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C8A65D]">
            Super Admin Only
          </p>
          <h1 className="text-2xl font-bold text-[#0B1D35] mt-0.5">System Health & Backups</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Simulated infrastructure status snapshot. No live credentials, secrets, or server keys are displayed.
          </p>
        </div>
        <button
          type="button"
          onClick={triggerDemoBackup}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white hover:bg-[#0B1D35]"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Trigger Demo Backup
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-sm p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Backend API Service</span>
            <Server className="h-4 w-4 text-[#102C52]" />
          </div>
          <p className="text-lg font-bold text-emerald-700 inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-5 w-5" /> {systemHealth.apiStatus}
          </p>
          <p className="text-xs text-slate-500">Uptime: {systemHealth.uptime}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Database Engine</span>
            <Database className="h-4 w-4 text-[#102C52]" />
          </div>
          <p className="text-lg font-bold text-[#0B1D35]">{systemHealth.mongodbStatus}</p>
          <p className="text-xs text-slate-500">Backup status: {systemHealth.backupStatus}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Storage Capacity</span>
            <HardDrive className="h-4 w-4 text-[#102C52]" />
          </div>
          <p className="text-lg font-bold text-[#0B1D35] tabular-nums">
            {systemHealth.storageUsedGb} / {systemHealth.storageTotalGb} GB
          </p>
          <div className="w-full h-2 bg-slate-200 rounded-sm overflow-hidden">
            <div className="h-full bg-[#102C52]" style={{ width: `${storagePct}%` }} />
          </div>
          <p className="text-xs text-slate-500">
            Media usage: {systemHealth.mediaUsedGb} GB · {systemHealth.diskAlert}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-sm p-5 text-xs space-y-2">
        <h2 className="text-sm font-bold text-[#0B1D35]">Backup Log</h2>
        <p className="text-slate-600">
          Last completed backup: <strong className="text-slate-900 tabular-nums">{systemHealth.lastBackupTime}</strong>
        </p>
        <p className="text-slate-500">
          In production, connect this view to a protected server endpoint returning read-only telemetry.
        </p>
      </div>
    </div>
  );
}
