import {defineCliConfig} from 'sanity/cli';
import project from '../sanity-project.json' with {type: 'json'};

export default defineCliConfig({
  api: {
    projectId: process.env.SANITY_STUDIO_PROJECT_ID || project.projectId,
    dataset: process.env.SANITY_STUDIO_DATASET || project.dataset,
  },
  studioHost: project.studioHost,
  deployment: {appId: 'pdq8c4v1vpusu57ru2hp8ste'},
});
