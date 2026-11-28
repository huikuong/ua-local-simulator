(function(root){'use strict';
const FIELD=['front','energy'];
function install(Game){const P=Game.prototype;if(P.frontierRules)return;P.frontierRules=true;const old={};for(const k of ['matches','condition','spec','deploy','moveOff','canSelect','resolve','runAdvanced','_act','beginTurn'])old[k]=P[k];
 P.matches=function(u,f={},o,source){if(f.noFeatures&&this.card(u).features.trim())return false;return old.matches.call(this,u,f,o,source);};
 P.condition=function(o,source,c={},ctx={}){const u=this.locate(source)?.u,causer=this.locate(ctx.event?.causeSource)?.u;if(c.sourceFaceDownAtLeast!=null&&(u?.under.filter(x=>x.faceDown).length||0)<c.sourceFaceDownAtLeast||c.sourceFilter&&(!u||!this.matches(u,{anyType:true,...c.sourceFilter},o,source))||c.wonAttack&&!u?.lastBattle?.won||c.noFreeSakura&&this.state.players[o].freeSakura||c.eventCauseOwnCharacter&&(!causer||causer.owner!==o||this.card(causer).type!=='character'))return false;return old.condition.call(this,o,source,c,ctx);};
 P.spec=function(u){const sp=old.spec.call(this,u),tax=this.currentMods(u).find(m=>m.targetTax);return tax&&this.state.active!==u.owner?{...sp,targetTax:tax.targetTax}:sp;};
 P.deploy=function(u,...args){const from=this.locate(u.uid)?.zone,result=old.deploy.call(this,u,...args);if(from==='grave'&&this.card(u).type==='character')this.mark(u.owner,'graveCharacterEntered');if(from==='hand'&&u.enteredViaEffect&&this.named(u,'樱 遥'))this.state.players[u.owner].freeSakura=true;return result;};
 P.beginTurn=function(o){for(const p of this.state.players)p.freeSakura=false;return old.beginTurn.call(this,o);};
 P._act=function(o,a){const u=a.type==='play'&&!this.state.pending?this.locate(a.uid)?.u:null,from=u&&this.locate(u.uid)?.zone,ap=u?(a.raid?this.raidAPCost(u):this.apCost(u)):null;const result=old._act.call(this,o,a);if(u&&from==='hand'&&ap===0&&this.named(u,'樱 遥')){this.state.players[o].freeSakura=true;this.state.players[o].freeRaidNames??=[];if(!this.state.players[o].freeRaidNames.includes('樱 遥'))this.state.players[o].freeRaidNames.push('樱 遥');}return result;};
 P.moveOff=function(u,dest,retire=false,meta={}){const loc=this.locate(u.uid),sp=this.spec(u),field=FIELD.includes(loc?.zone);
  if(field&&meta.reason==='battle'&&u.mods.some(m=>m.frontierBattleProtect))return false;
  if(field&&sp.narakuReturn&&u.under.filter(x=>x.faceDown).length>=2){const n=u.under.filter(x=>x.faceDown).length,bases=u.under.filter(x=>!x.faceDown&&this.requiredEnergy(x,'under')<=2).map(x=>x.uid),ok=old.moveOff.call(this,u,'hand',false,meta);if(ok&&n>=3)this.queueTrigger([{op:'selectMany',pool:bases.filter(id=>this.locate(id)?.zone==='grave'),min:0,max:1,each:[{op:'deploy',ready:false}]}],{owner:u.owner,source:u.uid});return ok;}
  if(field&&retire&&!meta.ignoreReplace&&this.card(u).features.includes('狮子头连')&&!this.named(u,'兔耳山 丁子')&&this.state.players[u.owner].front.some(x=>this.spec(x).lionRetireReplacement)){
   if(!u.retirePending){u.retirePending=true;this.add({op:'retireReplacement',target:u.uid,dest,meta,replacements:[{kind:'lion',uid:u.uid}]},{owner:u.owner,source:u.uid});}return false;
  }
  return old.moveOff.call(this,u,dest,retire,meta);
 };
 P.restTaxApplies=function(u,o,source){const src=this.locate(source)?.u;return u.owner!==o&&FIELD.includes(this.locate(u.uid)?.zone)&&this.state.active!==u.owner&&this.spec(u).targetRestTax&&src&&['character','event'].includes(this.card(src).type)&&this.locate(source)?.zone!=='check';};
 P.restTaxPool=function(o,source){return this.targets({zone:'front',ready:true,minBP:3000},o,source).filter(x=>this.canRest(x,o,source));};
 P.canSelect=function(u,o,source){if(this.restTaxApplies(u,o,source)&&!this.restTaxPool(o,source).length)return false;return old.canSelect.call(this,u,o,source);};
 P.resolve=function(value){const q=this.state.pending,op=q?.op||{},u=['target','many'].includes(q?.kind)?this.locate(value)?.u:null;
  if(u&&this.restTaxApplies(u,op.owner,op.source)){this.state.pending=null;this.add({op:'restPayment',filter:{zone:'front',ready:true,minBP:3000},amount:1,optional:false,then:[{op:'resumeRestTax',pending:q,value}]},op);return;}
  if(q?.kind==='retireReplacement'&&value.startsWith('replace:')&&op.replacements[+value.split(':')[1]]?.kind==='lion'){
   this.state.pending=null;const x=this.locate(op.target)?.u;if(x){delete x.retirePending;const peel=y=>{for(const child of [...y.under,...y.attachments]){peel(child);this.moveOff(child,'removed',false,{ignoreReplace:true});}};peel(x);const ok=this.moveOff(x,'removed',false,{...op.meta,ignoreReplace:true});if(ok&&op.resume)this.add(op.resume.jobs,op.resume.ctx);}return;
  }
  return old.resolve.call(this,value);
 };
 P.runAdvanced=function(op){const s=this.state,o=op.owner,p=s.players[o],source=this.locate(op.source)?.u,u=this.locate(op.target||op.source)?.u;
  switch(op.op){
   case 'rest':case 'restThen':{const before=u?.ready,result=old.runAdvanced.call(this,op);if(before&&u&&!u.ready){if(u.owner===o)u.ownRestTurn=s.turn;this.emit('effectRest',{owner:u.owner,uid:u.uid,card:u,causeSource:op.source});}return result;}
   case 'restPayment':{const pool=this.targets(op.filter,o,op.source).filter(x=>x.ready&&this.canRest(x,o,op.source));if(pool.length<op.amount)return;const next={op:'selectMany',pool:pool.map(x=>x.uid),min:op.amount,max:op.amount,each:[{op:'rest'}],requireSuccess:true,then:op.then};this.add(op.optional?{op:'optional',then:[next]}:next,op);return;}
   case 'resumeRestTax':this.state.pending=op.pending;return old.resolve.call(this,op.value);
   case 'grantTargetTax':if(u)this.modifier(u,{targetTax:op.amount},op);return;
   case 'keyword':if(op.key==='battleProtected'){if(u)u.mods.push({frontierBattleProtect:true});return;}break;
   case 'battleResolve':{const a=this.locate(s.battle?.attacker)?.u,b=this.locate(op.blocker)?.u,won=!!a&&!!b&&this.bp(a)>=this.bp(b),result=old.runAdvanced.call(this,op);if(a){a.lastBattle={...a.lastBattle,won};if(!b)this.emit('unblocked',{owner:a.owner,uid:a.uid,card:a});if(won)this.emit('attackWin',{owner:a.owner,uid:a.uid,card:a});}return result;}
   case 'battleEnd':for(let owner=0;owner<2;owner++)for(const x of this.field(owner))x.mods=x.mods.filter(m=>!m.frontierBattleProtect);break;
   case 'moveOtherLine':if(u&&FIELD.includes(this.locate(u.uid)?.zone))this.add({op:'moveLine',dest:this.locate(u.uid).zone==='front'?'energy':'front'},op);return;
   case 'selfRetireAtMainEnd':if(op.useTarget&&u){u.mods.push({retireMain:true});return;}break;
   case 'optionalMill':this.add({op:'mill',amount:op.max,optional:true},op);return;
   case 'attachFromZone':{const hosts=op.selfHost?(source&&FIELD.includes(this.locate(source.uid)?.zone)?[source]:[]):this.targets({zone:'field',...op.host},o,op.source);if(!hosts.length)return;this.add({op:'choose',filter:{zone:op.zone,...op.filter},optional:false,then:[op.selfHost?{op:'putUnderFixed',host:source.uid}:{op:'chooseUnderHost',filter:op.host,faceDown:true}]},op);return;}
   case 'putUnderFixed':{const at=u&&this.locate(u.uid),host=this.locate(op.host)?.u;if(at&&host&&FIELD.includes(this.locate(host.uid)?.zone)){at.list.splice(at.index,1);u.faceDown=true;host.under.push(u);}return;}
   case 'chooseUnderHostOptional':if(u)this.add({op:'choose',filter:{zone:'field',...op.filter},optional:true,then:[{op:'putChosenUnder',card:u.uid,faceDown:true}]},op);return;
   case 'handUnderOrGrave':{const jobs=[{label:'置于场外',ops:[{op:'moveThen',dest:'grave'}]}];if(this.targets({zone:'field',...op.host},o,op.source).length)jobs.push({label:'置于奈落下方',ops:[{op:'chooseUnderHost',filter:op.host,faceDown:true}]});this.add({op:'choose',filter:{zone:'hand',anyType:true},optional:false,then:[{op:'modes',items:jobs}]},op);return;}
   case 'peekUnder':if(p.deck.length){const x=p.deck.shift();p.looked.push(x);const jobs=[{label:'放回卡组最上方',ops:[{op:'moveThen',target:x.uid,dest:'deck',top:true}]}];if(this.targets({zone:'field',...op.host},o,op.source).length)jobs.push({label:'置于奈落下方',ops:[{op:'chooseUnderHost',target:x.uid,filter:op.host,faceDown:true}]});this.add({op:'modes',items:jobs},op);}return;
   case 'opponentEventsBottom':this.add({op:'selectMany',filter:{zone:'grave',type:'event',anyType:true},min:Math.min(op.amount,s.players[1-o].grave.filter(x=>this.card(x).type==='event').length),max:op.amount,each:[{op:'moveThen',dest:'deck'}]},{...op,owner:1-o});return;
   case 'routeToDeck':this.add({op:'deckTopBottom',chooserWhen:op.selfChooser},op);return;
  }
  return old.runAdvanced.call(this,op);
 };
}
const api={install};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UAFrontier=api;
})(globalThis);
