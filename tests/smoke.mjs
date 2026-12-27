import {readFileSync,writeFileSync} from 'node:fs';
import {createHash,randomBytes} from 'node:crypto';
import {createClient,createAccount,isSuccessful,decodeInputData} from 'genlayer-js';
import {studionet} from 'genlayer-js/chains';
import {CalldataAddress,TransactionHashVariant} from 'genlayer-js/types';
import {hexToBytes} from 'viem';
const root=process.cwd(), name=process.argv[2], runtime=name==='RuntimeFit';
const source=readFileSync(root+'/contracts/'+name.toLowerCase()+'.py','utf8');
const keys=Array.from({length:2},()=> '0x'+randomBytes(32).toString('hex'));
const [a,b]=keys.map(k=>createAccount(k));
const [owner,guest]=[a,b].map(account=>createClient({account,chain:studionet}));
const ca=x=>new CalldataAddress(hexToBytes(x.address));
const record={network:'StudioNet',chainId:61999,contract:name,sourceSHA256:createHash('sha256').update(source).digest('hex'),participants:{owner:a.address,submitter:b.address},transactions:{},checks:{}};
function save(){writeFileSync(root+'/SMOKE_RESULT.json',JSON.stringify(record,null,2)+'\n')}
async function fees(c){const {distribution,feeValue}=await c.estimateTransactionFees({leaderTimeunitsAllocation:120n,validatorTimeunitsAllocation:120n});if(feeValue>500000000000000000n)throw Error('Unexpected test fee');return {distribution,feeValue}}
async function finish(c,tag,hash,expect=true){record.transactions[tag]={hash};save();console.log(name,tag,hash);await c.waitForFinalization({hash,interval:3000,retries:250});const tx=await c.getTransaction({hash});record.transactions[tag]={hash,status:tx.statusName,result:tx.txExecutionResultName,successful:isSuccessful(tx)};save();if(tx.statusName!=='FINALIZED'||isSuccessful(tx)!==expect)throw Error(tag+': '+tx.statusName+' '+tx.txExecutionResultName);return tx}
async function write(c,tag,method,args,expect=true){return finish(c,tag,await c.writeContract({address:record.address,functionName:method,args,fees:await fees(c)}),expect)}
async function read(method, args=[]){return owner.readContract({address:record.address,functionName:method,args,transactionHashVariant:TransactionHashVariant.LATEST_FINAL})}
try {
 for(const [client,acct] of [[owner,a],[guest,b]]){if(await client.getChainId()!==61999)throw Error('Wrong chain');await client.request({method:'sim_fundAccount',params:[acct.address,'3000000000000000000']});}
 const schema=await owner.getContractSchemaForCode(source);if(!schema.methods?.info)throw Error('No info method');console.log(name,'schema OK',Object.keys(schema.methods));record.checks.schema=Object.keys(schema.methods);save();
 const deploy=await finish(owner,'deploy',await owner.deployContract({code:new TextEncoder().encode(source),args:[],fees:await fees(owner)}));
 record.address=deploy.recipient; if(!/^0x[0-9a-f]{40}$/i.test(record.address)) throw Error('Missing deployed address');
 record.explorer='https://explorer-studio.genlayer.com/address/'+record.address;
 record.checks.info=await read('info');
 const decoded=decodeInputData('0x'+deploy.tx_data.replace(/^0x/,''),record.address);
 if(!decoded||decoded.type!=='deploy'||decoded.leaderOnly||createHash('sha256').update(decoded.code).digest('hex')!==record.sourceSHA256)throw Error('Deployment source mismatch');
 record.checks.sourceMatches=true;save();
 const json=JSON.stringify;
 let register,submit,review,approve,get;
 if(runtime){
 register=['publish_policy',['linux-runtime',ca(b),json(['The submitted build runs on Ubuntu 24.04 without a GPU.'])]];
 submit=['submit_release','linux-runtime','a'.repeat(40),['Release test on Ubuntu 24.04 CPU only: all smoke tests passed, GPU not required.'],['Release test on Ubuntu 24.04: startup fails without an NVIDIA GPU.']];
 review='evaluate_release';approve='approve_release';get='get_review';
 }else{
 register=['register_notice',['library-notice',ca(b),'en',json(['The public library application deadline is 15 January 2027 at 5 PM.'])]];
 submit=['submit_translation','library-notice','es',['La fecha límite de solicitud de la biblioteca pública es el 15 de enero de 2027 a las 17:00.'],['La fecha límite de solicitud de la biblioteca pública es el 25 de enero de 2027 a las 17:00.']];
 review='review_translation';approve='approve_translation';get='get_translation';
 }
 await write(owner,'register',register[0],register[1]);
 for(const [caseId,index,expected] of [['good',3,'eligible'],['bad',4,runtime?'blocked':'needs_revision']]){
  await write(guest,caseId+'_submit',submit[0],[caseId,submit[1],submit[2],json(submit[index])]);
  await write(owner,caseId+'_review',review,[caseId]);
  const result=JSON.parse(await read(get,[caseId]));record.checks[caseId]=result;save();if(result.state!==expected)throw Error(caseId+' unexpected state '+result.state);
  if(caseId==='good'){
   await write(owner,'good_approve',approve,[caseId]);const approved=JSON.parse(await read(get,[caseId]));record.checks.approval=approved;save();if(approved.state!=='approved')throw Error('Approval failed');
  }else{
   await write(owner,'bad_approval_rejected',approve,[caseId],false);
   const rejected=JSON.parse(await read(get,[caseId]));record.checks.rejectedApproval=rejected;save();if(rejected.state!==expected)throw Error('Bad case changed');
  }
 }
 record.completed=true;save();console.log(name,'PASS',record.explorer);
}catch(e){record.error=String(e.message||e).slice(0,300);save();console.error(name,record.error);process.exitCode=1;}
