import { AdministrativeCosts } from "../src/components/admin/AdministrativeCosts";
import { GroupMembershipFields, readGroupMembershipCounts } from "../src/components/admin/GroupMembershipFields";
import { GroupCreatePanel } from "../src/components/admin/GroupCreatePanel";
import { GroupEditPanel } from "../src/components/admin/GroupEditPanel";
import { AdminUsersPage } from "../src/pages/AdminUsersPage";
import './reports/dashboard.test';
import './reports/premiumPayments.test';
import './permissions.test';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DashboardPage, DemographicsChart, FinancialSummary } from '../src/components/reports/DashboardPage';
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

test('dashboard overview renders remaining panels without removed sections or sample totals', () => {
 const html = renderToStaticMarkup(h(DashboardPage, { accountName: 'reporter', onNavigate: () => {} }));
 assert.equal((html.match(/class="performance-stat tone-/g)||[]).length, 7);
 assert.match(html, /Utilization ratio/);
 for (const title of ['Enrollment trend', 'Member demographics', 'Financial performance']) assert.ok(html.includes(title), title);
 assert.match(html, /Loading demographics/);
 const primary = html.slice(html.indexOf('class="overview-primary"'), html.indexOf('class="overview-bottom"'));
 assert.ok(primary.includes("Enrollment trend") && primary.includes("Member demographics"));
 assert.ok(primary.indexOf("Member demographics") < primary.indexOf("Enrollment trend"));
 assert.doesNotMatch(html, /Enrollment status|overview-donut|conic-gradient|Enrollment by package|Reporting target achievement|Claims|Membership cascade|Quick actions|Utilization overview|Regional enrollment|District enrollment|Facility enrollment|This Month|This Quarter|This Year|<h2>Registered members/);
 assert.match(html, /class="overview-export" disabled/);
 assert.match(html, /aria-busy="true"/);
 for (const label of ["Current Month", "Current Quarter", "Current Year"]) assert.ok(html.includes(label), label);
 assert.doesNotMatch(html, /<strong>0<\/strong>/);
});

test('demographics render a vertical bar chart with breakdown controls and zero age buckets', () => {
 const html = renderToStaticMarkup(h(DemographicsChart, { metrics: [{unit_id:1,registered:2,enrolled:0,active:0,service_users:0,premiums:0,service_costs:0,cohort:0,retained:0,trend:[],demographics:[{dimension:'age',label:'25–29',count:2}]}] }));
 assert.match(html, /aria-label="Demographic breakdown"/);
 assert.match(html, /Age group/);
 assert.match(html, /Gender/);
 assert.match(html, /Education/);
 for (const band of ['0–4','5–9','10–14','15–19','20–24','30–34','35–39','40–44','45–49','50+']) assert.ok(html.includes(`${band}: 0`), band);
 assert.match(html, /25–29: 2/);
 assert.equal((html.match(/<rect /g) || []).length,11);
 assert.doesNotMatch(html, /min-width|demographics-chart-scroll/);
});

test('financial comparison uses a shared scale and handles costs above premiums', () => {
 const html = renderToStaticMarkup(h(FinancialSummary,{premiums:100,costs:200,available:true}));
 assert.match(html, /width:50%/);
 assert.match(html, /width:100%/);
 assert.match(html, /UGX -100/);
 assert.match(html, /200% of premiums/);
 assert.match(html, /financial-total negative/);
 const zero = renderToStaticMarkup(h(FinancialSummary,{premiums:0,costs:0,available:true}));
 assert.doesNotMatch(zero, /NaN|Infinity/);
 assert.match(zero, /No premiums collected/);
 const pending = renderToStaticMarkup(h(FinancialSummary,{premiums:0,costs:0,available:false}));
 assert.doesNotMatch(pending, /UGX 0|financial-comparison/);
});


test('group counts are compact and accept total membership without gender data', () => {
 const html = renderToStaticMarkup(h(GroupMembershipFields,{id:'counts'}));
 assert.match(html,/group-membership-grid/);
 assert.doesNotMatch(html,/other_members/);
 const data = new FormData();
 data.set('total_members','20');
 assert.deepEqual(readGroupMembershipCounts(data),{total_members:20,male_members:null,female_members:null});
 data.set('male_members','8');
 assert.throws(() => readGroupMembershipCounts(data),/both male and female/);
 data.set('female_members','12');
 assert.equal(readGroupMembershipCounts(data).total_members,20);
 data.set('total_members','19');
 assert.throws(() => readGroupMembershipCounts(data),/add up/);
 data.set('male_members','-1');
 assert.throws(() => readGroupMembershipCounts(data),/whole number/);
});

test('registration and edit forms include group membership fields', () => {
 const create = renderToStaticMarkup(h(GroupCreatePanel,{createdBy:'admin',onClose:()=>{},onCreated:()=>{}}));
 const edit = renderToStaticMarkup(h(GroupEditPanel,{group:{id:1,group_number:'G1',group_name:'Group',group_type_id:1,status:'active',is_current:true,total_members:20},updatedBy:'admin',onClose:()=>{},onUpdated:()=>{}}));
 for (const html of [create,edit]) for (const key of ['total_members','male_members','female_members']) assert.ok(html.includes(`name="${key}"`),key);
 assert.match(edit,/value="20"/);
});

test('administrative costs use Carbon controls and shared form sections', () => {
 const html = renderToStaticMarkup(h(AdministrativeCosts));
 for (const text of ['type="month"','name="month"','name="amount"','step="0.01"','Save costs','Saved monthly costs','member-form-section','member-section-grid','cds--form']) assert.ok(html.includes(text),text);
});

test('administrative costs are reachable from the application navigation', () => {
 const html = renderToStaticMarkup(h(AdminUsersPage,{currentUser:null,initialSection:'Administrative costs'}));
 assert.match(html,/Administrative costs/);
 assert.match(html,/administrative-cost-month/);
});
