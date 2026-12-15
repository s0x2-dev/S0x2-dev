const { readFileSync } = require('node:fs');
const path = require('node:path');
const { grades, day_ms } = require('./stats');
const { colors, paths } = require('./theme');

const styles = readFileSync(path.join(__dirname, 'card.css'), 'utf8').trim();

const { accent, muted, primary, track } = colors;

function xml(value) {
    return String(value).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function icon(name, x, y, size = 15, color = muted) {
    return `<path transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})"
    d="${paths[name]}" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function text(x, y, value, size = 12, color = muted, weight = 400, anchor = 'start') {
    return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}">${xml(value)}</text>`;
}

function center(x, y, ...args) {
    return `<g transform="translate(${x} ${y})">${text(0, 0, ...args, 'middle')}</g>`;
}

function compact(n) {
    return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : n;
}

function date(iso) {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function heading(name, x, y, label) {
    return icon(name, x, y - 6, 16, accent) + text(x + 15, y, label, 15, accent, 600);
}

function rank_preview({ score }) {
    const next = grades.find(([min]) => {
        return min > score;
    });
    const hint = next ? `${next[0] - score} pts to ${next[1]}` : 'Top rank';
    return `<g class="rank-preview">
    ${center(408, 129, `${score} / 100`, 11, muted, 400)}
    ${center(408, 172, hint, 12, accent, 600)}
  </g>`;
}

function statistics(stats) {
    const rows = [
        ['star', 'Total Stars Earned:', stats.stars],
        ['commit', 'Total Commits (last year):', stats.commits],
        ['pr', 'Total PRs:', stats.prs],
        ['issue', 'Total Issues:', stats.issues],
        ['book', 'Contributed to (last year):', stats.contributed],
    ];
    return heading('github', 38, 44, `${stats.login}'s GitHub Stats`) + rows.map(([name, label, value], i) => {
        const y = 76 + i * 24;
        return icon(name, 38, y - 5) + text(53, y, label) + text(260, y, compact(value), 12, primary, 600);
    }).join('\n') + `
    <g class="rank" tabindex="0" aria-label="Rank ${stats.rank.level}, ${stats.rank.score} out of 100">
    <circle cx="408" cy="112" r="37.5" fill="transparent" stroke="${track}" stroke-width="5"/>
    <circle class="draw" cx="408" cy="112" r="37.5" fill="none" stroke="${accent}" stroke-width="5" pathLength="100"
      stroke-dasharray="${stats.rank.score} 100" transform="rotate(-90 408 112)" stroke-linecap="round"/>
    <g class="rank-label">${center(408, 118, stats.rank.level, 18, primary, 700)}</g>
    ${rank_preview(stats.rank)}
    </g>`;
}

// Отдельные дуги позволяют выбрать даже узкий сектор без пересечения с соседними.
function language_arc(start, end) {
    const point = percent => {
        const angle = percent * Math.PI / 50;
        return `${685 + 34 * Math.sin(angle)} ${112 - 34 * Math.cos(angle)}`;
    };
    // Одна SVG-дуга с совпадающими концами не рисует полный круг.
    return `M${point(start)} A34 34 0 0 1 ${point((start + end) / 2)} A34 34 0 0 1 ${point(end)}`;
}

function language_chart(items) {
    const title = heading('code', 504, 44, 'Most Used Languages');
    if (!items.length) {
        return title + text(502, 112, 'No language data');
    }

    let offset = 0;
    const rows = items.map(({ name, color, percent }, i) => {
        const fill = /^#[a-f0-9]{6}$/i.test(color) ? color : muted;
        const y = 66 + i * 27.5;
        const width = 108 * percent / items[0].percent;
        const start = offset;
        offset += percent;
        return `<g class="language" tabindex="0">
      <rect x="499" y="${y - 10}" width="130" height="26" fill="transparent"/>
      <circle cx="506" cy="${y}" r="4" fill="${fill}"/>
      ${text(517, y + 4, name.length > 12 ? name.slice(0, 11) + '…' : name, 11, primary)}
      ${text(625, y + 4, `${percent.toFixed(1)}%`, 11, muted, 400, 'end')}
      <rect x="517" y="${y + 9}" width="108" height="4" rx="2" fill="${track}"/>
      <rect class="grow" style="animation-delay:${i * 70}ms" x="517" y="${y + 9}" width="${width.toFixed(2)}" height="4" rx="2" fill="${fill}"/>
      <path class="draw" d="${language_arc(start, offset)}" style="animation-delay:${Math.round(start * 5)}ms"
        fill="none" stroke="${fill}" stroke-width="10" pathLength="100" stroke-dasharray="100 100"/>
      <g class="detail">${center(685, 116, `${percent.toFixed(1)}%`, 13, primary, 600)}</g>
    </g>`;
    }).join('\n');
    return `${title}<g class="languages">${rows}</g>`;
}

function heatmap(days, streak) {
    if (!days.length) {
        return center(380, 325, 'No activity data', 14, muted, 400);
    }

    const first = new Date(days[0].date);
    const sunday = first.getTime() - first.getUTCDay() * day_ms;
    function week(iso) {
        return Math.floor((Date.parse(iso) - sunday) / (7 * day_ms));
    }

    const columns = week(days.at(-1).date) + 1;
    const pitch = 666 / Math.max(53, columns);
    const cells = days.map(({ date: iso, contributionCount: count }) => {
        const day = new Date(iso);
        const column = week(iso);
        const x = Math.round(63 + column * pitch);
        const y = 283 + day.getUTCDay() * 13;
        const level = Math.min(4, Math.ceil(Math.log2(count + 1)));
        const record = iso >= streak.record_start && iso <= streak.record_end;
        const label = `${date(iso)}, ${day.getUTCFullYear()} · ${count} contribution${count === 1 ? '' : 's'}`;
        const month = day.getUTCDate() === 1 && column < columns - 1 ? text(x, 275, date(iso).split(' ')[0], 10) : '';
        return `${month}<g class="day${record ? ' record-day' : ''}" tabindex="0" aria-label="${label}">
      <path d="M${x - 1.5} ${y - 1.5}h13v13h-13Z" fill="transparent"/>
      <rect style="animation-delay:${column * 13 + day.getUTCDay() * 12}ms" x="${x}" y="${y}" width="10" height="10" rx="2" fill="${colors.activity[level]}"/>
      <g class="detail">${text(728, 247, label, 13, primary, 600, 'end')}</g>
    </g>`;
    });
    return `<g class="calendar">${text(32, 305, 'Mon', 10)}${text(32, 331, 'Wed', 10)}${text(32, 357, 'Fri', 10)}
    ${cells.join('\n')}</g>`;
}

function range(start, end) {
    if (!start) {
        return '—';
    }

    return start === end ? date(start) : `${date(start)} – ${date(end)}`;
}

function activity({ streak, days, total }) {
    const progress = streak.longest ? streak.current / streak.longest : 0;
    const active = days.filter(day => {
        return day.contributionCount > 0;
    }).length;
    function full_date(iso) {
        return `${date(iso)}, ${iso.slice(0, 4)}`;
    }

    const record_dates = [...new Set([streak.record_start, streak.record_end])].filter(Boolean).map(full_date).join(' – ');
    return `${heading('calendar', 38, 248, 'Contributions & Activity')}

    <path d="M259 390v120m242-120v120M16 521h728" stroke="${colors.divider}"/>
    ${center(137, 437, total.toLocaleString('en-US'), 32, primary, 700)}
    ${center(137, 467, 'Total Contributions', 16, accent, 600)}
    ${center(137, 490, `${active} active days`, 12, muted, 400)}
    <path d="M365 399a34 34 0 1 0 30 0" stroke="${accent}" stroke-width="5" stroke-linecap="round" fill="none"/>
    <g class="${streak.current ? 'flame' : ''}">${icon('fire', 380, 395, 20, accent)}</g>
    ${center(380, 439, streak.current, 26, primary, 700)}
    ${center(380, 490, 'Current Streak', 17, accent, 700)}
    ${center(380, 509, streak.current ? range(streak.start, streak.end) : 'No active streak', 12, muted, 400)}
    <g class="record" tabindex="0" aria-label="Highlight longest streak">
      <rect x="510" y="383" width="224" height="135" fill="transparent"/>
      ${record_dates ? `<g class="detail">${text(728, 247, record_dates, 13, accent, 600, 'end')}</g>` : ''}
      ${icon('cup', 588, 415, 25, accent)}${center(629, 425, streak.longest, 29, primary, 700)}
      ${center(622, 451, 'Longest Streak', 16, accent, 600)}
      ${center(622, 471, range(streak.record_start, streak.record_end), 12, muted, 400)}
      <rect x="542" y="483" width="160" height="5" rx="2.5" fill="${colors.progress}"/>
      <rect class="grow" x="542" y="483" width="${(160 * progress).toFixed(1)}" height="5" rx="2.5" fill="${accent}"/>
      ${center(622, 506, streak.longest ? `${Math.round(progress * 100)}% of record` : 'No record yet', 11, muted, 400)}
    </g>
    ${heatmap(days, streak)}
    <g class="period">${text(728, 247, 'Last 12 months', 12, muted, 400, 'end')}</g>`;
}

function footer(song, views) {
    const bars = [12, 19, 10, 21, 14].map((h, i) => {
        return `<rect x="${398 + 7 * i}" y="${423 - h}" width="3.5" height="${h}" rx="1.75" style="animation-delay:-${i * 0.37}s"/>`;
    }).join('');
    return `<defs>
      <clipPath id="cover"><rect x="32" y="385" width="47" height="47" rx="7"/></clipPath>
      <clipPath id="metadata"><rect x="90" y="382" width="290" height="54"/></clipPath>
    </defs>
    <g clip-path="url(#cover)">
      <rect x="32" y="385" width="47" height="47" fill="${track}"/>
      ${song?.art ? `<image href="${song.art}" x="32" y="385" width="47" height="47" preserveAspectRatio="xMidYMid slice"/>` : icon('music', 55, 409, 24, accent)}
    </g>
    <g class="metadata" clip-path="url(#metadata)">
      ${text(90, 403, song?.title || 'Spotify', 13, primary, 700)}
      ${text(90, 420, song?.artist || (song ? 'Spotify' : 'Not playing'), 11)}
    </g>
    ${song ? `<g class="eq" fill="${accent}">${bars}</g>` : ''}
    <rect x="535" y="392" width="193" height="34" rx="5" fill="${colors.background}"/>
    <path d="M540 392h123v34H540q-5 0-5-5v-24q0-5 5-5" fill="${accent}"/>
    ${center(599, 414, 'Profile Views', 14, colors.background, 600)}
    ${center(695, 414, views == null ? '—' : compact(views), 14, primary, 700)}`;
}

function render(stats, song = null, views = null) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="1017" viewBox="0 0 760 604" role="group"
  style="--accent: ${accent}" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif">
  <title>${xml(stats.login)} · GitHub statistics</title>
  <desc>Activity and streaks over the last 12 months. Language shares among the top five. Rank is a custom score.</desc>
  <defs>
    <style>
${styles}
    </style>
  </defs>
  <rect width="760" height="604" fill="${colors.background}"/>
  <g fill="${colors.card}" stroke="${colors.track}">
    <rect x="16" y="16" width="454" height="188" rx="9"/>
    <rect x="482" y="16" width="262" height="188" rx="9"/>
    <rect x="16" y="220" width="728" height="368" rx="9"/>
  </g>
  ${statistics(stats)}
  ${language_chart(stats.languages)}
  ${activity(stats)}
  <g transform="translate(0 148)">${footer(song, views)}</g>
</svg>\n`;
}

module.exports = { render };
