
"use client";

import { ArchiveReport } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Archive, Copy, AlertCircle, PlusCircle } from "lucide-react";

interface ArchivalReportProps {
  report: ArchiveReport;
}

export function ArchivalReport({ report }: ArchivalReportProps) {
  const stats = [
    { label: "Total Archived", value: report.totalItems, icon: Archive, color: "text-primary" },
    { label: "Newly Added", value: report.newItems, icon: PlusCircle, color: "text-accent" },
    { label: "Duplicates Identified", value: report.duplicates, icon: Copy, color: "text-yellow-400" },
    { label: "Failed Items", value: report.failedItems, icon: AlertCircle, color: "text-red-400" },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {stats.map((stat) => (
        <Card key={stat.label} className="bg-card/40 border-primary/10 overflow-hidden relative">
          <div className={`absolute top-0 right-0 p-4 opacity-10`}>
            <stat.icon className="w-12 h-12" />
          </div>
          <CardHeader className="p-4 pb-0">
            <span className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground">{stat.label}</span>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            <div className={`text-2xl font-headline font-bold ${stat.color}`}>
              {stat.value.toLocaleString()}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
