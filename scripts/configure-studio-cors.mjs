import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const project = JSON.parse(await fs.readFile('sanity-project.json', 'utf8'));
const config = JSON.parse(
  await fs.readFile(path.join(os.homedir(), '.config/sanity/config.json'), 'utf8').catch(() => '{}')
);
const token = process.env.SANITY_API_WRITE_TOKEN || config.authToken;
if (!token) {
  throw new Error('Sign in to Sanity (`npx sanity login`) or set SANITY_API_WRITE_TOKEN.');
}

const headers = {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'};
const url = `https://api.sanity.io/v2025-02-19/projects/${project.projectId}/cors`;
const listRes = await fetch(url, {headers});
const list = await listRes.json();
if (!listRes.ok || !Array.isArray(list)) {
  throw new Error(
    `Failed to read CORS origins for project "${project.projectId}" (HTTP ${listRes.status}): ${JSON.stringify(list)}`
  );
}

for (const origin of ['http://127.0.0.1:3333', 'http://localhost:3333']) {
  if (list.some((item) => item.origin === origin && item.allowCredentials)) continue;
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({origin, allowCredentials: true}),
  });
  if (!response.ok) throw new Error(`CORS setup failed for ${origin}: ${response.status}`);
}

console.log(`Local Sanity Studio origins configured for ${project.projectId}.`);
