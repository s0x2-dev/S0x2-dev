const ignored = new Set(['HTML', 'CSS', 'Makefile', 'Shell']);

function languages(repos) {
  const totals = new Map();
  for (const repo of repos) {
    for (const { size, node } of repo.languages.edges) {
      if (!size || ignored.has(node.name)) continue;
      const entry = totals.get(node.name) ?? { ...node, size: 0 };
      entry.size += size;
      totals.set(node.name, entry);
    }
  }
  const top = [...totals.values()].sort((a, b) => b.size - a.size).slice(0, 5);
  const sum = top.reduce((n, item) => n + item.size, 0);
  return top.map(({ name, color, size }) => ({ name, color, percent: 100 * size / sum }));
}

function streak(days, today) {
  let current = 0;
  let longest = 0;
  let start, end, recordStart, recordEnd;
  const dayMs = 86400000;
  for (const { date, contributionCount } of days) {
    if (!contributionCount || date > today) continue;
    if (Date.parse(date) - Date.parse(end) !== dayMs) {
      current = 0;
      start = date;
    }
    end = date;
    current++;
    if (current > longest) {
      longest = current;
      recordStart = start;
      recordEnd = end;
    }
  }
  // An unfinished day doesn't break yesterday's streak.
  const record = { longest, recordStart, recordEnd };
  if (!end || Date.parse(today) - Date.parse(end) > dayMs) return { current: 0, ...record };
  return { current, start, end, ...record };
}

const grades = [[0, 'B-'], [45, 'B'], [55, 'B+'], [65, 'A-'], [75, 'A'], [85, 'A+'], [95, 'S']];

function rank({ commits, prs, issues, reviews, stars, streak }) {
  const score = Math.round(
    Math.min(50, commits / 40) + Math.min(25, streak.current * 25 / 30) +
    Math.min(15, prs + issues / 2 + reviews) + Math.min(10, stars)
  );
  return { score, level: grades.findLast(([min]) => score >= min)[1] };
}

function summarize(user, today = new Date().toISOString().slice(0, 10)) {
  const repos = user.repositories.nodes;
  const activity = user.contributionsCollection;
  const calendar = activity.contributionCalendar;
  const days = calendar.weeks.flatMap(w => w.contributionDays)
    .filter(day => day.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  const stats = {
    login: user.login,
    stars: repos.reduce((sum, repo) => sum + repo.stargazerCount, 0),
    commits: activity.totalCommitContributions,
    reviews: activity.totalPullRequestReviewContributions,
    prs: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    contributed: user.repositoriesContributedTo.totalCount,
    total: calendar.totalContributions,
    days,
    streak: streak(days, today),
    languages: languages(repos),
  };
  return { ...stats, rank: rank(stats) };
}

module.exports = { summarize, streak, languages, grades };
