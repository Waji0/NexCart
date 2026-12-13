import { useMemo } from 'react'
import { barY, defineChart } from '@tanstack/charts'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { tooltip } from '@tanstack/charts/tooltip'
import { Chart } from '@tanstack/react-charts'

export interface DailyRevenuePoint {
  dateLabel: string
  revenueCents: number
  orders: number
}

interface ChartRow {
  id: string
  dateLabel: string
  revenueDollars: number
  revenueCents: number
  orders: number
}

export function RevenueChart({ data }: { data: DailyRevenuePoint[] }) {
  const rows = useMemo<readonly ChartRow[]>(
    () =>
      data.map((d) => ({
        id: d.dateLabel,
        dateLabel: d.dateLabel,
        revenueDollars: Number((d.revenueCents / 100).toFixed(2)),
        revenueCents: d.revenueCents,
        orders: d.orders,
      })),
    [data],
  )

  const definition = useMemo(
    () =>
      defineChart({
        marks: [
          barY(rows, {
            x: 'dateLabel',
            y: 'revenueDollars',
            fill: '#10b981',
            radius: 4,
          }),
        ],
        scales: {
          x: {
            scale: () => scaleBand<string>().padding(0.32),
          },
          y: {
            scale: scaleLinear,
            nice: true,
            grid: true,
            axis: {
              label: 'Revenue (USD)',
              tickFormat: (value: number) => `$${value.toLocaleString()}`,
            },
          },
        },
        svgAnimation: true,
        tooltip,
      }),
    [rows],
  )

  if (rows.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center text-sm text-zinc-500">
        No revenue data available yet.
      </div>
    )
  }

  return (
    <div className="w-full text-zinc-700 dark:text-zinc-300">
      <Chart
        definition={definition}
        height={220}
        ariaLabel="7-Day Revenue Trend"
        ariaDescription="Daily gross sales from completed and active orders over the last 7 days."
      />
    </div>
  )
}
