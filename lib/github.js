const { summarize } = require('./stats');

const github_timeout_ms = 9500;
const query = `query Profile($login: String!, $after: String, $first: Boolean!) {
    user(login: $login) {
        login
        repositories(first: 100, after: $after, ownerAffiliations: OWNER) {
            pageInfo { hasNextPage endCursor }
            nodes {
                stargazerCount
                languages(first: 100, orderBy: {field: SIZE, direction: DESC}) {
                    edges { size node { name color } }
                }
            }
        }
        contributionsCollection @include(if: $first) {
            totalCommitContributions
            totalPullRequestReviewContributions
            contributionCalendar {
                totalContributions
                weeks { contributionDays { date contributionCount } }
            }
        }
        pullRequests(first: 1) @include(if: $first) { totalCount }
        issues(first: 1) @include(if: $first) { totalCount }
        repositoriesContributedTo(first: 1, contributionTypes: [COMMIT, PULL_REQUEST, REPOSITORY, PULL_REQUEST_REVIEW]) @include(if: $first) { totalCount }
    }
}`;

async function fetch_page(login, token, after, signal) {
    const variables = { login, after, first: !after };
    const response = await fetch('https://api.github.com/graphql', {
        method: 'POST',
        signal,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables }),
    });

    if (!response.ok) {
        throw new Error(`GitHub HTTP ${response.status}`);
    }

    const { data, errors } = await response.json();
    if (errors?.length || !data?.user) {
        throw new Error(errors?.[0]?.message || 'GitHub user not found');
    }

    return data.user;
}

async function github() {
    const { GITHUB_TOKEN: token, GITHUB_USERNAME: login = 'S0x2-dev' } = process.env;
    if (!token) {
        throw new Error('GITHUB_TOKEN is required');
    }

    const signal = AbortSignal.timeout(github_timeout_ms);
    const user = await fetch_page(login, token, null, signal);
    let page_info = user.repositories.pageInfo;

    while (page_info.hasNextPage) {
        const page = await fetch_page(login, token, page_info.endCursor, signal);
        user.repositories.nodes.push(...page.repositories.nodes);
        page_info = page.repositories.pageInfo;
    }

    return summarize(user);
}

module.exports = { github };
