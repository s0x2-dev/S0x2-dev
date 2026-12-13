const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { generate } = require('../lib/profile');

async function countViews() {
  if (!process.env.KV_REST_API_URL) return null;
  let timer;
  try {
    const { kv } = require('@vercel/kv');
    return await Promise.race([
      kv.incr('profile_views'),
      new Promise(resolve => { timer = setTimeout(resolve, 2000, null); }),
    ]);
  } catch (error) {
    console.warn('View counter unavailable:', error.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async function card(req, res) {
  let svg;
  try {
    svg = await generate(countViews());
  } catch (error) {
    console.error('Using profile snapshot:', error.message);
    svg = await readFile(path.join(__dirname, '..', 'profile-card.svg'), 'utf8');
  }
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(svg);
};
