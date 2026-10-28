import { test } from 'node:test';
import assert from 'node:assert/strict';
import { belongsTo, percent, summarize, summarizeDemographics } from '../../src/components/reports/dashboardData';
import type { OrganisationUnit } from '../../src/api/users';
import type { DashboardMetric } from '../../src/api/reports/dashboard';
const units: OrganisationUnit[] = [
 {id:1,org_unit_name:'Uganda',hierarchy_level:1,parent_id:null},
 {id:2,org_unit_name:'Region A',hierarchy_level:2,parent_id:1},
 {id:3,org_unit_name:'District A',hierarchy_level:3,parent_id:2},
 {id:4,org_unit_name:'Facility A',hierarchy_level:6,parent_id:3},
 {id:5,org_unit_name:'Region B',hierarchy_level:2,parent_id:1},
];
test('geographic scopes include descendants and exclude other regions', () => {
 assert.equal(belongsTo(4,2,units),true);
 assert.equal(belongsTo(4,3,units),true);
 assert.equal(belongsTo(4,4,units),true);
 assert.equal(belongsTo(4,5,units),false);
 assert.equal(belongsTo(99,2,units),false);
});
test('invalid cyclic parent links terminate safely', () => {
 const cycle = [{...units[1],parent_id:3},{...units[2],parent_id:2}];
 assert.equal(belongsTo(3,1,cycle),false);
});
test('rates use summed numerators and denominators, including empty cohorts', () => {
 const row = (active:number,service_users:number):DashboardMetric => ({unit_id:4,registered:active+5,enrolled:active,active,service_users,premiums:100,service_costs:20,cohort:0,retained:0,trend:[]});
 const sum=summarize([row(10,8),row(90,9)]);
 assert.equal(percent(sum.users,sum.active),'17%');
 assert.equal(sum.registered,110);
 assert.equal(sum.premiums,200);
 assert.equal(sum.costs,40);
 assert.equal(percent(0,0),'—');
 assert.equal(percent(0,10),'0%');
});

test('demographics combine scoped counts and keep age groups in order', () => {
 const row = (demographics: DashboardMetric['demographics']): DashboardMetric => ({unit_id:4,registered:3,enrolled:0,active:0,service_users:0,premiums:0,service_costs:0,cohort:0,retained:0,trend:[],demographics});
 const metrics = [row([{dimension:'age',label:'50+',count:1},{dimension:'age',label:'15–19',count:2},{dimension:'gender',label:'Female',count:3}]),row([{dimension:'age',label:'15–19',count:1},{dimension:'age',label:'Unknown',count:2}])];
 assert.deepEqual(summarizeDemographics(metrics,'age'),[['15–19',3],['50+',1],['Unknown',2]]);
 assert.deepEqual(summarizeDemographics(metrics,'gender'),[['Female',3]]);
 assert.deepEqual(summarizeDemographics(metrics,'education'),[]);
});
