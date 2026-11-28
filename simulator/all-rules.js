(function(root){'use strict';
const FIELD=['front','energy'],copy=x=>JSON.parse(JSON.stringify(x));
function install(Game){const P=Game.prototype;if(P.allRules)return;P.allRules=true;const old={};for(const k of ['condition','matches','value','keyword','requiredEnergy','hasEnergy','canRaid','canSelect','handTax','protected','frontAllowed','placements','playActions','activatedActions','_act','deploy','performMove','movePlan','emit','ready','moveOff','stateCheck','resolve','runAdvanced'])old[k]=P[k];
 P.allBase=function(u){return u?.under.find(x=>!x.faceDown);};
 P.allCostSum=function(o){return this.field(o).filter(x=>this.card(x).type==='character').reduce((n,x)=>n+Math.max(this.requiredEnergy(x),this.spec(x).allAlternateCost||0),0);};
 P.condition=function(o,source,c={},ctx={}){if(!Object.keys(c).some(k=>k.startsWith('all')||k==='sourceHasEnergy'||k==='enteredByEffect'))return old.condition.call(this,o,source,c,ctx);const u=this.locate(source)?.u,p=this.state.players[o],e=this.state.players[1-o],base=this.allBase(u);
  if(c.sourceHasEnergy&&(!u||!this.hasEnergy(o,this.card(u),u)))return false;
  if(c.enteredByEffect&&!(u?.enteredViaEffect&&this.locate(u.enteredBy)?.owner===o))return false;
  if(c.allBlocker){const b=this.locate(this.state.battle?.allBlocker)?.u;if(!b||!this.matches(b,c.allBlocker,o,source))return false;}
  if(c.allRaidBaseFeature&&(!base||!this.card(base).features.includes(c.allRaidBaseFeature)))return false;
  if(c.allBasePrintedBPAtLeast!=null&&(!base||this.card(base).bp<c.allBasePrintedBPAtLeast))return false;
  if(c.allSourceRaided&&!base||c.allEnteredFrom&&u?.allEnteredFrom!==c.allEnteredFrom||c.allRetiredInBattle&&ctx.retireReason!=='battle'||c.allMovedByOwnEffect&&!(ctx.movedBy===o&&ctx.causeSource))return false;
  if(c.allTargetEnteredFrom&&this.locate(ctx.target)?.u.allEnteredFrom!==c.allTargetEnteredFrom)return false;
  if(c.allSourceMoved&&u?.movedTurn!==this.state.turn||c.allTotalEnergyAtLeast!=null&&this.allCostSum(o)<c.allTotalEnergyAtLeast)return false;
  if(c.allFewerReadyFront&&p.front.filter(x=>x.ready).length>=e.front.filter(x=>x.ready).length)return false;
  return old.condition.call(this,o,source,c,ctx);
 };
 P.matches=function(u,f={},o,source){const src=this.locate(source)?.u,ctx=this._effectContext||{};
  if(f.allBelowSourceBy!=null&&(!src||this.bp(u)>this.bp(src)-f.allBelowSourceBy))return false;
  if(f.excludeNameContains&&this.names(u).some(n=>n.includes(f.excludeNameContains)))return false;
  if(f.allExcludeChosenName){const x=this.locate(ctx.chosen)?.u;if(x&&this.names(x).some(n=>this.named(u,n)))return false;}
  if(f.allBPMatchesSelectedPrinted){const x=this.locate(ctx.selected?.[0]||ctx.chosen)?.u;if(!x||this.bp(u)!==this.card(x).bp)return false;}
  const alt=this.card(u).spec.allAlternateCost;
  if(alt!=null&&(f.cost!=null||f.minCost!=null||f.maxCost!=null)){const choices=[this.requiredEnergy(u),alt];if(!choices.some(n=>(f.cost==null||n===f.cost)&&(f.minCost==null||n>=this.value(f.minCost,o,source,ctx))&&(f.maxCost==null||n<=this.value(f.maxCost,o,source,ctx))))return false;const z={...f};delete z.cost;delete z.minCost;delete z.maxCost;return old.matches.call(this,u,z,o,source);}
  return old.matches.call(this,u,f,o,source);
 };
 P.value=function(v,o,source,ctx={}){if(v?.allConditionValue){const d=v.allConditionValue;return this.value(this.condition(o,source,d.when,ctx)?d.yes:d.no,o,source,ctx);}if(v?.allSourceBP){const u=this.locate(source)?.u;return Math.floor((u?this.bp(u):0)/(v.divisor||1));}if(v?.allUnique)return new Set(this.targets(v.allUnique,o,source).map(x=>this.card(x)[v.by])).size*(v.multiplier??1);return old.value.call(this,v,o,source,ctx);};
 P.keyword=function(u,k){let v=old.keyword.call(this,u,k);if(!FIELD.includes(this.locate(u.uid)?.zone))return v;
  if(k==='mustAttack')for(const x of this.state.players[1-u.owner].front){const raw=this.card(x).spec;if(!raw.allForceEnemyAttack&&!raw.raidSpec?.allForceEnemyAttack)continue;const f=this.spec(x).allForceEnemyAttack;if(f&&(f===true||this.condition(x.owner,x.uid,f)))v=true;}
  if(k==='damage'){const d=this.spec(u).allDamagePerFeature;if(d)v=1+this.targets({zone:d.zone,feature:d.feature},u.owner,u.uid).length+(this.keyword(u,'damageBonus')||0);}
  if(k==='step'&&!this._allAuraKeyword){this._allAuraKeyword=true;try{for(const x of this.field(u.owner)){if(!this.card(x).spec.allKeywordAura)continue;const a=this.spec(x).allKeywordAura;if(a&&a.keywords?.[k]!=null&&this.condition(x.owner,x.uid,a.when)&&this.matches(u,a.filter,u.owner,x.uid))v=a.keywords[k];}}finally{this._allAuraKeyword=false;}}
  return v;
 };
 P.requiredEnergy=function(u,z){let n=old.requiredEnergy.call(this,u,z);if(this._costFilter)return n;const zone=z||this.locate(u.uid)?.zone;
  if(!this._allEnergyAura){this._allEnergyAura=true;try{for(const x of this.field(u.owner)){if(!this.card(x).spec.allEnergyAura)continue;const a=this.spec(x).allEnergyAura;if(a&&(!a.zone||this.locate(x.uid)?.zone===a.zone)&&(!a.handOnly||zone==='hand')&&(!a.ownTurn||this.state.active===u.owner)&&this.matches(u,{anyType:true,...a.filter},u.owner,x.uid))n-=a.amount;}}finally{this._allEnergyAura=false;}}
  const r=this.card(u).spec.allRaidBaseEnergy,b=this.locate(this._allRaidBase)?.u;if(r&&b&&this.card(b).features.includes(r.feature))n-=r.amount;return Math.max(0,n);
 };
 P.allRaidEnergy=function(u,b){const prev=this._allRaidBase;this._allRaidBase=b.uid;try{return this.hasEnergy(u.owner,this.card(u),u);}finally{this._allRaidBase=prev;}};
 P.canRaid=function(u,b){if(b&&this.keyword(b,'allCannotBeRaided'))return false;return old.canRaid.call(this,u,b);};
 P.canSelect=function(u,o,source){const src=this.locate(source)?.u,trig=this.locate(source)?.zone==='check'||this._effectContext?.effectTrigger;
  if(o!==u.owner&&FIELD.includes(this.locate(u.uid)?.zone))for(const x of this.state.players[u.owner].front){const raw=this.card(x).spec;if(!raw.allProtectFeature&&!raw.allProtectName&&!raw.raidSpec?.allProtectFeature&&!raw.raidSpec?.allProtectName)continue;const sp=this.spec(x);if(sp.allProtectFeature&&this.card(u).type==='character'&&this.card(u).features.includes(sp.allProtectFeature))return false;const a=sp.allProtectName;if(a&&this.named(u,a.name)&&((trig&&a.kinds.includes('trigger'))||(!trig&&src&&a.kinds.includes(this.card(src).type))))return false;}
  return old.canSelect.call(this,u,o,source);
 };
 P.handTax=function(u,o,source){let n=old.handTax.call(this,u,o,source);const src=this.locate(source)?.u,trig=this.locate(source)?.zone==='check'||this._effectContext?.effectTrigger||this._resolvingTrigger;if(u.owner!==o&&FIELD.includes(this.locate(u.uid)?.zone)&&!trig&&src&&['character','event'].includes(this.card(src).type)){const groups=new Set();for(const x of this.field(u.owner)){const a=this.spec(x).allHandTaxAura;if(a&&(!a.zone||this.locate(x.uid)?.zone===a.zone)&&(a.ownTurn==null||(this.state.active===u.owner)===a.ownTurn)&&this.card(u).features.includes(a.feature)&&!groups.has(a.group)){n+=a.amount;groups.add(a.group);}}}return n;};
 P.protected=function(u){return this.currentMods(u).some(m=>m.key==='cannotRetire'&&m.value)||old.protected.call(this,u);};
 P.frontAllowed=function(u){if(this.spec(u).allMoveOnlySelf&&this._allMoveSource!==u.uid)return false;return old.frontAllowed.call(this,u);};
 P.performMove=function(u,to,op={}){if(to==='front'&&this.spec(u).allMoveOnlySelf&&(op.causeSource||op.source)!==u.uid)return;const prev=this._allMoveSource;this._allMoveSource=op.causeSource||op.source;try{return old.performMove.call(this,u,to,op);}finally{this._allMoveSource=prev;}};
 P.movePlan=function(o,a){for(const id of a.toFront||[]){const u=this.locate(id)?.u;if(u&&this.spec(u).allMoveOnlySelf)throw Error('此角色只能通过自己的效果进入前线');}return old.movePlan.call(this,o,a);};
 P.playActions=function(o){let out=old.playActions.call(this,o);out=out.filter(a=>{const u=this.locate(a.uid)?.u,gs=u&&this.card(u).spec.allPlayRestGroups;return !gs||gs.every(f=>this.targets({...f,ready:true},o,u.uid).some(x=>this.canRest?this.canRest(x,o,u.uid):true));});for(const u of this.state.players[o].hand)if(this.card(u).supported&&this.card(u).spec.allRaidBaseEnergy&&this.apCost(u)<=this.state.players[o].ap)for(const b of this.field(o))if(this.canRaid(u,b)&&this.allRaidEnergy(u,b)){const z=this.locate(b.uid).zone;for(const place of [{dest:z},...(z==='energy'?this.placements(o,u,'front'):[])]){const a={type:'play',uid:u.uid,raid:b.uid,...place};if(!out.some(x=>JSON.stringify(x)===JSON.stringify(a)))out.push(a);}}return out;};
 P._act=function(o,a){const u=!this.state.pending&&a.uid&&this.locate(a.uid)?.u,prev=this._allRaidBase;if(u&&a.type==='play')this._allRaidBase=a.raid;try{const r=old._act.call(this,o,a);if(u&&a.type==='play'){if(this.card(u).features.includes('食材'))this.mark(o,'allIngredientPlayed');const gs=this.card(u).spec.allPlayRestGroups;if(gs){let jobs=[];for(const f of gs.toReversed())jobs=[{op:'restPayment',filter:{...f,ready:true},amount:1,optional:false,then:jobs}];this.add(jobs,{owner:o,source:u.uid});}}return r;}finally{this._allRaidBase=prev;}};
 P.deploy=function(u,dest,ready,replace,raid,details={}){const from=this.locate(u.uid)?.zone;u.allEnteredFrom=from;const r=old.deploy.call(this,u,dest,ready,replace,raid,details);if(from==='grave'&&this.card(u).type==='character')this.mark(u.owner,'allGraveCharacterEntered');return r;};
 P.allUnlockSource=function(id){for(const p of this.state.players)for(const x of [...p.front,...p.energy])x.allRestLocks=(x.allRestLocks||[]).filter(v=>v!==id);};
 P.emit=function(event,payload){if(event==='move'&&payload.from==='front'&&payload.to!=='front')this.allUnlockSource(payload.uid);if(event==='effectRest'){const x=this.locate(payload.uid)?.u,src=this.locate(payload.causeSource)?.u;if(x&&src?.owner===x.owner&&this.locate(x.uid)?.zone==='front')this.mark(x.owner,'allOwnFrontRested');}if(event==='attackPhaseEnd')for(const x of this.field(1-payload.owner))if(this.keyword(x,'allRetireEnemyAttackEnd'))this.queueTrigger([{op:'moveThen',dest:'grave',retire:true}],{owner:x.owner,source:x.uid});return old.emit.call(this,event,payload);};
 P.ready=function(u,reason){if(reason==='phase'&&(u.allRestLocks||[]).some(id=>this.locate(id)?.zone==='front'))return;return old.ready.call(this,u,reason);};
 P.moveOff=function(u,dest,retire=false,meta={}){const at=this.locate(u.uid),sp=this.spec(u),by=meta.owner??this._effectContext?.owner??u.owner,src=this._effectContext?.source,field=FIELD.includes(at?.zone);
  if(sp.allCapacityToGrave&&dest==='removed'&&['capacity','handLimit'].includes(meta.reason))dest='grave';
  if(field&&!meta.allIgnore&&meta.reason!=='capacity'&&sp.allLeaveToRemovedWhen&&dest!=='removed'&&this.condition(u.owner,u.uid,sp.allLeaveToRemovedWhen)){if(!u.retirePending){u.retirePending=true;this.add({op:'allLeaveReplace',target:u.uid,dest,retire,meta},{owner:u.owner,source:u.uid});}return false;}
  if(retire&&field&&!meta.allIgnore&&this.bp(u)>0&&by!==u.owner&&meta.reason!=='battle'&&this.state.active!==u.owner&&sp.allRetireSacrifice&&!this.turnUsed(u.owner,u.uid+':allSacrifice')){const pool=this.targets(sp.allRetireSacrifice,u.owner,u.uid).filter(x=>!this.protected(x));if(pool.length){if(!u.retirePending){u.retirePending=true;this.add({op:'allSacrificeReplace',target:u.uid,dest,retire,meta,pool:pool.map(x=>x.uid)},{owner:u.owner,source:u.uid});}return false;}}
  if(field&&retire&&sp.allRetireToRemoved){if(this.protected(u)&&this.bp(u)>0)return false;dest='removed';retire=false;}
  const r=old.moveOff.call(this,u,dest,retire,meta);if(r){if(at?.zone==='front')this.allUnlockSource(u.uid);if(field)u.allRestLocks=[];if(at?.zone==='hand'&&dest==='grave'&&src&&by===u.owner)this.mark(u.owner,'allOwnEffectDiscard');if(['life','check'].includes(at?.zone)&&dest==='grave')this.emit('allLifeDiscard',{owner:u.owner,uid:u.uid,card:copy(u)});}return r;
 };
 P.allFrontCapacity=function(o){return Math.max(0,4-this.state.players[o].front.reduce((n,x)=>n+(this.spec(x).allFrontCapacityPenalty||0),0));};
 P.stateCheck=function(){const r=old.stateCheck.call(this);for(let o=0;o<2;o++){const p=this.state.players[o];if(p.front.length>this.allFrontCapacity(o)&&!this.state.queue.some(x=>x.op==='allCapacity'&&x.owner===o)&&this.state.pending?.kind!=='allCapacity')this.add({op:'allCapacity',owner:o},{});}return r;};
 P.resolve=function(value){const q=this.state.pending,op=q?.op||{},o=q?.owner;if(q?.kind==='block'&&this.state.battle)this.state.battle.allBlocker=value==='pass'?null:value;
  if(q?.kind==='lifePick'){const src=this.locate(op.source||this.state.battle?.attacker)?.u;if(src&&this.card(src).type==='character')this.mark(src.owner,'allCharacterDamage');const ids=[...q.selected||[],value],supp=src&&this.spec(src).allSuppressDamageTriggers;if(ids.length>=op.amount&&supp)for(const id of ids){const x=this.locate(id)?.u;if(x)x.allSuppressedTriggers=copy(supp);}}
  if(q?.kind?.startsWith('all')){if(!q.options.includes(value))throw Error('无效效果选择');this.state.pending=null;const add=j=>this.quadAdd(j,op),u=this.locate(op.target)?.u;
   if(q.kind==='allDeckEnd'){if(u)add({op:'moveThen',dest:'deck',top:value==='top'});return;}
   if(q.kind==='allPeek'){const x=this.locate(op.card)?.u;if(value==='reveal'&&x&&this.locate(x.uid)?.zone==='deck'){const ctx=this.revealCard(x,op);if(op.take)this.moveOff(x,'hand');this.quadAdd(op.then||[],{...op,...ctx});}return;}
   if(q.kind==='allOpponentRetire'){if(value==='draw')add(op.otherwise);else {const x=this.locate(value)?.u;if(x)this.moveOff(x,'grave',true,{owner:o,reason:'effect'});}return;}
   if(q.kind==='allLeave'||q.kind==='allSacrifice'){if(!u)return;delete u.retirePending;if(value==='leave'){const r=this.moveOff(u,op.dest,op.retire,{...op.meta,allIgnore:true});if(r&&op.resume)this.quadAdd(op.resume.jobs,op.resume.ctx);}else if(value==='removed'){this.moveOff(u,'removed',false,{...op.meta,allIgnore:true});}else{const x=this.locate(value)?.u;if(x){this.turnUsed(o,u.uid+':allSacrifice',true);this.moveOff(x,'grave',true,{owner:o,reason:'effect',allIgnore:true});}}return;}
   if(q.kind==='allCapacity'){const x=this.locate(value)?.u;if(x)this.moveOff(x,'removed',false,{owner:o,reason:'capacity'});add({op:'allCapacity'});return;}
  }
  return old.resolve.call(this,value);
 };
 P.runAdvanced=function(op){const s=this.state,o=op.owner,p=s.players[o],src=this.locate(op.source)?.u,u=this.locate(op.target||op.source)?.u,add=j=>this.quadAdd(j,op);
  switch(op.op){
   case 'lock':if(u)u.lock=(u.lock||0)+(op.count||1);return;
   case 'routeToDeck':if(op.dest){add({op:'moveThen',dest:'deck',top:op.dest==='top'});return;}break;
   case 'putChosenUnder':if(op.cardFromSource)op={...op,card:op.source};break;
   case 'moveThen':{const r=old.runAdvanced.call(this,op),rep=s.queue.find(x=>['allLeaveReplace','allSacrificeReplace'].includes(x.op)&&x.target===u?.uid);if(rep)rep.resume={jobs:op.then||[],ctx:copy(op)};if(op.faceUp&&u&&this.locate(u.uid)?.zone==='life')u.faceUp=true;return r;}
   case 'swap':{if([src,u].some(x=>x&&this.spec(x).allMoveOnlySelf&&(op.causeSource||op.source)!==x.uid&&this.locate(x.uid)?.zone==='energy'))return;const prev=this._allMoveSource;this._allMoveSource=op.causeSource||op.source;try{return old.runAdvanced.call(this,op);}finally{this._allMoveSource=prev;}}
   case 'declareBlock':{const r=old.runAdvanced.call(this,op),a=this.locate(s.battle?.attacker)?.u,q=s.pending,max=a&&this.keyword(a,'allMustBlockMax');if(max!=null&&q?.kind==='block'){const xs=q.options.filter(id=>id!=='pass'&&this.bp(this.locate(id).u)<=max);if(xs.length)q.options=xs;}return r;}
   case 'battleResolve':if(s.battle)s.battle.allBlocker=op.blocker;break;
   case 'battleEnd':{const b=this.locate(s.battle?.allBlocker)?.u,r=old.runAdvanced.call(this,op);if(b&&FIELD.includes(this.locate(b.uid)?.zone))this.queueTrigger(this.hookJobs(b,'onBlockEnd'),{owner:b.owner,source:b.uid});return r;}
   case 'triggerNext':{const r=old.runAdvanced.call(this,op),q=s.pending;if(q?.kind==='trigger')q.options=q.options.filter(x=>!x.endsWith(':activate')||!this.locate(x.split(':')[0])?.u.allSuppressedTriggers?.includes(this.card(this.locate(x.split(':')[0]).u).trigger));return r;}
   case 'raidTrigger':{const r=old.runAdvanced.call(this,op),q=s.pending;if(src&&this.card(src).spec.allRaidBaseEnergy&&q?.kind==='raidTrigger'){for(const b of this.field(o))if(this.canRaid(src,b)&&this.allRaidEnergy(src,b)){const z=this.locate(b.uid).zone;for(const place of [{dest:z},...(z==='energy'?this.placements(o,src,'front'):[])]){const a={raid:b.uid,...place};if(!q.raids.some(x=>JSON.stringify(x)===JSON.stringify(a))){q.raids.push(a);q.options.push('raid:'+(q.raids.length-1));}}}}return r;}
   case 'allLockWhileSource':if(u){add({op:'rest'});u.allRestLocks??=[];if(!u.allRestLocks.includes(op.source))u.allRestLocks.push(op.source);}return;
   case 'allRecoverFaceDown':{const pool=this.field(o).filter(x=>this.card(x).type==='character').flatMap(x=>x.under.filter(y=>y.faceDown)).map(x=>x.uid);if(pool.length)add({op:'selectMany',pool,min:0,max:1,each:[{op:'recover'}]});return;}
   case 'allEnemyDiscard':add({op:'opponentEffect',then:[{op:'discard',amount:op.amount||1}]});return;
   case 'allEnemyDraw':this.draw(1-o,op.amount||1);return;
   case 'allOpponentRetireOr':{const xs=this.targets({side:'enemy',zone:'front',...op.filter},o,op.source);this.prompt(1-o,'allOpponentRetire','退场一名符合条件的前线角色，或让对方抽牌',[...xs.map(x=>x.uid),'draw'],{op});return;}
   case 'allChooseEither':{const pool=[...new Set(op.filters.flatMap(f=>this.targets(f,o,op.source).filter(x=>this.canSelect(x,o,op.source)).map(x=>x.uid)))];if(pool.length)add({op:'selectMany',pool,min:op.optional?0:1,max:1,each:op.then});return;}
   case 'allTargetDeckEnd':if(u)this.prompt(op.chooserWhen&&this.condition(o,op.source,op.chooserWhen,op)?o:u.owner,'allDeckEnd','将选择的角色放到卡组顶部或底部',['top','bottom'],{op:{...op,target:u.uid},shown:[u.uid]});return;
   case 'allBottomReveal':{const x=p.deck.at(-1);if(!x)return;this.revealCard(x,op);this.moveOff(x,'looked');add({op:'arrange',pool:[x.uid],dests:op.dests});return;}
   case 'allSearchOrDraw':{const xs=p.deck.splice(0,op.count);p.looked.push(...xs);add({op:'selectMany',pool:xs.filter(x=>this.matches(x,op.filter,o,op.source)).map(x=>x.uid),min:0,max:1,each:[{op:'moveThen',dest:'hand',reveal:true}],then:[{op:'finishLooked',shown:xs.map(x=>x.uid)},{op:'if',when:{not:{selectedAtLeast:1}},then:[{op:'draw',amount:1}]}]});return;}
   case 'allSwapPair':add({op:'choose',filter:{zone:'front',...op.front},optional:false,then:[{op:'allSwapOther',filter:op.energy}]});return;
   case 'allSwapOther':add({op:'choose',filter:{zone:'energy',...op.filter},optional:false,then:[{op:'swapWith',other:op.target,causeSource:op.source}]});return;
   case 'allRevealTake':{const x=p.deck[0];if(!x)return;const match=this.matches(x,{anyType:true,...op.filter},o,op.source);this.revealCard(x,op);if(!op.onlyMatch||match)this.moveOff(x,'hand');if(op.discardIfMismatch&&!match)add({op:'discard',amount:1});return;}
   case 'allSearchGroups':{const xs=p.deck.splice(0,op.count);p.looked.push(...xs);add({op:'allSearchGroupNext',shown:xs.map(x=>x.uid),filters:op.filters,index:0});return;}
   case 'allSearchGroupNext':{if(op.index>=op.filters.length){add({op:'finishLooked',shown:op.shown});return;}const pool=op.shown.filter(id=>this.locate(id)?.zone==='looked'&&this.matches(this.locate(id).u,{anyType:true,...op.filters[op.index]},o,op.source));add({op:'selectMany',pool,min:0,max:1,each:[{op:'moveThen',dest:'hand',reveal:true}],then:[{...op,index:op.index+1}]});return;}
   case 'allPeekReveal':{const x=p.deck[0];if(!x)return;const match=this.matches(x,{anyType:true,...op.filter},o,op.source);this.prompt(o,'allPeek','确认牌顶；符合条件时可以公开发动效果',match?['reveal','skip']:['skip'],{op:{...op,card:x.uid},shown:[x.uid]});return;}
   case 'allBothPeek':add([{op:'allPeekReveal',filter:{noTrigger:true},take:true,then:[]},{op:'opponentEffect',then:[{op:'allPeekReveal',filter:{noTrigger:true},take:true,then:[]}]}]);return;
   case 'allOpponentGraveBottom':add({op:'opponentEffect',then:[{op:'choose',filter:{zone:'grave',anyType:true},optional:true,then:[{op:'moveThen',dest:'deck'}]}]});return;
   case 'allInspectEventMill':{const xs=p.deck.splice(0,op.count);p.looked.push(...xs);add({op:'selectMany',pool:xs.filter(x=>this.matches(x,{anyType:true,...op.filter},o,op.source)).map(x=>x.uid),min:0,max:1,each:[{op:'if',when:{target:{type:'event'}},then:[{op:'moveThen',dest:'grave',reveal:true}],else:[{op:'moveThen',dest:'hand',reveal:true},{op:'discard',amount:1}]}],then:[{op:'finishLooked',shown:xs.map(x=>x.uid)}]});return;}
   case 'allLifeHandThen':add({op:'lifeToHand',then:op.then});return;
   case 'allSameBPRetire':{const xs=this.targets({side:'enemy',zone:'front',maxBP:op.maxBP},o,op.source).filter(x=>this.canSelect(x,o,op.source)),pool=xs.filter(x=>xs.filter(y=>this.bp(y)===this.bp(x)).length>=op.amount);if(pool.length)add({op:'choose',filter:{side:'enemy',zone:'front',uids:pool.map(x=>x.uid)},optional:false,then:[{op:'allSameBPContinue',amount:op.amount}]});return;}
   case 'allSameBPContinue':if(u){const pool=this.targets({side:'enemy',zone:'front'},o,op.source).filter(x=>this.bp(x)===this.bp(u)&&x.uid!==u.uid).map(x=>x.uid);add({op:'selectMany',pool,min:op.amount-1,max:op.amount-1,each:[{op:'moveThen',dest:'grave',retire:true}],then:[{op:'moveThen',target:u.uid,dest:'grave',retire:true}]});}return;
   case 'allRecoverBottomBase':{const base=op.retiredUnder?.find(x=>!x.faceDown);if(base&&this.locate(base.uid)?.zone==='grave')add({op:'recover',target:base.uid});return;}
   case 'allLeaveReplace':this.prompt(o,'allLeave','将离场替换为置于移除区？',['removed','leave'],{op});return;
   case 'allSacrificeReplace':this.prompt(o,'allSacrifice','退场一只寄生昆虫，替换本次退场？',[...op.pool,'leave'],{op});return;
   case 'allCapacity':if(p.front.length>this.allFrontCapacity(o))this.prompt(o,'allCapacity','前线容量减少，选择移除的角色',p.front.map(x=>x.uid),{op});return;
  }
  return old.runAdvanced.call(this,op);
 };
}
if(typeof module!=='undefined'&&module.exports)module.exports={install};else root.UAAll={install};
})(globalThis);
