import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  await requireAdmin(PERMISSIONS.AUDIT_LOGS_VIEW);
  const db = await getDb();
  const logs = serializeDoc(
    await db.collection(COLLECTIONS.AUDIT_LOGS).find().sort({ createdAt: -1 }).limit(150).toArray()
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">Immutable Security &amp; Admin Audit Logs</h1>
        <p className="text-xs text-slate-500">
          Every role change, manual score adjustment, result finalization, and INR wallet adjustment is logged permanently.
        </p>
      </div>
      <div className="cm-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-3 py-3">Actor</th>
              <th className="px-3 py-3">Action</th>
              <th className="px-3 py-3">Entity</th>
              <th className="px-4 py-3">Mandatory Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((log) => (
              <tr key={log._id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 text-[11px] text-slate-500 whitespace-nowrap">
                  {new Date(log.createdAt).toLocaleString("en-IN")}
                </td>
                <td className="px-3 py-2.5">
                  <span className="font-extrabold text-[#071B2D]">@{log.actorUsername}</span>
                  <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold">
                    {log.actorRole}
                  </span>
                </td>
                <td className="px-3 py-2.5 font-mono text-[11px] font-bold text-[#009656]">
                  {log.action}
                </td>
                <td className="px-3 py-2.5 text-slate-600">
                  {log.entityType} {log.entityId ? `#${log.entityId.slice(-6)}` : ""}
                </td>
                <td className="px-4 py-2.5 text-slate-700">{log.reason || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
