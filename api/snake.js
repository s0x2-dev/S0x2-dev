const repository = 'S0x2-dev/S0x2-dev';
const branch = 'output';

async function fetch_snake(file, token) {
    const url = `https://api.github.com/repos/${repository}/contents/${file}?ref=${branch}`;
    const response = await fetch(url, {
        headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github.raw',
            'User-Agent': 'snake-proxy',
        },
    });

    if (!response.ok) {
        throw new Error(`GitHub API ${response.status}: ${(await response.text()).slice(0, 200)}`);
    }

    return response.text();
}

module.exports = async function snake(request, response) {
    const token = process.env.GITHUB_TOKEN;
    if (!token) {
        return response.status(500).send('GITHUB_TOKEN not set');
    }

    const palette = request.query?.palette || request.query?.theme || '';
    const file = palette.toLowerCase() === 'dark' ? 'github-snake-dark.svg' : 'github-snake.svg';

    try {
        const svg = await fetch_snake(file, token);
        response.setHeader('Content-Type', 'image/svg+xml');
        response.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
        response.status(200).send(svg);
    } catch (error) {
        console.error(error);
        response.status(500).send('Error fetching snake');
    }
};
