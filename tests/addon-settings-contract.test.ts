import {AddonManifestSchema} from '@skyplay/plugin-sdk';

const manifest = {id: 'org.example.source', apiVersion: 1, name: 'Source', version: '1.0.0', license: 'MIT', domains: [], settings: [{id: 'display', title: 'Display', fields: [{id: 'enabled', type: 'boolean', label: 'Enabled', default: true}, {id: 'language', type: 'select', label: 'Language', default: 'en', options: [{value: 'en', label: 'English'}]}]}]};
test('third-party package settings are validated without provider-specific host fields', () => {
  expect(AddonManifestSchema.parse(manifest).settings?.[0]?.fields[0]?.id).toBe('enabled');
});
test('invalid defaults and duplicate field IDs cannot create ambiguous controls', () => {
  const section = manifest.settings[0]!;
  expect(AddonManifestSchema.safeParse({...manifest, settings: [{...section, fields: [...section.fields, section.fields[0]]}]}).success).toBe(false);
  expect(AddonManifestSchema.safeParse({...manifest, settings: [{...section, fields: [{id: 'language', type: 'select', label: 'Language', default: 'fr', options: [{value: 'en', label: 'English'}]}]}]}).success).toBe(false);
});
