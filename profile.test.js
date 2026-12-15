const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { streak, languages, summarize } = require('./lib/stats');
const { render } = require('./lib/render');
const { github } = require('./lib/github');
const { parse_track, spotify } = require('./lib/spotify');

test('CLI writes the profile SVG without live API access', t => {
    const directory = mkdtempSync(path.join(tmpdir(), 'profile-test-'));
    t.after(() => {
        rmSync(directory, { recursive: true, force: true });
    });

    const output = path.join(directory, 'card.svg');
    const user = {
        login: 'test-profile',
        repositories: { nodes: [], pageInfo: { hasNextPage: false } },
        pullRequests: { totalCount: 0 },
        issues: { totalCount: 0 },
        repositoriesContributedTo: { totalCount: 0 },
        contributionsCollection: {
            totalCommitContributions: 0,
            totalPullRequestReviewContributions: 0,
            contributionCalendar: { weeks: [], totalContributions: 0 },
        },
    };
    const mock_api = `globalThis.fetch = async url => {
        if (url === 'https://api.github.com/graphql') {
            return Response.json({ data: { user: ${JSON.stringify(user)} } });
        }
        return new Response('<div class="not-play"></div>');
    };`;
    const preload = `data:text/javascript,${encodeURIComponent(mock_api)}`;
    execFileSync(process.execPath, ['--import', preload, 'generate-profile.js'], {
        cwd: __dirname,
        env: { ...process.env, GITHUB_TOKEN: 'test', PROFILE_OUTPUT: output },
    });

    const svg = readFileSync(output, 'utf8');
    assert.match(svg, /^<svg\b/);
    assert.match(svg, /test-profile · GitHub statistics/);
    assert.match(svg, /<\/svg>\s*$/);
});

function day(date, count = 1) {
    return { date, contributionCount: count };
}

test('streak spans New Year, skips an unfinished day and excludes future days', () => {
    const days = [day('2025-12-31'), day('2026-01-01'), day('2026-01-02', 0), day('2026-01-03')];
    assert.deepEqual(streak(days, '2026-01-02'), {
        current: 2, longest: 2, start: '2025-12-31', end: '2026-01-01',
        record_start: '2025-12-31', record_end: '2026-01-01',
    });
    assert.equal(streak(days, '2026-01-03').current, 1);
    assert.deepEqual(streak(days, '2026-01-05'), {
        current: 0, longest: 2, record_start: '2025-12-31', record_end: '2026-01-01',
    });
});

test('languages aggregate by bytes and exclude ignored files', () => {
    function repo(name, size) {
        return { languages: { edges: [{ node: { name }, size }] } };
    }

    const result = languages([repo('C', 1), repo('C', 2), repo('JS', 1), repo('CSS', 8)]);
    assert.deepEqual(result.map(item => {
        return item.percent;
    }), [75, 25]);
    assert.deepEqual(languages([]), []);
});

test('GitHub collects repositories across pages without replacing first-page activity', async t => {
    const original_token = process.env.GITHUB_TOKEN;
    t.after(() => {
        if (original_token === undefined) {
            delete process.env.GITHUB_TOKEN;
        } else {
            process.env.GITHUB_TOKEN = original_token;
        }
    });
    process.env.GITHUB_TOKEN = 'test';

    const cursors = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        const { first, after } = JSON.parse(options.body).variables;
        cursors.push(after);
        assert.ok(cursors.length <= 2);
        const repositories = {
            nodes: [{ stargazerCount: first ? 2 : 3, languages: { edges: [] } }],
            pageInfo: { hasNextPage: first, endCursor: first ? 'next' : null },
        };
        const user = { repositories };
        if (first) {
            user.login = 'test';
            user.pullRequests = user.issues = user.repositoriesContributedTo = { totalCount: 0 };
            user.contributionsCollection = {
                totalCommitContributions: 10,
                totalPullRequestReviewContributions: 0,
                contributionCalendar: { totalContributions: 10, weeks: [] },
            };
        }
        return Response.json({ data: { user } });
    });

    const stats = await github();
    assert.deepEqual(cursors, [null, 'next']);
    assert.equal(stats.stars, 5);
    assert.equal(stats.commits, 10);
});

test('Spotify picks the cover rather than the logo and normalizes padded JPEG data', () => {
    const player = '<text class="song">Track</text><img class="logo" src="data:image/png;base64,iVBORw=="/>';
    const cover = '<img src="data:image/png;base64, /9j/4AAQ\nSkZJRg==" width="300" class="cover"/>';
    assert.equal(parse_track(player + cover).art, 'data:image/jpeg;base64,/9j/4AAQSkZJRg==');
    assert.equal(parse_track(player).art, undefined);
    assert.equal(parse_track(player + '<img class="cover" src="data:image/png;base64,iVBORw=="/>').art,
        'data:image/png;base64,iVBORw==');
});

test('Spotify credits match the playing track and fall back to the widget', async t => {
    const entity = { title: 'Tokyo', artists: [{ name: 'zaichkou888' }, { name: 'IVOXYGEN' }, { name: 'HXPETRAIN' }] };
    t.mock.method(globalThis, 'fetch', async url => {
        if (url.includes('redirect=true')) {
            return new Response(null, { status: 302, headers: { location: 'spotify:track:60PRluW9xCpS4hmyhquvyA' } });
        }
        if (url.includes('/embed/track/')) {
            if (!entity.title) {
                return new Response(null, { status: 503 });
            }
            const data = { props: { pageProps: { state: { data: { entity } } } } };
            return new Response(`<script id="__NEXT_DATA__">${JSON.stringify(data)}</script>`);
        }
        return new Response('<div class="song">Tokyo</div><div class="artist">zaichkou888</div>');
    });
    assert.equal((await spotify()).artist, 'zaichkou888, IVOXYGEN, HXPETRAIN');
    entity.title = 'Next song';
    assert.equal((await spotify()).artist, 'zaichkou888');
    entity.title = null;
    assert.equal((await spotify()).artist, 'zaichkou888');
});

test('render activity, escaped track and views without counting restricted activity as commits', () => {
    const days = [day('2026-01-01', 5)];
    const stats = summarize({
        login: 'test', repositories: { nodes: [] }, pullRequests: { totalCount: 0 },
        issues: { totalCount: 0 }, repositoriesContributedTo: { totalCount: 1 },
        contributionsCollection: {
            totalCommitContributions: 2, restrictedContributionsCount: 3, totalPullRequestReviewContributions: 0,
            contributionCalendar: { totalContributions: 5, weeks: [{ contributionDays: days }] },
        },
    }, '2026-01-01');
    assert.equal(stats.commits, 2);
    const track = parse_track('<text class="song">A &amp; B</text><text class="artist">&lt;3</text>');
    const svg = render(stats, track, 1200);
    assert.match(svg, /A &amp; B/);
    assert.match(svg, /&lt;3/);
    assert.match(svg, /1\.2k/);
    assert.match(svg, /#279361/);
    assert.match(svg, /Jan 1, 2026 · 5 contributions/);
    assert.match(svg, /class="day record-day"/);
    assert.match(svg, /class="flame"/);
    assert.match(svg, />44 pts to B</);
    assert.doesNotMatch(svg, /Rank thresholds|rank-arc/);
    const preview = rank => {
        return render({ ...stats, rank });
    };
    assert.match(preview({ level: 'A+', score: 86 }), />9 pts to S</);
    assert.match(preview({ level: 'S', score: 95 }), />Top rank</);
    assert.match(svg, />Jan 1, 2026</);
    assert.doesNotMatch(svg, /Jan 1, 2026 – Jan 1, 2026/);
    assert.match(svg, /@media \(prefers-reduced-motion: no-preference\)/);
    assert.doesNotMatch(svg, /NaN|undefined/);
    assert.match(render(stats), /Not playing/);
});

test('calendar wave advances by week and leaves an inactive streak still', () => {
    const svg = render({
        login: 'test', stars: 0, commits: 0, prs: 0, issues: 0, contributed: 0, total: 0,
        days: [day('2026-01-04', 0), day('2026-01-11', 0)],
        languages: [{ name: 'C', percent: 100 }], rank: { level: 'B-', score: 0 },
        streak: { current: 0, longest: 0 },
    });
    assert.match(svg, /animation-delay:13ms/);
    assert.doesNotMatch(svg, /class="flame"/);
    assert.match(svg, /class="language" tabindex="0"/);
    assert.match(svg, /<path class="draw" d="M685 78 A34 34 0 0 1 685 146 A34 34/);
    assert.equal(svg.match(/class="draw"/g).length, 2);
    assert.equal(svg.match(/class="grow"/g).length, 2);
});
