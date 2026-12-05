import {defineConfig} from 'sanity';
import {structureTool} from 'sanity/structure';
import project from '../sanity-project.json' with {type: 'json'};
import {schemaTypes} from './schemaTypes/index.js';
export default defineConfig({
  name:'ma-headware',title:project.title,
  projectId:process.env.SANITY_STUDIO_PROJECT_ID || project.projectId,
  dataset:process.env.SANITY_STUDIO_DATASET || project.dataset,
  plugins:[structureTool({structure:S=>S.list().title('MA Headware').items([
    S.listItem().title('Store settings & payment accounts').child(S.document().schemaType('storeSettings').documentId('storeSettings')),
    ...S.documentTypeListItems().filter(item=>item.getId()!=='storeSettings')
  ])})],
  schema:{types:schemaTypes},
  document:{newDocumentOptions:(options)=>options.filter(option=>option.templateId!=='storeSettings')}
});
