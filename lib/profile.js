const { github } = require('./github');
const { spotify } = require('./spotify');
const { render } = require('./render');

async function generate(views = null) {
    const [stats, track, count] = await Promise.all([github(), spotify(), views]);
    return render(stats, track, count);
}

module.exports = { generate };
