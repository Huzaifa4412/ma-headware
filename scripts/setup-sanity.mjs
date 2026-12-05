import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const cliArgs = process.argv.slice(2);
const projectFlagIndex = cliArgs.indexOf('--project');
const cliProjectId = projectFlagIndex !== -1 ? cliArgs[projectFlagIndex + 1] : '';
const existingConfig = JSON.parse(await fs.readFile('sanity-project.json', 'utf8').catch(() => '{}'));
const targetProjectId = cliProjectId || process.env.SANITY_PROJECT_ID || existingConfig.projectId || '';
const dataset = process.env.SANITY_DATASET || existingConfig.dataset || 'production';

const sanityCliConfig = JSON.parse(
  await fs.readFile(path.join(os.homedir(), '.config/sanity/config.json'), 'utf8').catch(() => '{}')
);
const token = process.env.SANITY_API_WRITE_TOKEN || sanityCliConfig.authToken;
if (!token) {
  throw new Error('Sign in to Sanity first (`npx sanity login`) or set SANITY_API_WRITE_TOKEN.');
}

const headers = {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'};
const base = 'https://api.sanity.io/v2025-02-19';

const listRes = await fetch(base + '/projects', {headers});
const list = await listRes.json();
if (!listRes.ok || !Array.isArray(list)) {
  throw new Error('Failed to list Sanity projects: ' + JSON.stringify(list));
}

let project;
if (targetProjectId) {
  project = list.find((p) => p.id === targetProjectId);
  if (!project) {
    throw new Error(
      `Configured Sanity project "${targetProjectId}" was not found for the current Sanity credentials. ` +
        'Sign in to the Sanity account that owns this project (`npx sanity login`) or provide a matching SANITY_API_WRITE_TOKEN.'
    );
  }
} else {
  project = list.find((p) => p.displayName === 'MA Headware');
  if (!project) {
    const response = await fetch(base + '/projects', {
      method: 'POST',
      headers,
      body: JSON.stringify({displayName: 'MA Headware', createDefaultCorsOrigin: true}),
    });
    project = await response.json();
    if (!response.ok) throw new Error('Project creation failed: ' + JSON.stringify(project));
  }
}

await fs.mkdir('studio', {recursive: true});
await fs.writeFile(
  'sanity-project.json',
  // Keep existing keys such as studioHost, which `sanity deploy` and the tests read.
  JSON.stringify({...existingConfig, projectId: project.id, dataset, title: project.displayName || 'MA Headware'}, null, 2) + '\n'
);

const datasetsRes = await fetch(`${base}/projects/${project.id}/datasets`, {headers});
const datasets = await datasetsRes.json();
if (!datasetsRes.ok || !Array.isArray(datasets)) {
  throw new Error('Failed to list datasets: ' + JSON.stringify(datasets));
}
if (!datasets.some((d) => d.name === dataset)) {
  const response = await fetch(`${base}/projects/${project.id}/datasets/${dataset}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      aclMode: 'public',
      description: 'MA Headware public catalogue. Customer orders remain in the private order database.',
    }),
  });
  if (!response.ok) throw new Error('Dataset creation failed: ' + (await response.text()));
}

let environment = await fs.readFile('.env.local', 'utf8').catch(() => '');
for (const [key, value] of Object.entries({
  SANITY_PROJECT_ID: project.id,
  SANITY_DATASET: dataset,
  SANITY_API_VERSION: '2026-12-01',
})) {
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  environment = pattern.test(environment) ? environment.replace(pattern, line) : `${environment}\n${line}`;
}
await fs.writeFile('.env.local', environment.trim() + '\n');
await fs.writeFile(
  'studio/.env',
  `SANITY_STUDIO_PROJECT_ID=${project.id}\nSANITY_STUDIO_DATASET=${dataset}\n`
);

console.log(
  JSON.stringify({
    projectId: project.id,
    dataset,
    manageUrl: `https://www.sanity.io/manage/project/${project.id}`,
  })
);
