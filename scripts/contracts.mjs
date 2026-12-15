import fs from 'node:fs'
const string={type:'string'},number={type:'integer',minimum:1},date={type:'string',format:'date'}
const page={page:number,search:string,sort:{enum:['at','name','score']},channel:string,stage:string,status:string,industry:string},filters={from:date,to:date,model:{enum:['linear','first','last']}}
const paths={}
for(const [path,scope,fields,required] of [
 ['agents/auth/token','',{key:string},['key']],
 ['agent/leads','leads:read',page],
 ['agent/leads/{id}','leads:read',{id:string}],
 ['agent/scores','scores:read',page],
 ['agent/attribution','attribution:read',filters],
 ['agent/insights','insights:read',filters],
 ['agent/what-if','planner:execute',{channel:string,amount:number,months:number,efficiency:{type:'number'}},['channel','amount']],
 ['agent/budget-recommendations','budget:read',{budget:number,minPercent:{type:'number'},maxPercent:{type:'number'}}],
 ['agent/crm/push','crm:push',{id:string},['id']],
 ['agent/daily-update','sales:update',{meetings:{type:'integer',minimum:0},note:string},['meetings','note']],
 ['agent/skill','skill:read',{}]
]){
 const payload=required?{requestBody:{required:true,content:{'application/json':{schema:{type:'object',properties:fields,required}}}}}:{parameters:Object.entries(fields).map(([name,schema])=>({name,in:name==='id'?'path':'query',required:['id','budget'].includes(name),schema}))}
 paths['/'+path]={[required?'post':'get']:{summary:scope||'Exchange API key',security:scope?[{bearer:[]}]:[],...payload,responses:{200:{description:'JSON result',content:{'application/json':{schema:{type:'object'}}}},default:{description:'Error',content:{'application/json':{schema:{type:'object',properties:{error:string}}}}}}}}
}
fs.writeFileSync('docs/openapi.json',JSON.stringify({openapi:'3.1.0',info:{title:'LeadMaxx agent API',description:'Astar Technologies fictional demo organization',version:'1.0.0'},servers:[{url:'http://localhost:4100/api/v1'}],components:{securitySchemes:{bearer:{type:'http',scheme:'bearer',bearerFormat:'JWT'}}},paths},null,2))
