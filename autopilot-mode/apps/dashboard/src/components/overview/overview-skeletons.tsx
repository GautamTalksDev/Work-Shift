"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-muted", className)}
      aria-hidden
    />
  );
}

export function KPICardsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
      {Array.from({ length: 8 }).map((_, i) => (
        <Card key={i} className="border-border/80 bg-card/80 overflow-hidden">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-6 w-12" />
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <Skeleton className="h-8 w-12" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function DevicePreviewSkeleton() {
  return (
    <Card className="border-border/80 bg-card/80 overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex gap-2">
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-9 w-20" />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex justify-center rounded-xl border border-border/80 bg-muted/20 p-8">
          <Skeleton className="h-64 w-full max-w-md rounded-lg" />
        </div>
      </CardContent>
    </Card>
  );
}

export function ChartsSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="border-border/80 bg-card/80 overflow-hidden">
        <CardHeader>
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
      <Card className="border-border/80 bg-card/80 overflow-hidden">
        <CardHeader>
          <Skeleton className="h-5 w-32" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-64 w-full rounded-full max-w-[240px] mx-auto" />
        </CardContent>
      </Card>
    </div>
  );
}

export function RecentActivitySkeleton() {
  return (
    <Card className="border-border/80 bg-card/80 overflow-hidden">
      <CardHeader>
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-8 w-48 mt-2" />
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <li key={i} className="flex gap-3">
              <Skeleton className="h-4 w-4 shrink-0 rounded" />
              <div className="flex-1 space-y-1">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export function OverviewPageSkeleton() {
  return (
    <div className="p-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Skeleton className="h-8 w-48" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-8 w-24" />
        </div>
      </div>
      <KPICardsSkeleton />
      <DevicePreviewSkeleton />
      <ChartsSkeleton />
      <RecentActivitySkeleton />
    </div>
  );
}
