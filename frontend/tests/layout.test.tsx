import './dashboard.test';
import './permissions.test';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DashboardPage } from '../src/components/admin/DashboardPage';
import { AppLayout } from '../src/components/layout/AppLayout';
import { FormSection, FormNavigation, RegistrationHeader, RegistrationForm, FormActions } from '../src/components/layout/Registration';
import { ListPage, PageHeading } from '../src/components/layout/ListPage';
const h = React.createElement;
test('application shell keeps navigation and content in a consistent order', () => {
 const html = renderToStaticMarkup(h(AppLayout, { switcher: 'SWITCHER', sidebar: 'SIDEBAR', topbar: 'TOPBAR', administration: 'ADMIN' }, 'CONTENT'));
 assert.match(html, /class="admin-shell"/);
 assert.match(html, /class="admin-workspace"/);
 const order = ['SWITCHER','SIDEBAR','TOPBAR','CONTENT','ADMIN'].map(s => html.indexOf(s));
 assert.deepEqual(order, [...order].sort((a,b)=>a-b));
});
test('registration sections preserve anchors and field names', () => {
 const html = renderToStaticMarkup(h(RegistrationForm, { className: 'entity-registration-form' }, h(FormSection, { id: 'cost', title: 'Cost', icon: h('span', null, 'icon') }, h('input', { name: 'service_cost', defaultValue: '100' })), h(FormActions, null, h('button', { type: 'submit' }, 'Save'))));
 assert.match(html, /member-registration-form entity-registration-form/);
 assert.match(html, /id="cost"/);
 assert.match(html, /name="service_cost"/);
 assert.match(html, /member-form-actions/);
 assert.equal((html.match(/<form\b/g)||[]).length,1);
});
test('navigation links match sections and current selection', () => {
 const html = renderToStaticMarkup(h(FormNavigation, { steps: [['cost','Cost'],['dates','Dates']], activeSection: 'dates', onSelect: ()=>{}, label: 'Service sections' }));
 assert.match(html, /href="#cost"/);
 assert.match(html, /class="active" href="#dates"/);
});
test('header disables closing while saving', () => {
 const html = renderToStaticMarkup(h(RegistrationHeader, { eyebrow: 'Services', title: 'Add service', description: 'Details', busy: true, onClose: ()=>{} }));
 assert.match(html, /disabled/);
 assert.match(html, /member-form-header/);
});
test('list pages share existing CSS hooks', () => {
 const html = renderToStaticMarkup(h(ListPage, null, h(PageHeading, null, h('h1', null, 'Services'))));
 assert.match(html, /resource-browser/);
 assert.match(html, /users-heading/);
});

test('dashboard overview renders the membership cascade and unavailable reports without sample totals', () => {
 const html = renderToStaticMarkup(h(DashboardPage, { accountName: 'reporter', onNavigate: () => {} }));
 assert.equal((html.match(/class="performance-stat tone-/g)||[]).length, 8);
 for (const title of ['Membership cascade', 'Enrollment trend', 'Regional enrollment', 'Enrollment status', 'Financial performance']) assert.ok(html.includes(title), title);
 assert.match(html, /Demographic breakdown is not available/);
 assert.match(html, /Claims totals and trends are not available/);
 assert.match(html, /class="overview-export" disabled/);
 assert.match(html, /aria-busy="true"/);
 assert.doesNotMatch(html, /<strong>0<\/strong>/);
});
