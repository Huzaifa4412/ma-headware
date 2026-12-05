import fs from 'node:fs/promises';
const snapshot = JSON.parse(await fs.readFile('research/instagram-2026-12-02.json', 'utf8'));
const manifest = [];
for (const [index, post] of snapshot.results.entries()) {
  const url = post.image_links.find(url => url.includes('/t51.82787-15/'));
  const response = await fetch(url);
  if (!response.ok) throw new Error('Photo download failed: ' + response.status);
  const file = '/images/new-collection-' + (index + 1) + '.jpg';
  await fs.writeFile('public' + file, Buffer.from(await response.arrayBuffer()));
  manifest.push({source:post.url, title:post.title, image:url, file});
}
await fs.writeFile('research/new-collection-assets.json', JSON.stringify(manifest,null,2));
console.log('Saved '+manifest.length+' original Instagram photos');
