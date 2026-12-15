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
    <circle cx="408" cy="112" r="37.5" fill="none" stroke="${track}" stroke-width="5"/>
    <circle cx="408" cy="112" r="37.5" fill="none" stroke="${accent}" stroke-width="5" pathLength="100"
      stroke-dasharray="${s.rank.score} 100" transform="rotate(-90 408 112)" stroke-linecap="round"/>
    ${center(408, 118, s.rank.level, 18, white, 700)}`;
}

function languageChart(items) {
  const title = heading('code', 504, 44, 'Most Used Languages');
  if (!items.length) return title + text(502, 112, 'No language data');
  let offset = 0;
  return title + items.map(({ name, color, percent }, i) => {
    const fill = /^#[a-f0-9]{6}$/i.test(color) ? color : muted;
    const y = 66 + i * 27.5;
    const width = 108 * percent / items[0].percent;
    const start = offset;
    offset += percent;
    return `<circle cx="506" cy="${y}" r="4" fill="${fill}"/>
      ${text(517, y + 4, name.length > 12 ? name.slice(0, 11) + '…' : name, 11, white)}
      ${text(625, y + 4, `${percent.toFixed(1)}%`, 11, muted, 400, 'end')}
      <rect x="517" y="${y + 9}" width="108" height="4" rx="2" fill="${track}"/>
      <rect x="517" y="${y + 9}" width="${width.toFixed(2)}" height="4" rx="2" fill="${fill}"/>
      <circle cx="685" cy="106" r="34" fill="none" stroke="${fill}" stroke-width="10" pathLength="100"
        stroke-dasharray="${percent} 100" stroke-dashoffset="-${start}" transform="rotate(-90 685 106)"/>`;
  }).join('\n');
}

function heatmap(days) {
  const colors = ['#22313a', '#164437', '#18704b', '#279361', '#44bd79'];
  return days.map(({ contributionCount: count }, i) => {
    const x = 56 + Math.floor(i / 7) * 10.3;
    const y = 264 + i % 7 * 9.5;
    const level = Math.min(4, Math.ceil(Math.log2(count + 1)));
    return `<rect x="${x.toFixed(1)}" y="${y}" width="7" height="7" rx="1.5" fill="${colors[level]}"/>`;
  }).join('');
}

function activity({ streak, days, total }) {
  const range = !streak.current ? 'No active streak' : streak.start === streak.end
    ? date(streak.start) : `${date(streak.start)} – ${date(streak.end)}`;
  return `${heading('calendar', 38, 248, 'Contributions & Activity')}
    <path d="M259 240v121m242-121v121M16 378h728" stroke="#212022"/>
    <g opacity="0.36">${heatmap(days)}</g>
    <ellipse cx="137" cy="301" rx="90" ry="48" fill="url(#shade)"/>
    ${center(137, 293, total.toLocaleString('en-US'), 25, white, 700)}
    ${center(137, 311, 'Total Contributions', 12, muted, 400)}
    ${center(137, 325, 'Last 12 months', 11, muted, 400)}
    <path d="M365 249a34 34 0 1 0 30 0" stroke="${accent}" stroke-width="5" stroke-linecap="round" fill="none"/>
    ${icon('fire', 380, 245, 20, accent)}
    ${center(380, 289, streak.current, 25, white, 700)}
    ${center(380, 344, 'Current Streak', 17, accent, 700)}
    ${center(380, 362, range, 11, muted, 400)}
    ${icon('fire', 591, 284, 19)}${icon('cup', 652, 284, 19)}
    ${center(621, 293, streak.longest, 25, white, 700)}
    ${center(621, 311, 'Longest Streak', 12, muted, 400)}`;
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
    <g clip-path="url(#metadata)">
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
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="768" viewBox="0 0 760 456" role="img"
  font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif">
  <title>${xml(stats.login)} · GitHub statistics</title>
  <desc>Activity and streaks over the last 12 months. Language shares among the top five. Rank is a custom score.</desc>
  <defs>
    <radialGradient id="shade"><stop offset="45%" stop-color="#1d1b1d"/><stop offset="100%" stop-color="#1d1b1d" stop-opacity="0"/></radialGradient>
    <style>
      @media (prefers-reduced-motion: no-preference) {
        .eq rect { transform-box: fill-box; transform-origin: bottom; animation: pulse .7s ease-in-out infinite alternate; }
        @keyframes pulse { to { transform: scaleY(.35) } }
      }
    </style>
  </defs>
  <rect width="760" height="456" fill="#171517"/>
  <g fill="#1d1b1d" stroke="#212022">
    <rect x="16" y="16" width="454" height="188" rx="9"/>
    <rect x="482" y="16" width="262" height="188" rx="9"/>
    <rect x="16" y="220" width="728" height="220" rx="9"/>
  </g>
  ${statistics(stats)}
  ${languageChart(stats.languages)}
  ${activity(stats)}
  ${footer(song, views)}
</svg>\n`;
}

module.exports = { render };
