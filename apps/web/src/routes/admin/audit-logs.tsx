import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Badge, Card } from '@nexcart/ui'
import { adminAuditLogsQueryOptions } from '../../features/admin/queries'

export const Route = createFileRoute('/admin/audit-logs')({
  head: () => ({
    meta: [{ title: 'Audit Logs | Admin | NexCart' }],
  }),
  component: AdminAuditLogsPage,
})

function AdminAuditLogsPage() {
  const { data: logs = [] } = useQuery(adminAuditLogsQueryOptions())

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Audit Logs</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Immutable trail of recent administrative and profile actions.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Actor</th>
                <th className="px-4 py-3 font-medium">Entity</th>
                <th className="px-4 py-3 font-medium">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-8 text-center text-zinc-500"
                  >
                    No audit events recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="font-mono text-xs">
                        {log.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {log.actorEmail ?? 'System'}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-600 dark:text-zinc-400">
                      {log.entityType}
                      {log.entityId ? ` (${log.entityId.slice(0, 8)}…)` : ''}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
