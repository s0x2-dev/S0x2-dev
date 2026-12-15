const test = require('node:test');
const assert = require('node:assert/strict');
const { streak, languages, summarize } = require('./lib/stats');
const { render } = require('./lib/render');
const { parseTrack } = require('./lib/profile');

const day = (date, contributionCount = 1) => ({ date, contributionCount });

test('streak spans New Year, skips an unfinished day and excludes future days', () => {
  const days = [day('2025-12-31'), day('2026-01-01'), day('2026-01-02', 0), day('2026-01-03')];
  assert.deepEqual(streak(days, '2026-01-02'), {
    current: 2, longest: 2, start: '2025-12-31', end: '2026-01-01',
    recordStart: '2025-12-31', recordEnd: '2026-01-01',
  });
  assert.equal(streak(days, '2026-01-03').current, 1);
  assert.deepEqual(streak(days, '2026-01-05'), {
    current: 0, longest: 2, recordStart: '2025-12-31', recordEnd: '2026-01-01',
  });
});

test('languages aggregate by bytes and exclude ignored files', () => {
  const repo = (name, size) => ({ languages: { edges: [{ node: { name }, size }] } });
  const result = languages([repo('C', 1), repo('C', 2), repo('JS', 1), repo('CSS', 8)]);
  assert.deepEqual(result.map(item => item.percent), [75, 25]);
  assert.deepEqual(languages([]), []);
});

test('Spotify picks the cover rather than the logo and normalizes padded JPEG data', () => {
  const player = '<text class="song">Track</text><img class="logo" src="data:image/png;base64,iVBORw=="/>';
  const cover = '<img src="data:image/png;base64, /9j/4AAQ\nSkZJRg==" width="300" class="cover"/>';
  assert.equal(parseTrack(player + cover).art, 'data:image/jpeg;base64,/9j/4AAQSkZJRg==');
  assert.equal(parseTrack(player).art, undefined);
  assert.equal(parseTrack(player + '<img class="cover" src="data:image/png;base64,iVBORw=="/>').art,
    'data:image/png;base64,iVBORw==');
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
  const track = parseTrack('<text class="song">A &amp; B</text><text class="artist">&lt;3</text>');
  const svg = render(stats, track, 1200);
  assert.match(svg, /A &amp; B/);
  assert.match(svg, /&lt;3/);
  assert.match(svg, /1\.2k/);
  assert.match(svg, /#279361/);
  assert.match(svg, /Jan 1, 2026 · 5 contributions/);
  assert.match(svg, /class="day record-day"/);
  assert.doesNotMatch(svg, /NaN|undefined/);
  assert.match(render(stats), /Not playing/);
});
