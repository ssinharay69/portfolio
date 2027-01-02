import 'server-only';
import type { PipelineStage } from 'mongoose';
import { connection } from 'next/server';
import { connectDB } from '@/lib/db/connect';
import { Visit } from '@/lib/db/models';

export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];
/** Days are counted in the site owner's time zone, so "today" matches yours. */
export const TZ = 'Asia/Kolkata';

type Count = { key: string; n: number };
export type Analytics = {
  range: Range;
  total: number;
  previous: number; // the same number of days before, for comparison
  days: Count[]; // every day in the range, oldest first, zeros included
  pages: Count[];
  referrers: Count[]; // key "" = direct / unknown
  devices: Count[];
};

const dayKey = (d: Date) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);

/**
 * One aggregation pipeline for the whole dashboard: $match the range, then $facet runs the
 * total and the four breakdowns side by side over the same matched visits.
 */
export async function loadAnalytics(range: Range): Promise<Analytics> {
  await connection();
  await connectDB();
  const now = Date.now();
  const since = new Date(now - range * 86_400_000);
  const before = new Date(now - 2 * range * 86_400_000);
  const top = (field: string, limit: number): PipelineStage.FacetPipelineStage[] => [
    { $group: { _id: { $ifNull: [field, ''] }, n: { $sum: 1 } } },
    { $sort: { n: -1 as const, _id: 1 as const } },
    { $limit: limit },
    { $project: { _id: 0, key: '$_id', n: 1 } },
  ];

  const [r] = await Visit.aggregate<{
    total: { n: number }[];
    days: Count[];
    pages: Count[];
    referrers: Count[];
    devices: Count[];
  }>([
    { $match: { at: { $gte: since } } },
    {
      $facet: {
        total: [{ $count: 'n' }],
        days: [
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$at', timezone: TZ } },
              n: { $sum: 1 },
            },
          },
          { $project: { _id: 0, key: '$_id', n: 1 } },
        ],
        pages: top('$path', 8),
        referrers: top('$referrer', 8),
        devices: top('$device', 4),
      },
    },
  ]);
  const previous = await Visit.countDocuments({ at: { $gte: before, $lt: since } });

  // fill in the days with no visits, so the chart's x-axis is even
  const byDay = new Map(r.days.map((d) => [d.key, d.n]));
  const days: Count[] = [];
  for (let i = range - 1; i >= 0; i--) {
    const key = dayKey(new Date(now - i * 86_400_000));
    days.push({ key, n: byDay.get(key) ?? 0 });
  }
  return {
    range,
    total: r.total[0]?.n ?? 0,
    previous,
    days,
    pages: r.pages,
    referrers: r.referrers,
    devices: r.devices,
  };
}
