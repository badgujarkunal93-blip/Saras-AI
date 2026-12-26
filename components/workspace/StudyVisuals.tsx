'use client';

import dynamic from 'next/dynamic';
import { useReducedMotion } from 'motion/react';
import { CheckCircle2 } from 'lucide-react';
import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';

const Lottie = dynamic(() => import('lottie-react').then((m) => m.Lottie), {
  ssr: false,
});

export function SuccessMark() {
  const reduced = useReducedMotion();
  return (
    <span aria-hidden className="inline-block h-9 w-9">
      {reduced ? (
        <CheckCircle2 />
      ) : (
        <Lottie src="/lab-success.json" loop={false} autoplay />
      )}
    </span>
  );
}

type Point = { label: string; value: number; actual?: number | null };
export function StudyChart({
  data,
  label,
  compare = false,
}: {
  data: Point[];
  label: string;
  compare?: boolean;
}) {
  return (
    <figure aria-label={label} className="min-w-0">
      <div aria-hidden className="h-44">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            accessibilityLayer={false}
            margin={{ top: 12, right: 8, left: 0, bottom: 0 }}
          >
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted)', fontSize: 12 }}
            />
            <YAxis
              width={34}
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted)', fontSize: 12 }}
            />
            <ReferenceLine y={0} stroke="var(--muted)" />
            <Tooltip
              cursor={{ fill: '#9373ef15' }}
              contentStyle={{ background: 'var(--surface)', borderRadius: 12 }}
            />
            <Bar
              dataKey="value"
              name={compare ? 'Expected' : label}
              fill="#9573ef"
              radius={5}
              maxBarSize={44}
              isAnimationActive={false}
            />
            {compare && (
              <Bar
                dataKey="actual"
                name="Returned"
                fill="#30ae8c"
                radius={5}
                maxBarSize={44}
                isAnimationActive={false}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {compare && (
        <figcaption className="flex gap-4 text-xs">
          <span>
            <b className="text-[#9573ef]">●</b> Expected
          </span>
          <span>
            <b className="text-[#30ae8c]">●</b> Returned
          </span>
        </figcaption>
      )}
      <ul className="sr-only">
        {data.map((d) => (
          <li key={d.label}>
            {d.label} · {d.value}
            {compare && ' expected, returned ' + (d.actual ?? 'no number')}
          </li>
        ))}
      </ul>
    </figure>
  );
}
