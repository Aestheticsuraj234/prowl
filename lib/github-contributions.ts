export type ContributionLevel =
  | "NONE"
  | "FIRST_QUARTILE"
  | "SECOND_QUARTILE"
  | "THIRD_QUARTILE"
  | "FOURTH_QUARTILE";

export type ContributionDay = {
  date: string;
  weekday: number;
  contributionCount: number;
  contributionLevel: ContributionLevel;
};

export type ContributionWeek = {
  firstDay: string;
  contributionDays: ContributionDay[];
};

export type ContributionCalendar = {
  login: string;
  year: number | null;
  years: number[];
  totalContributions: number;
  weeks: ContributionWeek[];
};

const CALENDAR_QUERY = `
  query Contributions($from: DateTime, $to: DateTime) {
    viewer {
      login
      contributionsCollection(from: $from, to: $to) {
        contributionYears
        contributionCalendar {
          totalContributions
          weeks {
            firstDay
            contributionDays {
              date
              weekday
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

export async function fetchContributionCalendar(
  accessToken: string,
  year?: number,
): Promise<ContributionCalendar> {
  // Omitting the range makes GitHub return its rolling "last year" calendar.
  const variables = year
    ? {
        from: new Date(Date.UTC(year, 0, 1)).toISOString(),
        to: new Date(Date.UTC(year, 11, 31, 23, 59, 59)).toISOString(),
      }
    : { from: null, to: null };

  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: CALENDAR_QUERY, variables }),
    cache: "no-store",
  });

  const result = await response.json();

  if (result.errors?.length) {
    throw new Error(result.errors[0].message);
  }

  if (!result.data?.viewer) {
    throw new Error(`GitHub GraphQL request failed (${response.status})`);
  }

  const { login, contributionsCollection } = result.data.viewer;
  const { totalContributions, weeks } =
    contributionsCollection.contributionCalendar;

  return {
    login,
    year: year ?? null,
    years: contributionsCollection.contributionYears,
    totalContributions,
    weeks,
  };
}
