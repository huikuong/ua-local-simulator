(function(root){'use strict';
const FIELD=['front','energy'],copy=x=>JSON.parse(JSON.stringify(x));
function install(Game){const P=Game.prototype;if(P.groupBRules)return;P.groupBRules=true;
 const old={};for(const k of ['add','condition','matches','value','keyword','hasEnergy','requiredEnergy','canSelect','canRest','canSnipe','handTax','ready','beginTurn','_act','deploy','placements','playActions','emit','moveOff','runAdvanced'])old[k]=P[k];
 const extraKeys=['gbMilledMatches','gbRevealedUid'];
 P.add=function(jobs,ctx={},front=true){const extra={};for(const k of extraKeys)if(this._effectContext?.[k]!==undefined)extra[k]=this._effectContext[k];return old.add.call(this,jobs,{...extra,...ctx},front);};
 P.gbAdd=function(jobs,op={},extra={}){const ctx={};for(const k of ['owner','source','target','event','selected','selectionCount','selectionBP','selectionCost','chosen','fromEffect','retiredUnder','retiredAttachments','previousZone','movedBy','effectTrigger','retireReason','retireBP','frame','selectionTracker','causeSource',...extraKeys])if(op[k]!==undefined)ctx[k]=op[k];return this.add(jobs,{...ctx,...extra});};
 P.gbFeatures=function(o,source,filter={}){return new Set(this.field(o).filter(x=>this.card(x).type==='character'&&(!filter.excludeSelf||x.uid!==source)).flatMap(x=>(this.card(x).features||'').split(/[,，/／]/).map(x=>x.trim()).filter(Boolean))).size;};
 P.gbCount=function(f,o,source,maximize=true){const xs=this.targets({...f,anyType:f.anyType??true},o,source);return xs.length+(maximize&&f.feature==='鬼人'&&(!f.side||f.side==='self')?xs.filter(x=>FIELD.includes(this.locate(x.uid)?.zone)&&this.spec(x).gbDoubleFeature==='鬼人').length:0);};
 P.condition=function(o,source,c={},ctx={}){if(!Object.keys(c).some(k=>k.startsWith('gb'))&&c.count?.filter?.feature!=='鬼人')return old.condition.call(this,o,source,c,ctx);const p=this.state.players[o],u=this.locate(source)?.u,ev=this.locate(ctx.event?.uid)?.u||ctx.event?.card,t=this.locate(ctx.target)?.u,chosen=this.locate(ctx.selected?.[0]||ctx.chosen)?.u;
  if(c.gbFeatures&&this.gbFeatures(o,source,c.gbFeatures)<c.gbFeatures.min||c.gbHandPlayedAtLeast!=null&&(p.gbHandPlayed||0)<c.gbHandPlayedAtLeast)return false;
  if(c.gbEventOtherLine&&(!ev||!u||this.locate(ev.uid)?.zone===this.locate(u.uid)?.zone)||c.gbEventIsSource&&ctx.event?.uid!==source||c.gbEventNotSource&&ctx.event?.uid===source||c.gbOutsideMove&&this.state.phase==='move')return false;
  if(c.gbEffectLeave&&(!['effect','effectMove'].includes(ctx.event?.reason||ctx.retireReason)||!FIELD.includes(ctx.previousZone)))return false;
  if(c.gbRetireReason&&ctx.retireReason!==c.gbRetireReason||c.gbMovedBySelf&&ctx.movedBy!==o)return false;
  if(c.gbChosenNoTrigger!=null&&(!chosen||(this.card(chosen).trigger==='none')!==c.gbChosenNoTrigger))return false;
  if(c.gbAttacker){const a=this.locate(this.state.battle?.attacker||ctx.event?.uid)?.u;if(!a||!this.matches(a,c.gbAttacker,o,source))return false;}
  if(c.gbRetiredSameLineName&&!p[ctx.previousZone]?.some(x=>this.named(x,c.gbRetiredSameLineName)))return false;
  if(c.gbSourceBelowPrinted&&(!u||this.bp(u)>=this.card(u).bp)||c.gbTargetNotSource&&(!t||t.uid===source))return false;
  if(c.gbOwnEffectEntry){const x=this.locate(u?.enteredBy)?.u;if(!u?.enteredViaEffect||x&&x.owner!==o||x&&!['character','event'].includes(this.card(x).type)&&!u.gbEntryTrigger)return false;}
  if(c.gbCauseFilter){const x=this.locate(ctx.causeSource)?.u;if(!x||c.gbCauseFilter.owner==='self'&&x.owner!==o||!this.matches(x,{anyType:true,...c.gbCauseFilter},o,source))return false;}
  if(c.gbRevealedFilter){const x=this.locate(ctx.gbRevealedUid)?.u;if(!x||!this.matches(x,{anyType:true,...c.gbRevealedFilter},o,source))return false;}
  if(c.count&&!c.count.uniqueBy&&c.count.filter?.feature==='鬼人'){const lo=this.gbCount(c.count.filter,o,source,false),hi=this.gbCount(c.count.filter,o,source);if(Math.max(lo,c.count.min??lo,c.count.eq??lo)>Math.min(hi,c.count.max??hi,c.count.eq??hi))return false;c={...c};delete c.count;}
  return old.condition.call(this,o,source,c,ctx);
 };
 P.matches=function(u,f={},o,source){const c=this.card(u);
  if(f.gbHasActivate&&!(this.spec(u).activate||[]).some(x=>!x.zone||FIELD.includes(x.zone))||f.gbNoFieldName&&this.field(o).some(x=>this.names(x).some(n=>this.named(u,n)))||f.gbMinPrintedCost!=null&&c.cost<f.gbMinPrintedCost)return false;
  if(f.gbOtherFeature&&!(c.features||'').split(/[,，/／]/).some(x=>x.trim()&&x.trim()!==f.gbOtherFeature)||f.gbNotAttacker&&this.state.battle?.attacker===u.uid||f.gbNotMarked&&(this.state.players[o].gbMarked?.[f.gbNotMarked]||[]).includes(u.uid))return false;
  return old.matches.call(this,u,f,o,source);
 };
 P.value=function(v,o,source,ctx={}){if(v?.gbMilledMatches)return (ctx.gbMilledMatches||0)*(v.multiplier??1)+(v.base||0);if(v?.gbHandAndField)return (this.state.players[o].hand.length+this.gbCount({zone:'field',...v.gbHandAndField},o,source))*(v.multiplier??1)+(v.base||0);
  if(v?.count?.feature==='鬼人')return (v.base||0)+Math.floor(this.gbCount(v.count,o,source)/(v.divisor||1))*(v.multiplier??1);return old.value.call(this,v,o,source,ctx);};
 P.keyword=function(u,k){const own=old.keyword.call(this,u,k);if(own)return own;for(const a of this.field(u.owner)){const raw=this.card(a).spec;if(!raw.gbProtectAura&&!raw.raidSpec?.gbProtectAura)continue;const x=this.spec(a).gbProtectAura;if(x&&x.key===k&&(!x.zone||this.locate(a.uid)?.zone===x.zone)&&(!x.filter.zone||this.locate(u.uid)?.zone===x.filter.zone)&&this.matches(u,{anyType:true,...x.filter},a.owner,a.uid))return true;}return own;};
 P.hasEnergy=function(o,c,u){const x=u||this.state.players[o].hand.find(x=>x.id===c.id);if(c.spec.gbAnyEnergy&&x&&this.locate(x.uid)?.zone==='hand')return Object.values(this.energy(o)).reduce((a,b)=>a+b,0)>=this.requiredEnergy(x);return old.hasEnergy.call(this,o,c,u);};
 P.requiredEnergy=function(u,z){let n=old.requiredEnergy.call(this,u,z);if(this._costFilter)return n;const zone=z||this.locate(u.uid)?.zone;
  if(zone==='hand')for(const a of this.field(u.owner)){const raw=this.card(a).spec;if(!raw.gbHandDiscount&&!raw.raidSpec?.gbHandDiscount)continue;const d=this.spec(a).gbHandDiscount;if(d&&(!d.zone||this.locate(a.uid)?.zone===d.zone)&&this.matches(u,{anyType:true,...d.filter,noDiscountRecursion:true},u.owner,a.uid))n-=d.energy||0;}
  return Math.max(0,n);
 };
 P.gbTax=function(u,o,source){const x=this.locate(source)?.u;if(!x||u.owner===o||!FIELD.includes(this.locate(u.uid)?.zone)||this.locate(source)?.zone==='check'||this._effectContext?.effectTrigger||this._resolvingTrigger)return 0;const match=d=>d&&(!d.types||d.types.includes(this.card(x).type))&&(d.ownTurn==null||(this.state.active===u.owner)===d.ownTurn);
  let tax=match(this.spec(u).gbTargetTax)?1:0;
  if(this.field(u.owner).some(a=>{const d=this.spec(a).gbTaxAura;return match(d)&&(!d.zone||this.locate(a.uid)?.zone===d.zone)&&this.matches(u,{anyType:true,...d.filter},u.owner,a.uid);}))tax++;
  return tax;
 };
 P.handTax=function(u,o,source){return old.handTax.call(this,u,o,source)+this.gbTax(u,o,source);};
 P.canSelect=function(u,o,source){const x=this.locate(source)?.u,trig=this.locate(source)?.zone==='check'||this._effectContext?.effectTrigger||this._resolvingTrigger;
  if(u.owner!==o&&FIELD.includes(this.locate(u.uid)?.zone)&&x){const type=this.card(x).type;
   if(!trig&&(type==='character'&&this.keyword(u,'gbCharacterUntargetable')||type==='event'&&this.keyword(u,'gbEventUntargetable')||['character','event'].includes(type)&&this.keyword(u,'gbCharacterEventUntargetable')||type==='event'&&this.keyword(u,'gbHandEventUntargetable')&&x.gbUsedFromHand))return false;
   if(!trig&&type==='character'&&this.spec(u).gbOnlyCharacterPrintedBP!=null&&this.card(x).bp!==this.spec(u).gbOnlyCharacterPrintedBP)return false;
   if(this.state.players[o].hand.length<this.gbTax(u,o,source))return false;
  }return old.canSelect.call(this,u,o,source);
 };
 P.canRest=function(u,o,source){if(u.owner!==o&&this.keyword(u,'gbNoEnemyRest'))return false;return old.canRest.call(this,u,o,source);};
 P.canSnipe=function(a,u){const limit=this.keyword(a,'gbSnipeMaxBP')??this.spec(a).gbSnipeMaxBP;if(limit!=null&&this.bp(u)>limit)return false;return old.canSnipe.call(this,a,u);};
 P.ready=function(u,reason){const was=u.ready,r=old.ready.call(this,u,reason);if(!was&&u.ready&&FIELD.includes(this.locate(u.uid)?.zone))this.queueTrigger(this.spec(u).gbOnReady||[],{owner:u.owner,source:u.uid});return r;};
 P.beginTurn=function(o){for(const p of this.state.players){p.gbHandPlayed=0;p.gbFreeNamedRecords=[];p.gbMarked={};p.gbAllModes=false;p.gbNextAllModes=0;p.gbNextEntries=[];}return old.beginTurn.call(this,o);};
 P._act=function(o,a){const clean=!this.state.pending,u=clean&&this.locate(a.uid)?.u,p=this.state.players[o],play=clean&&a.type==='play'&&u&&this.locate(u.uid)?.zone==='hand',free=play&&this.apCost(u)===0;
  if(play){u.gbUsedFromHand=true;p.gbHandPlayed=(p.gbHandPlayed||0)+1;if((this.card(u).features||'').includes('歌'))this.mark(o,'gbSongPlayed');}
  const r=old._act.call(this,o,a);if(free){p.gbFreeNamedRecords??=[];p.gbFreeNamedRecords.push({uid:u.uid,names:this.names(u)});}return r;
 };
 P.gbEntryAllowed=function(u){const name=this.card(u).spec.gbNoFreeNamedEntry;return !name||!(this.state.players[u.owner].gbFreeNamedRecords||[]).some(x=>x.uid!==u.uid&&x.names.some(n=>n.replace(/\s/g,'')===name.replace(/\s/g,'')));};
 P.placements=function(o,u,dest){return this.gbEntryAllowed(u)?old.placements.call(this,o,u,dest):[];};
 P.playActions=function(o){return old.playActions.call(this,o).filter(a=>this.gbEntryAllowed(this.locate(a.uid).u));};
 P.deploy=function(u,dest,ready,replace,raid,details={}){if(!this.gbEntryAllowed(u))throw Error('本回合已从手牌免费使用同名角色，不能登场');const from=this.locate(u.uid)?.zone;
  u.gbEntryTrigger=!!this._effectContext?.effectTrigger||!!this._resolvingTrigger||from==='check';const r=old.deploy.call(this,u,dest,ready,replace,raid,details);
  if(from==='hand'&&u.enteredViaEffect&&(this.card(u).features||'').includes('放学后CLIMAX GIRLS'))this.mark(u.owner,'gbClimaxBounceEntry');return r;
 };
 P.emit=function(event,payload){const r=old.emit.call(this,event,payload);if(event==='enter'){const u=this.locate(payload.uid)?.u,p=this.state.players[payload.owner];if(u){const matches=(p.gbNextEntries||[]).filter(x=>this.matches(u,{anyType:true,...x.filter},u.owner,x.source));p.gbNextEntries=(p.gbNextEntries||[]).filter(x=>!matches.includes(x));for(const x of matches)this.queueTrigger(x.then,{owner:u.owner,source:x.source,event:payload});}}return r;};
 P.moveOff=function(u,dest,retire=false,meta={}){const at=this.locate(u.uid);if(!at)return false;const field=FIELD.includes(at.zone),sp=this.spec(u),by=meta.owner??this._effectContext?.owner??u.owner,source=this._effectContext?.source;
  if(field&&dest==='hand'&&by!==u.owner&&this.keyword(u,'gbNoEnemyBounce'))return false;
  if(field&&retire&&sp.gbHandRetireReplace&&!meta.gbIgnore&&this.state.active===u.owner&&at.zone==='front'&&this.state.players[u.owner].hand.length&&this.bp(u)>0&&!['battle','capacity'].includes(meta.reason)){if(!u.retirePending){u.retirePending=true;this.add({op:'gbOfferRetire',target:u.uid,dest,meta,originalOwner:by,originalSource:source},{owner:u.owner,source:u.uid});}return false;}
  if(field&&meta.reason==='battle'){const a=this.locate(this.state.battle?.attacker)?.u;if(a&&a.owner!==u.owner&&this.state.active===a.owner&&this.spec(a).gbBattleRemove){dest='removed';retire=false;}}
  if(field)u.gbLastUnderIds=u.under.map(x=>x.uid);
  const r=old.moveOff.call(this,u,dest,retire,meta);if(!r)return r;
  if(dest==='resolving'&&this.card(u).type==='event')u.gbUsedFromHand=at.zone==='hand';
  if(at.zone==='grave'&&dest==='deck')this.mark(u.owner,'gbGraveToDeck');
  if(field&&dest==='hand'&&(this.card(u).features||'').includes('放学后CLIMAX GIRLS'))this.mark(u.owner,'gbClimaxBounceEntry');
  if(dest==='removed')this.queueTrigger(sp.gbOnRemoved||[],{owner:u.owner,source:u.uid,previousZone:at.zone,movedBy:by,causeSource:source});return r;
 };
 P.gbSwap=function(a,b,op){if(!a||!b||a.uid===b.uid||a.owner!==b.owner)return false;const at=this.locate(a.uid),bt=this.locate(b.uid);if(!FIELD.includes(at?.zone)||!FIELD.includes(bt?.zone)||at.zone===bt.zone)return false;
  if([a,b].some(x=>this.keyword(x,'cannotMove')||this.keyword(x,'opponentCannotMove')&&op.owner!==x.owner||this.keyword(x,'sixthNoEnemyMove')&&op.owner!==x.owner))return false;
  const toFront=at.zone==='energy'?a:b;if(!this.frontAllowed(toFront))return false;
  at.list[at.index]=b;bt.list[bt.index]=a;a.movedTurn=b.movedTurn=this.state.turn;
  for(const [u,from,to] of [[a,at.zone,bt.zone],[b,bt.zone,at.zone]]){this.queueTrigger(this.hookJobs(u,to==='front'?'onMoveFront':'onMoveEnergy'),{owner:u.owner,source:u.uid});this.emit('move',{owner:u.owner,uid:u.uid,card:copy(u),from,to});}return true;
 };
 P.runAdvanced=function(op){const s=this.state,o=op.owner,p=s.players[o],src=this.locate(op.source)?.u,u=this.locate(op.target||op.source)?.u,add=(jobs,extra)=>this.gbAdd(jobs,op,extra);
  switch(op.op){
   case 'modes':if(op.gbPrintedModes&&!op.gbModeChecked&&(op.count??1)===1&&src&&this.card(src).color==='purple'&&(p.gbAllModes||p.gbNextAllModes)){if(!p.gbAllModes)p.gbNextAllModes--;add({op:'modes',items:[{label:'选择原本的一项',ops:[{...op,gbModeChecked:true}]},{label:'改为选择全部（自选顺序）',ops:[{...op,gbModeChecked:true,count:op.items.length,optional:false}]}]});return;}break;
   case 'choose':case 'selectMany':if(!op.gbRangeApplied&&op.filter?.side==='enemy'&&['front','energy','field'].includes(op.filter?.zone||'field')&&(op.filter.maxBP!=null||op.filter.minBP!=null)){const bonus=this.state.players[o].front.reduce((n,x)=>n+(this.spec(x).gbBPTargetRange||0),0);if(bonus){const f={...op.filter};for(const k of ['maxBP','minBP'])if(f[k]!=null)f[k]=this.value(f[k],o,op.source,op)+bonus;op={...op,filter:f,gbRangeApplied:true};}}break;
   case 'moveThen':{const r=old.runAdvanced.call(this,op),replacement=s.queue.find(x=>x.op==='gbOfferRetire'&&x.target===u?.uid);if(replacement)replacement.resume={jobs:op.then||[],ctx:{owner:o,source:op.source,target:op.target,frame:op.frame,chosen:u.uid}};return r;}
   case 'battleResolve':{const a=this.locate(s.battle?.attacker)?.u,b=this.locate(op.blocker)?.u,valid=a&&this.attackPosition(a),win=valid&&b&&this.bp(a)>=this.bp(b);if(valid&&!op.blocker)this.emit('gbUnblocked',{owner:a.owner,uid:a.uid,card:copy(a)});const r=old.runAdvanced.call(this,op);if(win)this.emit('gbBattleWin',{owner:a.owner,uid:a.uid,card:copy(a)});return r;}
   case 'gbMoveOther':if(u){const z=this.locate(u.uid)?.zone;if(FIELD.includes(z))add({op:'moveLine',target:u.uid,dest:z==='front'?'energy':'front'});}return;
   case 'gbSwapPair':{const side=op.side||'self',base={side,...op.filter};add({op:'choose',filter:{...base,zone:'front'},optional:op.optional!==false,then:[{op:'gbSwapFirst',filter:{...base,zone:'energy'},optional:op.optional!==false}]});return;}
   case 'gbSwapFirst':if(u)add({op:'choose',filter:op.filter,optional:op.optional,then:[{op:'gbSwapApply',first:u.uid}]});return;
   case 'gbSwapApply':{const a=this.locate(op.first)?.u;if(this.gbSwap(a,u,op))add(op.then||[]);return;}
   case 'gbSwapSource':if(this.gbSwap(src,u,op))add(op.then||[]);return;
   case 'gbRestSwap':add({op:'selectMany',filter:{side:'enemy',zone:'front'},min:0,max:1,each:[],then:[{op:'gbRestSwapFront',lockWhen:op.lockWhen}]});return;
   case 'gbRestSwapFront':add({op:'selectMany',filter:{side:'enemy',zone:'energy',maxGen:1},min:0,max:1,each:[],then:[{op:'gbRestSwapFinish',front:op.selected?.[0],lockWhen:op.lockWhen}]});return;
   case 'gbRestSwapFinish':{const ids=[op.front,op.selected?.[0]].filter(Boolean),jobs=ids.map(id=>({op:'rest',target:id}));if(ids.length===2){jobs.push({op:'optional',title:'交换所选对方角色的位置？',then:[{op:'gbSwapApply',first:ids[0],target:ids[1]}]});if(op.lockWhen&&this.condition(o,op.source,op.lockWhen,op))jobs.push(...ids.map(id=>({op:'keyword',target:id,key:'cannotMove',value:true,until:'nextOwnerStart'})));}add(jobs);return;}
   case 'gbRaidChosen':if(u)add({op:'choose',filter:{zone:'hand',raid:true,satisfyEnergy:true,raidBase:u.uid},optional:true,then:[{op:'deploy',allowRaid:true,raidOnly:true,raidBase:u.uid}]});return;
   case 'gbRevealTake':{const x=p.deck.shift();if(!x)return;p.looked.push(x);if(op.mandatory)this.revealCard(x,op);const take={op:'moveThen',target:x.uid,dest:'hand',reveal:true};if(this.matches(x,op.filter||{},o,op.source)){if(op.mandatory)add(take);else add({op:'modes',items:[{label:'公开并加入手牌',ops:[take]},{label:'保留在卡组',ops:[{op:'arrange',pool:[x.uid],dests:['top','bottom']}]}]});}else add({op:'arrange',pool:[x.uid],dests:['top','bottom']});return;}
   case 'gbInspectTakeOrDeploy':{const xs=p.deck.splice(0,op.count);p.looked.push(...xs);add({op:'selectMany',pool:xs.filter(x=>this.matches(x,op.filter,o,op.source)).map(x=>x.uid),min:0,max:1,each:[{op:'gbTakeOrDeploy'}],then:[{op:'finishLooked',shown:xs.map(x=>x.uid)}]});return;}
   case 'gbTakeOrDeploy':if(u){this.revealCard(u,op);if(this.hasEnergy(o,this.card(u),u))add({op:'modes',items:[{label:'加入手牌',ops:[{op:'moveThen',dest:'hand'}]},{label:'休息登场',ops:[{op:'deploy',ready:false}]}]});else add({op:'moveThen',dest:'hand'});}return;
   case 'gbInspectDeploy':{const xs=p.deck.splice(0,op.count);p.looked.push(...xs);add({op:'selectMany',pool:xs.filter(x=>this.matches(x,op.filter,o,op.source)).map(x=>x.uid),min:0,max:1,each:[{op:'deploy',dest:op.dest,ready:!!op.ready,allowRaid:op.allowRaid}],then:[{op:'finishLooked',shown:xs.map(x=>x.uid)}]});return;}
   case 'gbInspectSplit':{const xs=p.deck.splice(0,op.count);p.looked.push(...xs);add({op:'gbSplitStep',shown:xs.map(x=>x.uid),groups:op.groups,index:0,remainder:op.remainder||'bottom'});return;}
   case 'gbSplitStep':{if(op.index>=op.groups.length){add({op:'arrange',pool:op.shown.filter(id=>this.locate(id)?.zone==='looked'),dests:[op.remainder]});return;}const g=op.groups[op.index];add({op:'selectMany',pool:op.shown.filter(id=>this.locate(id)?.zone==='looked'&&this.matches(this.locate(id).u,{anyType:true,...g.filter},o,op.source)),min:g.min||0,max:g.max||1,partial:true,each:[{op:'moveThen',dest:g.dest,reveal:g.dest==='hand'}],then:[{...op,index:op.index+1}]});return;}
   case 'gbInspectSplitChoice':{const xs=p.deck.splice(0,op.count);p.looked.push(...xs);add({op:'selectMany',pool:xs.filter(x=>this.matches(x,op.filter,o,op.source)).map(x=>x.uid),min:0,max:1,each:[{op:'gbSplitChoice',dests:op.dests,handThen:op.handThen}],then:[{op:'finishLooked',shown:xs.map(x=>x.uid)}]});return;}
   case 'gbSplitChoice':if(u){this.revealCard(u,op);add({op:'modes',items:op.dests.map(dest=>({label:dest==='hand'?'加入手牌':'置于场外',ops:[{op:'moveThen',dest,then:dest==='hand'?op.handThen:[]}]}))});}return;
   case 'gbMillScale':if(p.deck.length>=op.count)add({op:'optional',title:'将卡组上方 '+op.count+' 张置于场外？',then:[{...op,op:'gbMillScalePaid'}]});return;
   case 'gbMillScalePaid':{const xs=p.deck.slice(0,op.count),n=xs.filter(x=>this.matches(x,{anyType:true,...op.filter},o,op.source)).length;for(const x of xs)this.moveOff(x,'grave');add(op.then,{gbMilledMatches:n});return;}
   case 'gbDeckExile':for(const x of p.deck.slice(0,op.amount))this.moveOff(x,'removed');return;
   case 'gbMarkTarget':if(u){p.gbMarked??={};p.gbMarked[op.key]??=[];p.gbMarked[op.key].push(u.uid);}return;
   case 'gbHostJobs':{const host=this.locate(this.locate(op.source)?.parent)?.u;if(host)add(op.then,{target:host.uid});return;}
   case 'gbRetiredBottomHand':{const base=(op.retiredUnder||[]).find(x=>!x.faceDown);if(base&&this.locate(base.uid)?.zone==='grave')add({op:'moveThen',target:base.uid,dest:'hand'});return;}
   case 'gbRetiredAllUnderHand':for(const id of src?.gbLastUnderIds||[])if(this.locate(id)?.zone==='grave')add({op:'moveThen',target:id,dest:'hand'});return;
   case 'gbNextEntry':p.gbNextEntries??=[];p.gbNextEntries.push({source:op.source,filter:op.filter,then:op.then});return;
   case 'gbBaseToLife':if(src)add({op:'selectMany',pool:src.under.filter(x=>!x.faceDown).map(x=>x.uid),min:0,max:1,each:[{op:'gbToLife'}]});return;
   case 'gbToLife':if(u&&this.moveOff(u,'life')){u.faceUp=true;this.revealCard(u,op);}return;
   case 'gbReturnGraveEnhanced':{const payment={op:'paySelect',filter:{zone:'grave',anyType:true},amount:op.amount,dest:'deck',optional:false,then:op.then};if(p.grave.length>=op.amount)add({op:'modes',items:[{label:'将场外卡返回卡组并扩大范围',ops:[payment]},{label:'按原本范围处理',ops:op.otherwise}]});else add(op.otherwise);return;}
   case 'gbBottomBaseDeploy':{const base=src?.under.find(x=>!x.faceDown);if(base)add({op:'deploy',target:base.uid,ready:!!op.ready});return;}
   case 'gbStripUnder':if(u)for(const x of u.under.slice())this.moveOff(x,'grave');return;
   case 'gbRevealDraw':{const x=p.deck[0];if(x){this.revealCard(x,op);this.moveOff(x,'hand');add(op.then,{gbRevealedUid:x.uid});}return;}
   case 'gbInspectUnder':{const xs=p.deck.splice(0,op.count);p.looked.push(...xs);add({op:'selectMany',pool:xs.filter(x=>this.matches(x,op.filter,o,op.source)).map(x=>x.uid),min:0,max:1,each:[{op:'gbAttachUnder'}],then:[{op:'finishLooked',shown:xs.map(x=>x.uid)}]});return;}
   case 'gbAttachUnder':if(src&&u){this.revealCard(u,op);this.fifthAttach(u,src);}return;
   case 'gbInsertRaidBase':if(src&&u&&src!==u&&FIELD.includes(this.locate(src.uid)?.zone)&&this.locate(u.uid)?.zone==='front'&&this.card(u).spec.raid&&!u.under.some(x=>!x.faceDown)){const at=this.locate(src.uid);at.list.splice(at.index,1);this.clearStack(src);src.mods=[];src.used={};src.ready=false;src.faceDown=false;u.under.unshift(src);this.ready(u);this.queueTrigger(this.hookJobs(u,'onPlay'),{owner:o,source:u.uid});}return;
   case 'gbBaseDiscard':if(src)add({op:'selectMany',pool:src.under.filter(x=>!x.faceDown).map(x=>x.uid),min:1,max:1,partial:true,each:[{op:'moveThen',dest:'grave'}]});return;
   case 'gbAllModes':if(op.all)p.gbAllModes=true;else p.gbNextAllModes=(p.gbNextAllModes||0)+1;return;
   case 'gbTopToGrave':if(src?.under.some(x=>!x.faceDown))add({op:'peelTop',target:src.uid,dest:'grave'});return;
   case 'gbOfferRetire':add({op:'modes',items:[{label:'弃置一张手牌代替退场',ops:[{op:'gbKeepRetire',target:op.target},{op:'paySelect',filter:{zone:'hand',anyType:true},amount:1,dest:'grave',optional:false,then:[]}]},{label:'让角色退场',ops:[{...op,op:'gbResumeRetire'}]}]});return;
   case 'gbKeepRetire':if(u)delete u.retirePending;return;
   case 'gbResumeRetire':if(u){delete u.retirePending;const saved=this._effectContext;this._effectContext={...op,owner:op.originalOwner,source:op.originalSource};try{if(this.moveOff(u,op.dest,true,{...op.meta,gbIgnore:true})&&op.resume)this.add(op.resume.jobs,op.resume.ctx);}finally{this._effectContext=saved;}}return;
  }
  return old.runAdvanced.call(this,op);
 };
 // These wrappers also preserve simultaneous trigger ordering when installed
 // after an older engine's timing shim (as in isolated validation fixtures).
 for(const name of ['ready','deploy','moveOff']){const fn=P[name];P[name]=function(...args){if(this._triggerBatch)return fn.apply(this,args);const batch=[];this._triggerBatch=batch;let ok=false;try{const r=fn.apply(this,args);ok=true;return r;}finally{this._triggerBatch=null;if(ok&&batch.length)this.scheduleGroups(batch);}};}
}
const api={install};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UAGroupB=api;
})(globalThis);
