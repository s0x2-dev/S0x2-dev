const ignored_languages = new Set(['HTML', 'CSS', 'Makefile', 'Shell']);
const day_ms = 86_400_000;
const grades = [[0, 'B-'], [45, 'B'], [55, 'B+'], [65, 'A-'], [75, 'A'], [85, 'A+'], [95, 'S']];

function languages(repositories) {
    const totals = new Map();

    for (const repository of repositories) {
        for (const { size, node } of repository.languages.edges) {
            if (!size || ignored_languages.has(node.name)) {
                continue;
            }

            const entry = totals.get(node.name) ?? { ...node, size: 0 };
            entry.size += size;
            totals.set(node.name, entry);
        }
    }

    const sorted = [...totals.values()].sort((left, right) => {
        return right.size - left.size;
    });
    const top = sorted.slice(0, 5);
    const total_bytes = top.reduce((sum, language) => {
        return sum + language.size;
    }, 0);

    return top.map(({ name, color, size }) => {
        return { name, color, percent: 100 * size / total_bytes };
    });
}

function streak(days, today) {
    let current = 0;
    let start;
    let end;
    const record = { longest: 0, record_start: undefined, record_end: undefined };

    for (const { date, contributionCount: count } of days) {
        if (!count || date > today) {
            continue;
        }

        if (!end || Date.parse(date) - Date.parse(end) !== day_ms) {
            current = 0;
            start = date;
        }

        end = date;
        current++;

        if (current > record.longest) {
            record.longest = current;
            record.record_start = start;
            record.record_end = end;
        }
    }

    // Пока сегодняшний день не закончился, вчерашняя серия остаётся активной.
    if (!end || Date.parse(today) - Date.parse(end) > day_ms) {
        return { current: 0, ...record };
    }

    return { current, start, end, ...record };
}

function rank({ commits, prs, issues, reviews, stars, streak }) {
    const commit_points = Math.min(50, commits / 40);
    const streak_points = Math.min(25, streak.current * 25 / 30);
    const collaboration_points = Math.min(15, prs + issues / 2 + reviews);
    const star_points = Math.min(10, stars);
    const score = Math.round(commit_points + streak_points + collaboration_points + star_points);
    const [, level] = grades.findLast(([threshold]) => {
        return score >= threshold;
    });

    return { score, level };
}

function calendar_days(calendar, today) {
    const days = [];
    for (const week of calendar.weeks) {
        for (const day of week.contributionDays) {
            if (day.date <= today) {
                days.push(day);
            }
        }
    }

    return days.sort((left, right) => {
        return left.date.localeCompare(right.date);
    });
}

function summarize(user, today = new Date().toISOString().slice(0, 10)) {
    const repositories = user.repositories.nodes;
    const activity = user.contributionsCollection;
    const calendar = activity.contributionCalendar;
    const days = calendar_days(calendar, today);
    const stars = repositories.reduce((sum, repository) => {
        return sum + repository.stargazerCount;
    }, 0);

    const stats = {
        login: user.login,
        stars,
        commits: activity.totalCommitContributions,
        reviews: activity.totalPullRequestReviewContributions,
        prs: user.pullRequests.totalCount,
        issues: user.issues.totalCount,
        contributed: user.repositoriesContributedTo.totalCount,
        total: calendar.totalContributions,
        days,
        streak: streak(days, today),
        languages: languages(repositories),
    };

    return { ...stats, rank: rank(stats) };
}

module.exports = { summarize, streak, languages, grades, day_ms };
