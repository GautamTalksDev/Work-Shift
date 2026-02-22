"use client";

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { EventCategoryCount } from "@/lib/overview-types";

interface BreakdownChartProps {
  categoryCounts: EventCategoryCount[];
}

export function BreakdownChart({ categoryCounts }: BreakdownChartProps) {
  const data = categoryCounts.length
    ? categoryCounts
    : [{ name: "No data", value: 1, fill: "hsl(var(--muted))" }];

  return (
    <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden">
      <CardHeader>
        <CardTitle className="text-base">Breakdown by type</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                paddingAngle={2}
                dataKey="value"
                nameKey="name"
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                }}
                formatter={(value: number | undefined, name: string | undefined) => [value ?? 0, name ?? ""]}
              />
              <Legend
                wrapperStyle={{ fontSize: "12px" }}
                formatter={(value) => value}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
