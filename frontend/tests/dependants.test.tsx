import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DependantsEditor, dependantPayload, type DependantDraft } from '../src/components/admin/DependantsEditor';
const h = React.createElement;
const relationshipTypes = [{ id: 3, code: 'CHILD', description: 'Child', status: 'active' }];
const draft: DependantDraft = { key: 1, first_name: 'amy', last_name: 'doe', gender: 'female', date_of_birth: '2015-04-20', relationship_type: '3', nationality: 'Uganda', national_id_number: ' cm9001234567ab ' };
const noop = () => undefined;

test('dependants section lists saved, removed and new dependants against the covered places', () => {
 const html = renderToStaticMarkup(h(DependantsEditor, { idPrefix: 'edit', existing: [{ policyMemberID: 7, name: 'BEN DOE', number: 'UG-1', relationship: 'CHILD', gender: 'male' }, { policyMemberID: 8, name: 'CAL DOE', relationship: 'SPOUSE' }], removed: [8], onRemovedChange: noop, drafts: [draft], onDraftsChange: noop, relationshipTypes, covered: 2 }));
 assert.doesNotMatch(html, /covered/);
 assert.match(html, /BEN DOE/);
 assert.match(html, /class="is-removed"/);
 assert.match(html, /Will be removed when you save/);
 assert.match(html, /AMY DOE/);
 assert.match(html, /New · saved with this member/);
 // Every covered place is used, so adding is disabled but keeps its label.
 assert.match(html, /<button[^>]*disabled=""[^>]*>.*Add dependant/);
 assert.doesNotMatch(html, /Cancel discards them/);
 // The add-dependant inputs must never be submitted as the member's own fields.
 assert.doesNotMatch(html, /name="first_name"/);
});

test('dependants section shows no covered-places warning', () => {
 const html = renderToStaticMarkup(h(DependantsEditor, { idPrefix: 'new', drafts: [draft, { ...draft, key: 2 }], onDraftsChange: noop, relationshipTypes, covered: 1 }));
 assert.doesNotMatch(html, /More dependants than the premium covers|Remove 1 or increase/);
 const empty = renderToStaticMarkup(h(DependantsEditor, { idPrefix: 'none', drafts: [], onDraftsChange: noop, relationshipTypes, covered: 0 }));
 assert.match(empty, /No dependants added/);
 assert.doesNotMatch(empty, /The premium covers no dependants/);
 assert.match(empty, /<button[^>]*disabled=""[^>]*>.*Add dependant/);
});

test('a new dependant is sent with the principal household address and group', () => {
 const household = { address: { village: 'Bukoto', address_type_code: 'RESIDENTIAL' }, group_assignment: { group_number: 'GRP-1' } };
 assert.deepEqual(dependantPayload(draft, household), {
  first_name: 'AMY', last_name: 'DOE', gender: 'female', nationality: 'Uganda', date_of_birth: '2015-04-20',
  national_id_number: 'CM9001234567AB', status: 'active', is_current: true, relationship_type: 3,
  address: household.address, group_assignment: household.group_assignment,
 });
 const individual = dependantPayload({ ...draft, gender: '', national_id_number: '' }, { address: household.address });
 assert.equal(individual.gender, null);
 assert.equal(individual.national_id_number, null);
 assert.ok(!('group_assignment' in individual));
});
