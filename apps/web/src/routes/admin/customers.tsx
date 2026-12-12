import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { formatPrice } from '@nexcart/core/currency'
import { Badge, Card } from '@nexcart/ui'
import { adminCustomersQueryOptions } from '../../features/admin/queries'

export const Route = createFileRoute('/admin/customers')({
  head: () => ({
    meta: [{ title: 'Customers | Admin | NexCart' }],
  }),
  component: AdminCustomersPage,
})

function AdminCustomersPage() {
  const { data: customers = [] } = useQuery(adminCustomersQueryOptions())

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Customers</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Registered users, roles, and lifetime order volume.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Orders</th>
                <th className="px-4 py-3 font-medium">Lifetime Spend</th>
                <th className="px-4 py-3 font-medium">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {customers.map((customer) => (
                <tr key={customer.id}>
                  <td className="px-4 py-3 font-medium">{customer.name}</td>
                  <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                    {customer.email}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        customer.role === 'admin' ? 'success' : 'secondary'
                      }
                      className="capitalize"
                    >
                      {customer.role}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">{customer.orderCount}</td>
                  <td className="px-4 py-3 font-medium">
                    {formatPrice(customer.totalSpentCents)}
                  </td>
                  <td className="px-4 py-3 text-xs text-zinc-500">
                    {new Date(customer.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
