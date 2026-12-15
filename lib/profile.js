const { summarize } = require('./stats');
const { render } = require('./render');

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

async function github() {
  const { GITHUB_TOKEN: token, GITHUB_USERNAME: login = 'S0x2-dev' } = process.env;
  if (!token) throw new Error('GITHUB_TOKEN is required');
  const signal = AbortSignal.timeout(9500);
  let after = null;
  let user;
  do {
    const response = await fetch('https://api.github.com/graphql', {
      method: 'POST', signal,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables: { login, after, first: !after } }),
    });
    if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`);
    const { data, errors } = await response.json();
    if (errors?.length || !data?.user) throw new Error(errors?.[0]?.message || 'GitHub user not found');
    const { nodes, pageInfo } = data.user.repositories;
    if (user) user.repositories.nodes.push(...nodes);
    else user = data.user;
    after = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (after);
  return summarize(user);
}

function albumArt(svg) {
  const images = svg.match(/<img\b[^>]*>/gi) ?? [];
  const cover = images.find(tag => /\bclass=["']cover["']/i.test(tag));
  const source = cover ?? images.filter(tag => !/\bclass=["']logo["']/i.test(tag)).at(-1) ?? '';
  const match = source.match(/\bsrc=["']data:image\/(jpeg|jpg|png|webp);base64,([a-z0-9+/=\s]+)["']/i);
  if (!match) return undefined;

  // Spotify's widget sometimes labels JPEG bytes as PNG and pads the data URI.
  const bytes = match[2].replace(/\s/g, '');
  const type = bytes.startsWith('/9j/') ? 'jpeg' : match[1];
  return bytes ? `data:image/${type};base64,${bytes}` : undefined;
}

function parseTrack(svg) {
  if (/class="not-play"/.test(svg)) return null;
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  function field(name) {
    const raw = svg.match(new RegExp(`class="${name}"[^>]*>([\\s\\S]*?)</`))?.[1] || '';
    return raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]*>/g, '')
      .replace(/&(amp|lt|gt|quot|apos|#x[\da-fA-F]+|#\d+);/g, (_, key) =>
        entities[key] ?? String.fromCodePoint(Number(key.slice(1).replace(/^x/, '0x')))).trim();
  }
  const title = field('song');
  if (!title) return null;
  return { title, artist: field('artist'), art: albumArt(svg) };
}

async function withArtists(track, url, signal) {
  try {
    const redirect = await fetch(`${url}&redirect=true`, { redirect: 'manual', signal });
    const id = redirect.headers.get('location')?.match(/^spotify:track:([a-zA-Z0-9]{22})$/)?.[1];
    if (!id) return track;
    const response = await fetch(`https://open.spotify.com/embed/track/${id}`, { signal });
    if (!response.ok) return track;
    const html = await response.text();
    const data = html.match(/<script\b[^>]*\bid="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
    if (!data) return track;
    const entity = JSON.parse(data[1]).props?.pageProps?.state?.data?.entity;
    // Playback may change between the widget and redirect requests.
    if (entity?.title !== track.title || entity.artists?.[0]?.name !== track.artist) return track;
    const names = entity.artists.map(artist => artist.name).filter(Boolean);
    return { ...track, artist: names.join(', ') };
  } catch (error) {
    console.warn('Spotify artist list unavailable:', error.message);
    return track;
  }
}

async function spotify() {
  const id = process.env.SPOTIFY_USER_ID || '31leep2d5rpspzgszzi6glolhul4';
  try {
    const url = `https://spotify-github-profile.kittinanx.com/api/view?uid=${encodeURIComponent(id)}`;
    const signal = AbortSignal.timeout(6000);
    const response = await fetch(url, { signal });
    const track = response.ok ? parseTrack(await response.text()) : null;
    return track ? withArtists(track, url, signal) : null;
  } catch (error) {
    console.warn('Spotify unavailable:', error.message);
    return null;
  }
}

async function generate(views = null) {
  const [stats, track, count] = await Promise.all([github(), spotify(), views]);
  return render(stats, track, count);
}

module.exports = { generate, parseTrack, spotify };
