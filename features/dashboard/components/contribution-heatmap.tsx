"use client";

import { cn } from "@/lib/utils";
import type {
  ContributionCalendar,
  ContributionLevel,
} from "@/lib/github-contributions";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

const LEVEL_CLASS: Record<ContributionLevel, string> = {
  NONE: "bg-[#ebedf0] dark:bg-[#161b22]",
  FIRST_QUARTILE: "bg-[#9be9a8] dark:bg-[#0e4429]",
  SECOND_QUARTILE: "bg-[#40c463] dark:bg-[#006d32]",
  THIRD_QUARTILE: "bg-[#30a14e] dark:bg-[#26a641]",
  FOURTH_QUARTILE: "bg-[#216e39] dark:bg-[#39d353]",
};

const LEVEL_ORDER: ContributionLevel[] = [
  "NONE",
  "FIRST_QUARTILE",
  "SECOND_QUARTILE",
  "THIRD_QUARTILE",
  "FOURTH_QUARTILE",
];

const DAY_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""];

const MONTH_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});

const DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

async function fetchContributions(year: number | null) {
  const query = year ? `?year=${year}` : "";
  const response = await fetch(`/api/contributions${query}`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error ?? "Failed to load GitHub contributions");
  }

  return data as ContributionCalendar;
}

/** Labels a week column only when it opens a month GitHub hasn't labelled yet. */
function monthLabels(weeks: ContributionCalendar["weeks"]) {
  let previousMonth = -1;

  return weeks.map((week) => {
    const firstDay = new Date(`${week.firstDay}T00:00:00Z`);
    const month = firstDay.getUTCMonth();

    if (month === previousMonth) {
      return "";
    }

    previousMonth = month;
    // A month starting in the last days of a column has no room for its label.
    return firstDay.getUTCDate() > 24 ? "" : MONTH_FORMATTER.format(firstDay);
  });
}

export function ContributionHeatmap() {
  const [year, setYear] = useState<number | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["contributions", year],
    queryFn: () => fetchContributions(year),
  });

  if (isLoading) {
    return (
      <section className="rounded-2xl border bg-background p-5">
        <p className="text-sm text-muted-foreground">Loading contributions...</p>
      </section>
    );
  }

  if (error || !data) {
    return (
      <section className="rounded-2xl border bg-background p-5">
        <h3 className="font-medium">Contributions</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          {error instanceof Error
            ? error.message
            : "Failed to load GitHub contributions"}
        </p>
      </section>
    );
  }

  const labels = monthLabels(data.weeks);

  return (
    <section className="rounded-2xl border bg-background p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-medium">
          {data.totalContributions.toLocaleString()} contributions{" "}
          {data.year ? `in ${data.year}` : "in the last year"}
        </h3>
        <p className="text-xs text-muted-foreground">@{data.login}</p>
      </div>

      <div className="mt-4 flex gap-4">
        <div className="flex-1 overflow-x-auto">
          <div className="flex gap-0.75 pl-8 text-[10px] text-muted-foreground">
            {data.weeks.map((week, index) => (
              <div key={week.firstDay} className="w-2.75">
                <span className="whitespace-nowrap">{labels[index]}</span>
              </div>
            ))}
          </div>

          <div className="mt-1 flex gap-0.75">
            <div className="flex w-8 shrink-0 flex-col gap-0.75 text-[10px] text-muted-foreground">
              {DAY_LABELS.map((label, index) => (
                <div key={index} className="h-2.75 leading-2.75">
                  {label}
                </div>
              ))}
            </div>

            {data.weeks.map((week) => (
              <div key={week.firstDay} className="flex flex-col gap-0.75">
                {Array.from({ length: 7 }, (_, weekday) => {
                  const day = week.contributionDays.find(
                    (candidate) => candidate.weekday === weekday,
                  );

                  if (!day) {
                    return <div key={weekday} className="size-2.75" />;
                  }

                  return (
                    <div
                      key={day.date}
                      title={`${day.contributionCount} contributions on ${DATE_FORMATTER.format(
                        new Date(`${day.date}T00:00:00Z`),
                      )}`}
                      className={cn(
                        "size-2.75 rounded-xs",
                        LEVEL_CLASS[day.contributionLevel],
                      )}
                    />
                  );
                })}
              </div>
            ))}
          </div>

          <div className="mt-3 flex items-center gap-1 pl-8 text-[10px] text-muted-foreground">
            <span className="mr-1">Less</span>
            {LEVEL_ORDER.map((level) => (
              <div
                key={level}
                className={cn("size-2.75 rounded-xs", LEVEL_CLASS[level])}
              />
            ))}
            <span className="ml-1">More</span>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-1">
          {data.years.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setYear(option)}
              className={cn(
                "rounded-md px-3 py-1 text-xs text-muted-foreground hover:bg-muted",
                (data.year ?? data.years[0]) === option &&
                  "bg-primary text-primary-foreground hover:bg-primary",
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
