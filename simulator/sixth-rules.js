(function(root){'use strict';
const FIELD=['front','energy'],copy=x=>JSON.parse(JSON.stringify(x));
function install(Game){const P=Game.prototype;if(P.sixthRules)return;P.sixthRules=true;const old={};for(const k of ['condition','matches','value','requiredEnergy','apCost','canSelect','handTax','frontAllowed','placements','deploy','performMove','beginTurn','_act','emit','moveOff','resolve','runAdvanced'])old[k]=P[k];
 P.sixthAmmo=function(o,characters=false){return this.field(o).filter(x=>!characters||this.card(x).type==='character').flatMap(x=>x.under.filter(y=>y.faceDown));};
 P.condition=function(o,source,c={},ctx={}){const p=this.state.players[o],e=this.state.players[1-o],u=this.locate(source)?.u;
  if(c.sixthSpace&&this.state.players[c.sixthSpace.side==='enemy'?1-o:o][c.sixthSpace.zone].length>=4)return false;
  if(c.sixthEqualEnergy&&Object.values(this.energy(o)).reduce((a,b)=>a+b,0)!==Object.values(this.energy(1-o)).reduce((a,b)=>a+b,0))return false;
  if(c.sixthCharactersAtMostEnemy&&this.field(o).filter(x=>this.card(x).type==='character').length>this.field(1-o).filter(x=>this.card(x).type==='character').length)return false;
  if(c.sixthTargetCostBelowSource){const t=this.locate(ctx.target)?.u;if(!u||!t||this.requiredEnergy(t)>=this.requiredEnergy(u))return false;}
  if(c.sixthOtherAttacks&&(p.sixthAttacks||[]).filter(x=>x.uid!==source&&x.cost<=c.sixthOtherAttacks.maxCost).length<c.sixthOtherAttacks.min)return false;
  if(c.sixthPlayedEventMax!=null&&!(p.sixthEvents||[]).some(n=>n<=c.sixthPlayedEventMax))return false;
  if(c.sixthFrontRested&&u?.sixthFrontRestTurn!==this.state.turn||c.sixthEventFrontRest&&!ctx.event?.sixthOwnFront)return false;
  if(c.sixthUnderAtLeast!=null&&this.sixthAmmo(o).length<c.sixthUnderAtLeast||c.sixthDiscarded&&!p.sixthDiscarded)return false;
  if(c.sixthRaidedHadAmmo&&!u?.sixthRaidedHadAmmo||c.sixthRaidBaseBP!=null&&(u?.sixthRaidBaseBP||0)<c.sixthRaidBaseBP)return false;
  return old.condition.call(this,o,source,c,ctx);
 };
 P.matches=function(u,f={},o,source){const src=this.locate(source)?.u;
  if(f.sixthBelowOtherMax&&this.bp(u)>=Math.max(0,...this.field(o).filter(x=>x.uid!==source&&this.card(x).type==='character').map(x=>this.bp(x))))return false;
  if(f.sixthEventAffordable&&this.apCost(u)>this.state.players[o].ap||f.sixthMoved&&u.movedTurn!==this.state.turn)return false;
  return old.matches.call(this,u,f,o,source);
 };
 P.value=function(v,o,source,ctx={}){if(v?.sixthRemovedOnOwnTurn)return this.state.active===o?this.state.players[o].removed.length:0;if(v?.sixthUnderCount)return this.sixthAmmo(o).length;return old.value.call(this,v,o,source,ctx);};
 P.requiredEnergy=function(u,z){let n=old.requiredEnergy.call(this,u,z);if(this._costFilter)return n;const zone=z||this.locate(u.uid)?.zone;if(FIELD.includes(zone))n+=this.currentMods(u).reduce((n,m)=>n+(m.sixthEnergyCost||0),0);if(zone==='hand')for(const d of this.state.players[u.owner].sixthEntryDiscounts||[])if(this.named(u,d.name))n-=d.energy;return Math.max(0,n);};
 P.apCost=function(u){let n=old.apCost.call(this,u),name=this.card(u).spec.sixthNamedEventDiscount;if(name&&this.field(u.owner).some(x=>this.named(x,name)))n--;return Math.max(0,n);};
 P.sixthTax=function(u,o,source){const src=this.locate(source)?.u,trig=this.locate(source)?.zone==='check'||this._effectContext?.effectTrigger||this._resolvingTrigger;return u.owner!==o&&FIELD.includes(this.locate(u.uid)?.zone)&&src&&!trig&&['character','event'].includes(this.card(src).type)?Number(this.keyword(u,'sixthTargetTax')||0):0;};
 P.canSelect=function(u,o,source){const src=this.locate(source)?.u,trig=this.locate(source)?.zone==='check'||this._effectContext?.effectTrigger||this._resolvingTrigger;
  if(u.owner!==o&&FIELD.includes(this.locate(u.uid)?.zone)){
   if(this.card(u).type==='character'&&this.state.players[u.owner].front.some(x=>this.spec(x).sixthCinderellaShield)&&!this.named(u,'灰姑娘'))return false;
   if(this.keyword(u,'sixthCharacterTriggerShield')&&(trig||src&&this.card(src).type==='character'))return false;
   if(this.spec(u).sixthNonRaidProtection&&this.state.active!==u.owner&&!trig&&src&&this.card(src).type==='character'&&!src.under.some(x=>!x.faceDown))return false;
   if(this.sixthTax(u,o,source)>this.state.players[o].ap)return false;
  }return old.canSelect.call(this,u,o,source);
 };
 P.handTax=function(u,o,source){let n=old.handTax.call(this,u,o,source);if(u.owner===o||!FIELD.includes(this.locate(u.uid)?.zone))return n;const src=this.locate(source)?.u,trig=this.locate(source)?.zone==='check'||this._effectContext?.effectTrigger||this._resolvingTrigger;
  if(this.spec(u).sixthEventHandTax&&!trig&&src&&this.card(src).type==='event')n++;
  if(this.card(u).type==='character'&&!this.named(u,'小红帽')&&this.state.players[u.owner].front.some(x=>this.named(x,'小红帽'))&&this.state.players[u.owner].sixthRedHoodShield)n++;
  return n;
 };
 P.frontAllowed=function(u){if(this.spec(u).sixthEffectOnlyFront&&!this._sixthEffectPlacement)return false;return old.frontAllowed.call(this,u);};
 P.placements=function(o,u,dest){return old.placements.call(this,o,u,dest).filter(a=>a.dest!=='front'||!this.card(u).spec.sixthEffectOnlyFront||this._sixthEffectPlacement);};
 P.deploy=function(u,dest,ready,replace,raid,details={}){const base=raid&&this.locate(raid)?.u;if(dest==='front'&&this.card(u).spec.sixthEffectOnlyFront&&!details.effect&&!this._sixthEffectPlacement)throw Error('此卡只能通过效果进入前线');u.sixthRaidBaseBP=base?this.bp(base):0;if(base)base.sixthRaidedHadAmmo=base.under.some(x=>x.faceDown);const prev=this._sixthEffectPlacement;this._sixthEffectPlacement=prev||!!details.effect;let r;try{r=old.deploy.call(this,u,dest,ready,replace,raid,details);}finally{this._sixthEffectPlacement=prev;}this.state.players[u.owner].sixthEntryDiscounts=(this.state.players[u.owner].sixthEntryDiscounts||[]).filter(x=>!this.named(u,x.name));return r;};
 P.performMove=function(u,dest,op){if(op?.owner!==u.owner&&this.keyword(u,'sixthNoEnemyMove'))return;const prev=this._sixthEffectPlacement;this._sixthEffectPlacement=true;try{return old.performMove.call(this,u,dest,op);}finally{this._sixthEffectPlacement=prev;}};
 P.beginTurn=function(o){for(const p of this.state.players){p.sixthAttacks=[];p.sixthEvents=[];p.sixthDiscarded=false;p.sixthEntryDiscounts=[];}this.state.players[o].sixthRedHoodShield=false;return old.beginTurn.call(this,o);};
 P._act=function(o,a){const clean=!this.state.pending,u=clean&&a.uid&&this.locate(a.uid)?.u;if(clean&&a.type==='play'&&u){const name=this.card(u).spec.sixthNamedEventDiscount;u.sixthNamedDiscountApplied=!!name&&this.field(o).some(x=>this.named(x,name));}if(clean&&a.type==='attack'&&u){this.state.players[o].sixthAttacks??=[];this.state.players[o].sixthAttacks.push({uid:u.uid,cost:this.requiredEnergy(u)});}return old._act.call(this,o,a);};
 P.emit=function(event,payload){if(event==='effectRest'){const x=this.locate(payload.uid)?.u,src=this.locate(payload.causeSource)?.u;if(x&&src?.owner===x.owner&&this.locate(x.uid)?.zone==='front'){x.sixthFrontRestTurn=this.state.turn;payload={...payload,sixthOwnFront:true};}}
  if(event==='eventPlayed'){const x=this.locate(payload.uid)?.u;if(x){this.state.players[payload.owner].sixthEvents??=[];this.state.players[payload.owner].sixthEvents.push(this.requiredEnergy(x));}}
  return old.emit.call(this,event,payload);
 };
 P.moveOff=function(u,dest,retire=false,meta={}){const at=this.locate(u.uid),field=FIELD.includes(at?.zone),src=this.locate(this._effectContext?.source)?.u,by=meta.owner??this._effectContext?.owner??u.owner;
  if(field&&by!==u.owner&&src&&meta.reason!=='battle'&&meta.reason!=='capacity'&&this.bp(u)>0){if(this.keyword(u,'sixthNoEnemyLeave')||dest==='hand'&&this.keyword(u,'sixthNoEnemyBounce'))return false;
   if(this.spec(u).sixthDollReplacement&&!meta.sixthIgnore&&!this.turnUsed(u.owner,u.uid+':doll')&&this.state.players[u.owner].hand.some(x=>this.named(x,'佩洛洛博士玩偶'))){if(!u.retirePending){u.retirePending=true;this.add({op:'sixthDollReplace',target:u.uid,dest,retire,meta},{owner:u.owner,source:u.uid});}return false;}
  }
  if(at?.zone==='resolving'&&dest==='grave'){if(this.card(u).spec.sixthZeroAPBottom&&u.playedAP===0)dest='deck';if(u.sixthRemoveUsed)dest='removed';}
  const r=old.moveOff.call(this,u,dest,retire,meta);if(r&&at?.zone==='hand'&&dest==='grave'&&src?.owner===u.owner){this.state.players[u.owner].sixthDiscarded=true;if(FIELD.includes(this.locate(src.uid)?.zone)&&this.card(src).features.includes('风纪委员会'))this.mark(u.owner,'sixthDisciplineDiscard');}return r;
 };
 P.resolve=function(value){const q=this.state.pending,op=q?.op||{},o=q?.owner,p=this.state.players[o];
  if(q?.kind?.startsWith('sixth')){if(!q.options.includes(value))throw Error('无效效果选择');this.state.pending=null;const add=j=>this.quadAdd(j,op);
   if(q.kind==='sixthDoubleMode'){if(value==='skip'){add({...op.original,sixthModeDone:true});return;}const x=this.locate(value)?.u;if(x?.ready&&x.under.some(y=>y.faceDown)){x.ready=false;this.emit('effectRest',{owner:o,uid:x.uid,causeSource:op.source,card:copy(x)});add({op:'selectMany',pool:x.under.filter(y=>y.faceDown).map(y=>y.uid),min:1,max:1,each:[{op:'moveThen',dest:'grave'}],then:[{...op.original,count:2,sixthModeDone:true}]});}return;}
   if(q.kind==='sixthOpponentRetire'){if(value==='draw'){add([{op:'draw',amount:3},{op:'discard',amount:1}]);return;}const x=this.locate(value)?.u;if(x&&!this.moveOff(x,'grave',true,{owner:x.owner,reason:'effect'}))add([{op:'draw',amount:3},{op:'discard',amount:1}]);return;}
   if(q.kind==='sixthDoll'){const x=this.locate(op.target)?.u;if(!x)return;delete x.retirePending;if(value==='leave'){const prev=this._effectContext;this._effectContext=op.resume?.ctx||prev;let ok;try{ok=this.moveOff(x,op.dest,op.retire,{...op.meta,sixthIgnore:true});}finally{this._effectContext=prev;}if(ok&&op.resume)this.quadAdd(op.resume.jobs,op.resume.ctx);}else{this.turnUsed(o,x.uid+':doll',true);add({op:'paySelect',filter:{zone:'hand',name:'佩洛洛博士玩偶',anyType:true},amount:1,optional:false});}return;}
  }
  const x=['target','many'].includes(q?.kind)?this.locate(value)?.u:null,by=op.owner??o;
  if(x){const tax=this.sixthTax(x,by,op.source);if(tax){if(this.state.players[by].ap<tax)throw Error('无法支付目标选择费用');this.state.players[by].ap-=tax;}
   if(this.locate(x.uid)?.zone==='grave'&&x.owner===by&&op.source&&this.card(x).spec.onGraveSelected?.length)this.queueTrigger(this.card(x).spec.onGraveSelected,{owner:x.owner,source:x.uid,frame:op.frame});
  }
  return old.resolve.call(this,value);
 };
 P.runAdvanced=function(op){const s=this.state,o=op.owner,p=s.players[o],src=this.locate(op.source)?.u,u=this.locate(op.target||op.source)?.u,add=j=>this.quadAdd(j,op);
  switch(op.op){
   case 'deploy':{const prev=this._sixthEffectPlacement;this._sixthEffectPlacement=true;try{return old.runAdvanced.call(this,op);}finally{this._sixthEffectPlacement=prev;}}
   case 'moveLine':if(u&&o!==u.owner&&this.keyword(u,'sixthNoEnemyMove'))return;break;
   case 'swap':{if([src,u].some(x=>x&&o!==x.owner&&this.keyword(x,'sixthNoEnemyMove')))return;const prev=this._sixthEffectPlacement;this._sixthEffectPlacement=true;try{return old.runAdvanced.call(this,op);}finally{this._sixthEffectPlacement=prev;}}
   case 'moveThen':{const at=u&&this.locate(u.uid),bp=u&&this.bp(u),r=old.runAdvanced.call(this,op),replacement=s.queue.find(x=>x.op==='sixthDollReplace'&&x.target===u?.uid);if(replacement)replacement.resume={jobs:op.then||[],ctx:{...op,chosen:u.uid,previousZone:at?.zone,selectionBP:bp}};return r;}
   case 'modes':if(!op.sixthModeDone&&!(op.used?.length)&&(op.count??1)===1&&op.items.length>=2&&s.active===o&&src&&this.card(src).type==='character'&&FIELD.includes(this.locate(src.uid)?.zone)){const xs=this.field(o).filter(x=>x.ready&&this.spec(x).sixthDoubleMode&&x.under.some(y=>y.faceDown));if(xs.length){this.prompt(o,'sixthDoubleMode','小阎王：休息并弃置一张素材，将此效果改为选择两项？',[...xs.map(x=>x.uid),'skip'],{op:{...op,original:copy(op)}});return;}}break;
   case 'battleResolve':{const a=this.locate(s.battle?.attacker)?.u,b=this.locate(op.blocker)?.u,win=a&&b&&this.bp(a)>=this.bp(b),lose=a&&b&&!win&&this.spec(a).sixthRetireOnAttackLoss;const r=old.runAdvanced.call(this,op);if(win)this.emit('sixthAttackWin',{owner:a.owner,uid:a.uid,card:copy(a)});if(lose)this.queueTrigger([{op:'moveThen',dest:'grave',retire:true}],{owner:a.owner,source:a.uid});return r;}
   case 'battleEnd':{const a=this.locate(s.battle?.attacker)?.u;if(a&&FIELD.includes(this.locate(a.uid)?.zone)&&this.named(a,'拉毗')&&!this.card(a).spec.raid&&a.under.some(x=>x.faceDown)&&!this.turnUsed(a.owner,'拉毗:小红帽追击')){const xs=s.players[a.owner].hand.filter(x=>this.card(x).spec.sixthHandRaidAfterAttack&&this.hasEnergy(a.owner,this.card(x),x)&&this.canRaid(x,a));if(xs.length)this.queueTrigger([{op:'choose',filter:{zone:'hand',uids:xs.map(x=>x.uid)},optional:true,then:[{op:'sixthHandRaid',base:a.uid}]}],{owner:a.owner,source:a.uid});}return old.runAdvanced.call(this,op);}
   case 'sixthConditional':if(u)this.modifier(u,{conditional:{when:op.when,keywords:op.keywords}},op);return;
   case 'sixthEnergyCost':if(u)this.modifier(u,{sixthEnergyCost:op.amount},op);return;
   case 'sixthDrawTo':this.draw(o,Math.max(0,op.amount-p.hand.length));return;
   case 'sixthEntryDiscount':p.sixthEntryDiscounts??=[];p.sixthEntryDiscounts.push({name:op.name,energy:op.energy});return;
   case 'sixthRedHoodShield':p.sixthRedHoodShield=true;return;
   case 'sixthDeckUnder':if(u&&FIELD.includes(this.locate(u.uid)?.zone))for(let i=0;i<op.amount&&p.deck.length;i++){const x=p.deck.shift();x.faceDown=true;u.under.push(x);}return;
   case 'sixthCopyOnPlay':if(u&&src)this.queueTrigger(copy(this.hookJobs(u,'onPlay')),{owner:o,source:op.source});return;
   case 'sixthRetiredBaseHand':{const ids=(op.retiredUnder||[]).filter(x=>!x.faceDown&&this.locate(x.uid)?.zone==='grave').map(x=>x.uid);if(ids.length)add({op:'selectMany',pool:ids,min:0,max:1,each:[{op:'recover'}]});return;}
   case 'sixthEnemyDiscard':if(s.players[1-o].hand.length)add({op:'selectMany',chooser:'enemy',filter:{side:'enemy',zone:'hand',anyType:true},min:1,max:1,each:[{op:'moveThen',dest:'grave'}],then:[{op:'if',when:{selectedFilter:{type:'character'}},then:op.thenCharacter}]});return;
   case 'sixthRecoverOrRaid':if(u)add({op:'modes',items:[{label:'加入手牌',ops:[{op:'recover'}]},...(this.field(o).some(x=>this.canRaid(u,x))?[{label:'进行突进',ops:[{op:'deploy',allowRaid:true,raidOnly:true}]}]:[])]});return;
   case 'sixthPlayGraveEvent':if(u&&this.card(u).type==='event'&&p.ap>=this.apCost(u)){const ap=this.apCost(u);p.ap-=ap;u.playedAP=ap;u.playedFrom='grave';u.sixthRemoveUsed=!!op.removeAfter;const discounts=p.discounts||[];p.discounts=discounts.filter(d=>!this.matches(u,{anyType:true,...d.filter,noDiscountRecursion:true},o,null));this.moveOff(u,'resolving');this.mark(o,'eventPlayed');p.fourEventCount=(p.fourEventCount||0)+1;p.playedNames??=[];p.playedNames.push(...this.names(u));this.emit('eventPlayed',{owner:o,uid:u.uid,card:copy(u)});this.startEffect([...(this.card(u).spec.onPlay||[]),{op:'eventCleanup'}],{owner:o,source:u.uid});}return;
   case 'sixthGraveRecycle':{const pool=this.targets({zone:'grave',anyType:true,...op.filter},o,op.source).map(x=>x.uid);if(pool.length<op.amount)return;const job={op:'selectMany',pool,min:op.amount,max:op.amount,each:[],then:[{op:'sixthGraveRecycleSelected',then:op.then}]};add(op.optional?{op:'optional',then:[job]}:job);return;}
   case 'sixthGraveRecycleSelected':add([...(op.then||[]),{op:'sixthRecycleFinish',ids:op.selected}]);return;
   case 'sixthRecycleFinish':add({op:'arrange',pool:op.ids.filter(id=>this.locate(id)?.zone==='grave'),dests:['bottom']});return;
   case 'sixthInspectMill':{const xs=p.deck.splice(0,op.count);p.looked.push(...xs);add({op:'selectMany',pool:xs.filter(x=>this.matches(x,{anyType:true,...op.filter},o,op.source)).map(x=>x.uid),min:0,max:1,each:[{op:'moveThen',dest:op.dest||'grave'}],then:[{op:'arrange',pool:xs.map(x=>x.uid),sixthOnlyLooked:true,dests:['top']}]});return;}
   case 'arrange':if(op.sixthOnlyLooked)op={...op,pool:op.pool.filter(id=>this.locate(id)?.zone==='looked')};break;
   case 'sixthOpponentRetireOrDraw':this.prompt(1-o,'sixthOpponentRetire','将自己一名前线角色退场，或让对手抽3弃1',[...s.players[1-o].front.filter(x=>this.card(x).type==='character').map(x=>x.uid),'draw'],{op});return;
   case 'sixthNamedEventTarget':add({op:'choose',filter:{zone:'field',...op.filter,extraAPUnlessName:src?.sixthNamedDiscountApplied?op.name:undefined},optional:false,then:[...(src?.sixthNamedDiscountApplied?[{op:'if',when:{not:{target:{name:op.name}}},then:[{op:'spendAP',amount:1}]}]:[]),...op.then]});return;
   case 'sixthSacrificeCostRemoval':if(src){const n=this.requiredEnergy(src);add({op:'moveThen',target:src.uid,dest:'grave',retire:true,then:[{op:'choose',filter:{side:'enemy',zone:'front',maxCost:n},optional:false,then:[{op:'moveThen',dest:'grave',retire:true}]}]});}return;
   case 'sixthDollReplace':this.prompt(o,'sixthDoll','弃置佩洛洛博士玩偶，替换本次离场？',['protect','leave'],{op});return;
   case 'sixthRestSelfThen':if(src?.ready)add({op:'optional',then:[{op:'restThen',target:src.uid,then:op.then}]});return;
   case 'sixthEdenRecover':if(src?.ready&&this.locate(op.event?.uid)?.zone==='grave')add({op:'optional',then:[{op:'restThen',target:src.uid,then:[{op:'choose',filter:{zone:'grave',anyType:true,uid:op.event.uid},optional:true,then:[{op:'recover'}]}]}]});return;
   case 'sixthAmmoPayment':{const pool=this.sixthAmmo(o,op.charactersOnly!==false).map(x=>x.uid);if(pool.length<op.amount)return;const job={op:'selectMany',pool,min:op.amount,max:op.amount,each:[{op:'moveThen',dest:'grave'}],then:op.then};add(op.optional?{op:'optional',then:[job]}:job);return;}
   case 'sixthAliceInspect':{const xs=p.deck.splice(0,4);p.looked.push(...xs);add({op:'sixthAliceChoice',shown:xs.map(x=>x.uid)});return;}
   case 'sixthAliceChoice':{const pool=this.sixthAmmo(o,true).map(x=>x.uid),base={op:'sixthAliceDeploy',shown:op.shown,maxCost:2};if(pool.length>=2)add({op:'modes',items:[{label:'不消耗弹药（能量2以下）',ops:[base]},{label:'消耗2张弹药（能量3以下）',ops:[{op:'sixthAmmoPayment',amount:2,optional:false,then:[{...base,maxCost:3}]}]}]});else add(base);return;}
   case 'sixthAliceDeploy':add({op:'selectMany',pool:op.shown.filter(id=>{const x=this.locate(id)?.u;return x&&this.matches(x,{color:'green',maxCost:op.maxCost,ap:1},o,op.source);}),min:0,max:1,each:[{op:'deploy',ready:false}],then:[{op:'finishLooked',shown:op.shown}]});return;
   case 'sixthHandUnder':{const hosts=op.fixed?(u?[u]:[]):this.targets({zone:'field',...op.filter},o,op.source);if(!hosts.length||!p.hand.length)return;add({op:'choose',filter:{zone:'hand',anyType:true},optional:false,then:[{op:'sixthHandUnderHost',hosts:hosts.map(x=>x.uid)}]});return;}
   case 'sixthHandUnderHost':if(u)add({op:'choose',filter:{zone:'field',uids:op.hosts},optional:false,then:[{op:'putChosenUnder',card:u.uid,faceDown:true}]});return;
   case 'sixthModerniaRemoval':add({op:'selectMany',purpose:'sixthModernia',filter:{zone:'hand',type:'event',anyType:true},min:0,max:p.hand.length,each:[{op:'moveThen',dest:'grave'}],then:[{op:'choose',filter:{side:'enemy',zone:'front',maxBP:{selection:'selectionCount',multiplier:1000,base:1000}},optional:true,then:[{op:'moveThen',dest:'grave',retire:true}]}]});return;
   case 'sixthMillRemoved':for(let i=0;i<op.amount&&p.deck.length;i++)this.moveOff(p.deck[0],'removed');return;
   case 'sixthAttachUsedEvent':if(src&&u&&this.locate(src.uid)?.zone==='resolving')this.fifthAttach(src,u);return;
   case 'sixthHandRaid':if(u&&this.locate(op.base)?.u){this.turnUsed(o,'拉毗:小红帽追击',true);add({op:'deploy',target:u.uid,allowRaid:true,raidOnly:true,raidBase:op.base});}return;
   case 'sixthDeployRaidBase':if(src){const xs=src.under.filter(x=>!x.faceDown);if(xs.length)add({op:'selectMany',pool:xs.map(x=>x.uid),min:0,max:1,each:[{op:'deploy',ready:false}]});}return;
   case 'sixthGatherAmmo':{const xs=this.sixthAmmo(o).filter(x=>this.locate(x.uid)?.parent!==op.source);if(xs.length)add({op:'selectMany',pool:xs.map(x=>x.uid),min:0,max:xs.length,each:[{op:'putUnderFixed',host:op.source}],then:[{op:'if',when:{selectedAtLeast:2},then:[{op:'source',then:[{op:'readyTarget'}]}]}]});return;}
   case 'sixthAmmoBoost':if(src)add({op:'selectMany',purpose:'sixthAmmoBoost',pool:src.under.filter(x=>x.faceDown).map(x=>x.uid),min:0,max:src.under.length,each:[{op:'moveThen',dest:'grave'}],then:[{op:'source',then:[{op:'buff',amount:{selection:'selectionCount',multiplier:500}}]}]});return;
   case 'sixthTopOne':add({op:'topOne',count:this.value(op.count,o,op.source)});return;
  }
  return old.runAdvanced.call(this,op);
 };
}
const api={install};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UASixth=api;
})(globalThis);
