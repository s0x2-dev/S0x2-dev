const default_user_id = '31leep2d5rpspzgszzi6glolhul4';
const spotify_timeout_ms = 6000;
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decode_entity(match, key) {
    if (entities[key]) {
        return entities[key];
    }

    const code = key.slice(1).replace(/^x/, '0x');
    return String.fromCodePoint(Number(code));
}

function widget_field(svg, name) {
    const pattern = new RegExp(`class="${name}"[^>]*>([\\s\\S]*?)</`);
    const raw = svg.match(pattern)?.[1] || '';
    return raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]*>/g, '').replace(/&(amp|lt|gt|quot|apos|#x[\da-fA-F]+|#\d+);/g, decode_entity).trim();
}

function album_art(svg) {
    const images = svg.match(/<img\b[^>]*>/gi) ?? [];
    const cover = images.find(tag => {
        return /\bclass=["']cover["']/i.test(tag);
    });
    const source = cover ?? images.findLast(tag => {
        return !/\bclass=["']logo["']/i.test(tag);
    });
    const match = source?.match(/\bsrc=["']data:image\/(jpeg|jpg|png|webp);base64,([a-z0-9+/=\s]+)["']/i);
    if (!match) {
        return undefined;
    }

    // Виджет иногда помечает JPEG как PNG и добавляет пробелы в Base64.
    const bytes = match[2].replace(/\s/g, '');
    const type = bytes.startsWith('/9j/') ? 'jpeg' : match[1];
    return bytes ? `data:image/${type};base64,${bytes}` : undefined;
}

function parse_track(svg) {
    if (/class="not-play"/.test(svg)) {
        return null;
    }

    const title = widget_field(svg, 'song');
    if (!title) {
        return null;
    }

    return { title, artist: widget_field(svg, 'artist'), art: album_art(svg) };
}

async function fetch_track_details(widget_url, signal) {
    const redirect = await fetch(`${widget_url}&redirect=true`, { redirect: 'manual', signal });
    const location = redirect.headers.get('location');
    const track_id = location?.match(/^spotify:track:([a-zA-Z0-9]{22})$/)?.[1];
    if (!track_id) {
        return null;
    }

    const response = await fetch(`https://open.spotify.com/embed/track/${track_id}`, { signal });
    if (!response.ok) {
        return null;
    }

    const html = await response.text();
    const data = html.match(/<script\b[^>]*\bid="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
    if (!data) {
        return null;
    }

    return JSON.parse(data[1]).props?.pageProps?.state?.data?.entity;
}

async function with_artists(track, widget_url, signal) {
    try {
        const details = await fetch_track_details(widget_url, signal);
        // Между запросами плеер мог переключиться на другой трек.
        if (details?.title !== track.title || details.artists?.[0]?.name !== track.artist) {
            return track;
        }

        const names = details.artists.map(artist => {
            return artist.name;
        });
        return { ...track, artist: names.filter(Boolean).join(', ') };
    } catch (error) {
        console.warn('Spotify artist list unavailable:', error.message);
        return track;
    }
}

async function spotify() {
    const user_id = process.env.SPOTIFY_USER_ID || default_user_id;
    const url = `https://spotify-github-profile.kittinanx.com/api/view?uid=${encodeURIComponent(user_id)}`;
    const signal = AbortSignal.timeout(spotify_timeout_ms);

    try {
        const response = await fetch(url, { signal });
        const track = response.ok ? parse_track(await response.text()) : null;
        return track ? with_artists(track, url, signal) : null;
    } catch (error) {
        console.warn('Spotify unavailable:', error.message);
        return null;
    }
}

module.exports = { spotify, parse_track };
