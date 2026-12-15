const { grades } = require('./stats');

const accent = '#91a1f1';
const muted = '#8c8c8c';
const white = '#c8c8c8';
const track = '#212022';
const paths = {
  github: 'M9 22v-4c-4 1-4-2-6-2m12 6v-4c0-1-.3-1.6-1-2 4-.5 7-2 7-7 0-1.5-.5-2.7-1.5-3.7.3-1 .3-2.3-.2-3.3-1.6 0-3 .8-4 1.5a13 13 0 0 0-6.6 0C7.6 2.8 6.2 2 4.7 2c-.5 1-.5 2.3-.2 3.3A5 5 0 0 0 3 9c0 5 3 6.5 7 7-.7.4-1 1-1 2',
  star: 'M12 2l3.1 6.6 7.4 1-5.3 5.2 1.3 7.2-6.5-3.5L5.5 22l1.3-7.2-5.3-5.2 7.4-1Z',
  commit: 'M1 12h6m10 0h6M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0',
  pr: 'M5 8v8M5 4a2 2 0 1 0 0 4 2 2 0 1 0 0-4M5 16a2 2 0 1 0 0 4 2 2 0 1 0 0-4M19 16a2 2 0 1 0 0 4 2 2 0 1 0 0-4M19 16v-6q0-4-4-4h-3m3-3-3 3 3 3',
  issue: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 7v6m0 4v-.3',
  book: 'M5 19V4q0-2 2-2h13v17h-4M5 19q0-3 3-3h12M5 19q0 2 2 2m3-3v5l2-2 2 2v-5',
  code: 'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  calendar: 'M5 4h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M3 10h18M8 2v4m8-4v4',
  fire: 'M13 1C6 5 14 10 10 13Q7 14 6 9C-2 24 20 27 20 15 20 8 13 8 13 1Z',
  cup: 'M6 2h12v6a6 7 0 0 1-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v4l-5 3h10l-5-3',
  music: 'M9 17V6l11-3v12M9 17a3 2.5 0 1 0-6 0 3 2.5 0 1 0 6 0M20 15a3 2.5 0 1 0-6 0 3 2.5 0 1 0 6 0',
};

function xml(value) {
  return String(value).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function icon(name, x, y, size = 15, color = muted) {
  return `<path transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})"
    d="${paths[name]}" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function text(x, y, value, size = 12, color = muted, weight = 400, anchor = 'start') {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}">${xml(value)}</text>`;
}

const center = (x, y, ...args) => `<g transform="translate(${x} ${y})">${text(0, 0, ...args, 'middle')}</g>`;
const compact = n => n >= 1000 ? `${(n / 1000).toFixed(1)}k` : n;
const date = iso => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function heading(name, x, y, label) {
  return icon(name, x, y - 6, 16, accent) + text(x + 15, y, label, 15, accent, 600);
}

function rankPreview({ score }) {
  const next = grades.find(([min]) => min > score);
  const hint = next ? `${next[0] - score} pts to ${next[1]}` : 'Top rank';
  return `<g class="rank-preview">
    ${center(408, 129, `${score} / 100`, 11, muted, 400)}
    ${center(408, 172, hint, 12, accent, 600)}
  </g>`;
}

function statistics(s) {
  const rows = [
    ['star', 'Total Stars Earned:', s.stars],
    ['commit', 'Total Commits (last year):', s.commits],
    ['pr', 'Total PRs:', s.prs],
    ['issue', 'Total Issues:', s.issues],
    ['book', 'Contributed to (last year):', s.contributed],
  ];
  return heading('github', 38, 44, `${s.login}'s GitHub Stats`) + rows.map(([name, label, value], i) => {
    const y = 76 + i * 24;
    return icon(name, 38, y - 5) + text(53, y, label) + text(260, y, compact(value), 12, white, 600);
  }).join('\n') + `
    <g class="rank" tabindex="0" aria-label="Rank ${s.rank.level}, ${s.rank.score} out of 100">
    <circle cx="408" cy="112" r="37.5" fill="transparent" stroke="${track}" stroke-width="5"/>
    <circle class="draw" cx="408" cy="112" r="37.5" fill="none" stroke="${accent}" stroke-width="5" pathLength="100"
      stroke-dasharray="${s.rank.score} 100" transform="rotate(-90 408 112)" stroke-linecap="round"/>
    <g class="rank-label">${center(408, 118, s.rank.level, 18, white, 700)}</g>
    ${rankPreview(s.rank)}
    </g>`;
}

// Separate arcs keep pointer targets independent, even for very small shares.
function languageArc(start, end) {
  const point = percent => {
    const angle = percent * Math.PI / 50;
    return `${685 + 34 * Math.sin(angle)} ${112 - 34 * Math.cos(angle)}`;
  };
  // Two half-arcs also handle a single language covering the full circle.
  return `M${point(start)} A34 34 0 0 1 ${point((start + end) / 2)} A34 34 0 0 1 ${point(end)}`;
}

function languageChart(items) {
  const title = heading('code', 504, 44, 'Most Used Languages');
  if (!items.length) return title + text(502, 112, 'No language data');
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
      ${text(517, y + 4, name.length > 12 ? name.slice(0, 11) + '…' : name, 11, white)}
      ${text(625, y + 4, `${percent.toFixed(1)}%`, 11, muted, 400, 'end')}
      <rect x="517" y="${y + 9}" width="108" height="4" rx="2" fill="${track}"/>
      <rect class="grow" style="animation-delay:${i * 70}ms" x="517" y="${y + 9}" width="${width.toFixed(2)}" height="4" rx="2" fill="${fill}"/>
      <path class="draw" d="${languageArc(start, offset)}" style="animation-delay:${Math.round(start * 5)}ms"
        fill="none" stroke="${fill}" stroke-width="10" pathLength="100" stroke-dasharray="100 100"/>
      <g class="detail">${center(685, 116, `${percent.toFixed(1)}%`, 13, white, 600)}</g>
    </g>`;
  }).join('\n');
  return `${title}<g class="languages">${rows}</g>`;
}

function heatmap(days, streak) {
  if (!days.length) return center(380, 325, 'No activity data', 14, muted, 400);
  const colors = ['#303033', '#164437', '#18704b', '#279361', '#44bd79'];
  const first = new Date(days[0].date);
  const sunday = first.getTime() - first.getUTCDay() * 86400000;
  const week = iso => Math.floor((Date.parse(iso) - sunday) / 604800000);
  const columns = week(days.at(-1).date) + 1;
  const pitch = 666 / Math.max(53, columns);
  const cells = days.map(({ date: iso, contributionCount: count }) => {
    const day = new Date(iso);
    const column = week(iso);
    const x = Math.round(63 + column * pitch);
    const y = 283 + day.getUTCDay() * 13;
    const level = Math.min(4, Math.ceil(Math.log2(count + 1)));
    const record = iso >= streak.recordStart && iso <= streak.recordEnd;
    const label = `${date(iso)}, ${day.getUTCFullYear()} · ${count} contribution${count === 1 ? '' : 's'}`;
    const month = day.getUTCDate() === 1 && column < columns - 1
      ? text(x, 275, date(iso).split(' ')[0], 10) : '';
    return `${month}<g class="day${record ? ' record-day' : ''}" tabindex="0" aria-label="${label}">
      <path d="M${x - 1.5} ${y - 1.5}h13v13h-13Z" fill="transparent"/>
      <rect style="animation-delay:${column * 13 + day.getUTCDay() * 12}ms" x="${x}" y="${y}" width="10" height="10" rx="2" fill="${colors[level]}"/>
      <g class="detail">${text(728, 247, label, 13, white, 600, 'end')}</g>
    </g>`;
  });
  return `<g class="calendar">${text(32, 305, 'Mon', 10)}${text(32, 331, 'Wed', 10)}${text(32, 357, 'Fri', 10)}
    ${cells.join('\n')}</g>`;
}

function range(start, end) {
  if (!start) return '—';
  return start === end ? date(start) : `${date(start)} – ${date(end)}`;
}

function activity({ streak, days, total }) {
  const progress = streak.longest ? streak.current / streak.longest : 0;
  const active = days.filter(day => day.contributionCount > 0).length;
  const fullDate = iso => `${date(iso)}, ${iso.slice(0, 4)}`;
  const recordDates = [...new Set([streak.recordStart, streak.recordEnd])]
    .filter(Boolean).map(fullDate).join(' – ');
  return `${heading('calendar', 38, 248, 'Contributions & Activity')}

    <path d="M259 390v120m242-120v120M16 521h728" stroke="#303033"/>
    ${center(137, 437, total.toLocaleString('en-US'), 32, white, 700)}
    ${center(137, 467, 'Total Contributions', 16, accent, 600)}
    ${center(137, 490, `${active} active days`, 12, muted, 400)}
    <path d="M365 399a34 34 0 1 0 30 0" stroke="${accent}" stroke-width="5" stroke-linecap="round" fill="none"/>
    <g class="${streak.current ? 'flame' : ''}">${icon('fire', 380, 395, 20, accent)}</g>
    ${center(380, 439, streak.current, 26, white, 700)}
    ${center(380, 490, 'Current Streak', 17, accent, 700)}
    ${center(380, 509, streak.current ? range(streak.start, streak.end) : 'No active streak', 12, muted, 400)}
    <g class="record" tabindex="0" aria-label="Highlight longest streak">
      <rect x="510" y="383" width="224" height="135" fill="transparent"/>
      ${recordDates ? `<g class="detail">${text(728, 247, recordDates, 13, accent, 600, 'end')}</g>` : ''}
      ${icon('cup', 588, 415, 25, accent)}${center(629, 425, streak.longest, 29, white, 700)}
      ${center(622, 451, 'Longest Streak', 16, accent, 600)}
      ${center(622, 471, range(streak.recordStart, streak.recordEnd), 12, muted, 400)}
      <rect x="542" y="483" width="160" height="5" rx="2.5" fill="#353338"/>
      <rect class="grow" x="542" y="483" width="${(160 * progress).toFixed(1)}" height="5" rx="2.5" fill="${accent}"/>
      ${center(622, 506, streak.longest ? `${Math.round(progress * 100)}% of record` : 'No record yet', 11, muted, 400)}
    </g>
    ${heatmap(days, streak)}
    <g class="period">${text(728, 247, 'Last 12 months', 12, muted, 400, 'end')}</g>`;
}

function footer(song, views) {
  const bars = [12, 19, 10, 21, 14].map((h, i) =>
    `<rect x="${398 + 7 * i}" y="${423 - h}" width="3.5" height="${h}" rx="1.75" style="animation-delay:-${i * 0.37}s"/>`
  ).join('');
  return `<defs>
      <clipPath id="cover"><rect x="32" y="385" width="47" height="47" rx="7"/></clipPath>
      <clipPath id="metadata"><rect x="90" y="382" width="290" height="54"/></clipPath>
    </defs>
    <g clip-path="url(#cover)">
      <rect x="32" y="385" width="47" height="47" fill="${track}"/>
      ${song?.art ? `<image href="${song.art}" x="32" y="385" width="47" height="47" preserveAspectRatio="xMidYMid slice"/>` : icon('music', 55, 409, 24, accent)}
    </g>
    <g class="metadata" clip-path="url(#metadata)">
      ${text(90, 403, song?.title || 'Spotify', 13, white, 700)}
      ${text(90, 420, song?.artist || (song ? 'Spotify' : 'Not playing'), 11)}
    </g>
    ${song ? `<g class="eq" fill="${accent}">${bars}</g>` : ''}
    <rect x="535" y="392" width="193" height="34" rx="5" fill="#171517"/>
    <path d="M540 392h123v34H540q-5 0-5-5v-24q0-5 5-5" fill="${accent}"/>
    ${center(599, 414, 'Profile Views', 14, '#171517', 600)}
    ${center(695, 414, views == null ? '—' : compact(views), 14, white, 700)}`;
}

function render(stats, song = null, views = null) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="1017" viewBox="0 0 760 604" role="group"
  font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif">
  <title>${xml(stats.login)} · GitHub statistics</title>
  <desc>Activity and streaks over the last 12 months. Language shares among the top five. Rank is a custom score.</desc>
  <defs>
    <style>
      .day, .record, .language, .rank { cursor: pointer; }
      .record:is(:hover,:focus):has(.detail) .detail { display: inline; }
      .record:is(:hover,:focus):has(.detail) ~ .period,
      .calendar:has(.day:is(:hover,:focus)) ~ .period,
      .record:is(:hover,:focus) ~ .calendar .day:focus:not(:hover) .detail { display: none; }
      .record:has(~ .calendar .day:hover) .detail { display: none; }
      .rank-preview { pointer-events: none; visibility: hidden; opacity: 0; }
      .rank:is(:hover,:focus) .rank-preview { visibility: visible; opacity: 1; }
      .rank:is(:hover,:focus) .rank-label { transform: translateY(-7px); }
      .languages:hover .language:not(:hover), .languages:not(:hover):focus-within .language:not(:focus) { opacity: .42; }
      .language:hover path, .languages:not(:hover) .language:focus path { stroke-width: 15; }
      .language:hover .detail, .languages:not(:hover) .language:focus .detail { display: inline; }
      .detail { display: none; pointer-events: none; }
      .day:hover .detail, .calendar:not(:has(.day:hover)) .day:focus .detail { display: inline; }
      .day:hover > rect, .day:focus > rect, .record:is(:hover,:focus) ~ .calendar .record-day > rect { stroke: ${accent}; stroke-width: 1.6; }
      .record:is(:hover,:focus) ~ .calendar .day:not(.record-day) > rect { opacity: .25; }
      @media (prefers-reduced-motion: no-preference) {
        .period text, .record .detail text, .day .detail text { animation: date-in .16s ease-out; }
        @keyframes date-in { from { opacity: .25; transform: translateY(3px); } }
        .rank-label { transition: transform .18s ease; }
        .rank-preview { transition: opacity .18s, visibility .18s; }
        .language { transition: opacity .16s; }
        .language path { transition: stroke-width .16s; }
        .draw { animation: draw .85s ease-out backwards; }
        .grow { transform-box: fill-box; transform-origin: left center; animation: grow .8s ease-out backwards; }
        .day > rect { animation: reveal .42s ease-out backwards; }
        .flame { transform-box: fill-box; transform-origin: bottom; animation: flicker 2.2s ease-in-out infinite; }
        .metadata text { transform-box: fill-box; animation: scroll 14s ease-in-out infinite; }
        .eq rect { transform-box: fill-box; transform-origin: bottom; animation: pulse .7s ease-in-out infinite alternate; }
        @keyframes draw { from { stroke-dasharray: 0 100; } }
        @keyframes grow { from { transform: scaleX(0); } }
        @keyframes reveal { from { opacity: .15; } }
        @keyframes flicker { 50% { transform: scale(1.07); opacity: .82; } }
        @keyframes scroll {
          0%, 15%, 95%, 100% { transform: translateX(0); }
          48%, 62% { transform: translateX(min(0px, calc(286px - 100%))); }
        }
        @keyframes pulse { to { transform: scaleY(.35) } }
      }
    </style>
  </defs>
  <rect width="760" height="604" fill="#171517"/>
  <g fill="#1d1b1d" stroke="#212022">
    <rect x="16" y="16" width="454" height="188" rx="9"/>
    <rect x="482" y="16" width="262" height="188" rx="9"/>
    <rect x="16" y="220" width="728" height="368" rx="9"/>
  </g>
  ${statistics(stats)}
  ${languageChart(stats.languages)}
  ${activity(stats)}
  <g transform="translate(0 148)">${footer(song, views)}</g>
</svg>\n`;
}

module.exports = { render };
