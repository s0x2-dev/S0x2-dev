const { writeFile } = require('node:fs/promises');
const { generate } = require('./lib/spotify');

async function main() {
    const output = process.env.PROFILE_OUTPUT || 'profile-card.svg';
    const svg = await generate();
    await writeFile(output, svg);
    console.log(`Generated ${output}`);
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
