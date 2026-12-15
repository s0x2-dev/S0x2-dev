const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { generate } = require('../lib/profile');

const snapshot_path = path.join(__dirname, '..', 'profile-card.svg');
const counter_timeout_ms = 2000;

async function count_views() {
    if (!process.env.KV_REST_API_URL) {
        return null;
    }

    let timer;
    try {
        const { kv } = require('@vercel/kv');
        const timeout = new Promise(resolve => {
            timer = setTimeout(resolve, counter_timeout_ms, null);
        });

        return await Promise.race([kv.incr('profile_views'), timeout]);
    } catch (error) {
        console.warn('View counter unavailable:', error.message);
        return null;
    } finally {
        clearTimeout(timer);
    }
}

module.exports = async function card(request, response) {
    let svg;
    try {
        svg = await generate(count_views());
    } catch (error) {
        console.error('Using profile snapshot:', error.message);
        svg = await readFile(snapshot_path, 'utf8');
    }

    response.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    response.setHeader('Cache-Control', 'no-store');
    response.status(200).send(svg);
};
