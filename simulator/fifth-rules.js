(function(root){'use strict';
const FIELD=['front','energy'],copy=x=>JSON.parse(JSON.stringify(x));
function install(Game){const P=Game.prototype;if(P.fifthRules)return;P.fifthRules=true;const old={};for(const k of ['spec','condition','matches','value','generated','energy','requiredEnergy','canRaid','deploy','placements','playActions','activatedActions','_act','beginTurn','moveOff','handTax','canSnipe','canBlock','frontAllowed','performMove','legalActions','resolve','runAdvanced','publicView','hookJobs','raidAPCost'])old[k]=P[k];
 P.fifthBase=function(u){return u?.under.find(x=>!x.faceDown);};
 P.fifthPresent=function(o,name){return this.field(o).some(x=>this.named(x,name)||this.fifthBase(x)&&this.named(this.fifthBase(x),name));};
 P.fifthFeatures=function(o){return new Set(this.field(o).filter(x=>this.card(x).color==='yellow').flatMap(x=>this.card(x).features.split(/[,，／/]/).map(s=>s.trim()).filter(Boolean))).size;};
 P.spec=function(u){let sp=old.spec.call(this,u);const extra=this.currentMods(u).flatMap(m=>m.fifthWatch||[]);if(extra.length)sp={...sp,watch:[...sp.watch||[],...extra]};return sp;};
 P.condition=function(o,source,c={},ctx={}){const p=this.state.players[o],u=this.locate(source)?.u;
  if(c.fifthEventsAtLeast!=null&&(p.fourEventCount||0)<c.fifthEventsAtLeast||c.fifthDiscardAtLeast!=null&&(p.fifthDiscarded||0)<c.fifthDiscardAtLeast||c.fifthEnemyRetiredPrintedBP!=null&&(p.fifthEnemyRetiredBP||0)<c.fifthEnemyRetiredPrintedBP||c.fifthMain&&this.state.phase!=='main'||c.eventCauseOwn&&this.locate(ctx.event?.causeSource)?.u.owner!==o)return false;
  if(c.fifthFeaturesAtLeast!=null&&this.fifthFeatures(o)<c.fifthFeaturesAtLeast||c.fifthCharacterRetired&&!this.state.fifthCharacterRetired||c.sourceBPAtLeast!=null&&(!u||this.bp(u)<c.sourceBPAtLeast)||c.fifthNotMoved&&u?.movedTurn===this.state.turn)return false;
  if(c.fifthBaseName&&(!this.fifthBase(u)||!this.named(this.fifthBase(u),c.fifthBaseName))||c.fifthFieldOrBase&&!this.fifthPresent(o,c.fifthFieldOrBase)||c.fifthRaidAtLeast!=null&&(p.fifthRaids||0)<c.fifthRaidAtLeast||c.fifthFirstAttack&&p.attackCount!==1)return false;
  if(c.fifthRaidedHostUnder){const h=this.locate(this.locate(source)?.parent)?.u;if(!h?.under.some(x=>x.faceDown))return false;}
  return old.condition.call(this,o,source,c,ctx);
 };
 P.matches=function(u,f={},o,source){if(f.fifthNameOrBase&&!this.named(u,f.fifthNameOrBase)&&!(this.fifthBase(u)&&this.named(this.fifthBase(u),f.fifthNameOrBase))||f.fifthNotAttacked&&u.attacks||f.fifthNotRaidedName&&this.names(u).some(n=>this.state.players[o].raidedNames?.includes(n)))return false;
  if(f.fifthUsableEvent){const sp=this.card(u).spec;if(sp.playWhen&&!this.condition(o,u.uid,sp.playWhen)||sp.playOnce&&this.turnUsed(o,'play:'+sp.playOnce))return false;}
  return old.matches.call(this,u,f,o,source);
 };
 P.value=function(v,o,source,ctx={}){const p=this.state.players[o];if(v?.fifthEventValue)return (v.base||0)+Math.max(0,(p.fourEventCount||0)-(v.excludeSelf?1:0))*(v.multiplier??1);if(v?.fifthFeatures)return this.fifthFeatures(o);if(v?.fifthUnique)return new Set(this.targets(v.fifthUnique,o,source).map(x=>this.names(x)[0])).size*(v.multiplier??1);if(v?.fifthIf)return this.condition(o,source,v.fifthIf,ctx)?v.yes:v.no;if(v?.fifthHighestBP)return Math.max(0,...this.field(o).filter(x=>this.card(x).type==='character').map(x=>this.bp(x)));if(v?.fifthRaidValue)return (p.fifthRaids||0)*(v.multiplier??1);return old.value.call(this,v,o,source,ctx);};
 P.generated=function(u){let n=old.generated.call(this,u);if(this.spec(u).fifthEnergyUnder)n+=u.under.filter(x=>x.faceDown).length;return n*Math.pow(2,this.state.players[u.owner].fifthDouble||0);};
 P.energy=function(o){if(!this.state.players[o].fifthFrontEnergy)return old.energy.call(this,o);const result={yellow:0,blue:0,red:0,green:0,purple:0};for(const u of this.field(o))if(this.locate(u.uid).zone==='energy'||this.card(u).type==='character'||this.spec(u).frontEnergy||this.keyword(u,'frontEnergy')){const col=this.card(u).genColor;result[col]=(result[col]||0)+this.generated(u);}return result;};
 P.requiredEnergy=function(u,z){let n=old.requiredEnergy.call(this,u,z);if(!this._costFilter&&(z||this.locate(u.uid)?.zone)==='hand'&&this.card(u).type==='field'&&this.card(u).color==='green')n-=this.field(u.owner).reduce((v,x)=>v+(this.spec(x).fifthFieldDiscount||0),0);return Math.max(0,n);};
 P.fifthEntryAllowed=function(u){const sp=this.card(u).spec;if(sp.fifthNiaExclusive&&this.fifthPresent(u.owner,'卡米纳'))return false;if(this.named(u,'卡米纳')&&this.field(u.owner).some(x=>this.spec(x).fifthNiaExclusive))return false;return true;};
 P.canRaid=function(u,b){if(!u||!b||!this.fifthEntryAllowed(u))return false;const sp=this.card(u).spec;if(sp.raidWhen&&!this.condition(u.owner,u.uid,sp.raidWhen))return false;
  if(this._fifthEvolutionBase===b.uid)return true;
  const base=this.fifthBase(b),evolve=sp.fifthEvolution&&b.owner===u.owner&&base&&sp.fifthEvolution.some(n=>this.named(b,n))&&(!sp.fifthOldEvolution||b.fifthRaidTurn!==this.state.turn);
  if(evolve)return true;if(sp.fifthEvolutionOnly)return false;
  if(this.spec(b).fifthRossiuBase&&!this.targets({zone:'field',name:'卡米纳'},u.owner).length&&sp.raid&&['红莲','红莲螺岩'].some(n=>this.named(u,n)))return b.owner===u.owner&&!base;
  return old.canRaid.call(this,u,b);
 };
 P.placements=function(o,u,dest){if(!this.fifthEntryAllowed(u))return [];return old.placements.call(this,o,u,dest);};
 P.fifthPlaces=function(u,places){return places.filter(a=>!(a.dest==='front'&&this.card(u).spec.entryEnergyOnly)&&(!this.card(u).spec.fifthEvolutionOnly||a.raid)&&this.fifthEntryAllowed(u));};
 P.playActions=function(o){const out=old.playActions.call(this,o);if(this.state.players[o].fifthRaidDiscounts?.length)for(const u of this.state.players[o].hand)if(this.card(u).spec.raid&&this.raidAPCost(u)<=this.state.players[o].ap&&this.hasEnergy(o,this.card(u),u))for(const b of this.field(o).filter(x=>this.canRaid(u,x))){const z=this.locate(b.uid).zone;for(const place of [{dest:z},...(z==='energy'?this.placements(o,u,'front'):[])]){const a={type:'play',uid:u.uid,raid:b.uid,...place};if(!out.some(x=>JSON.stringify(x)===JSON.stringify(a)))out.push(a);}}return out.filter(a=>this.fifthPlaces(this.locate(a.uid).u,[a]).length);};
 P.deploy=function(u,dest,ready,replace,raid,details={}){if(!this.fifthEntryAllowed(u))throw Error('尼娅与卡米纳不能同时登场');const sp=this.card(u).spec,b=raid&&this.locate(raid)?.u;
  if(sp.fifthEvolutionOnly&&(!b||!this.canRaid(u,b)))throw Error('此卡只能对前一回合以前突进的超银河红莲螺岩进行合体突进');
  if(b&&sp.fifthEvolution&&this.fifthBase(b)&&sp.fifthEvolution.some(n=>this.named(b,n))){if(!this.canRaid(u,b))throw Error('不满足合体突进条件');const at=this.locate(b.uid),base=this.fifthBase(b),others=b.under.filter(x=>x!==base);b.under=[];base.under.push(...others);base.attachments.push(...b.attachments);b.attachments=[];base.ready=b.ready;base.mods=[];b.mods=[];b.used={};b.faceDown=true;base.under.push(b);at.list[at.index]=base;raid=base.uid;this._fifthEvolutionBase=base.uid;}
  try{const r=old.deploy.call(this,u,dest,ready,replace,raid,details);if(raid){u.fifthRaidTurn=this.state.turn;this.state.players[u.owner].fifthRaids=(this.state.players[u.owner].fifthRaids||0)+1;}return r;}finally{this._fifthEvolutionBase=null;}
 };
 P.activatedActions=function(o){const out=old.activatedActions.call(this,o),p=this.state.players[o];for(const u of p.removed)for(const [index,a] of (this.spec(u).activate||[]).entries())if(a.zone==='removed'&&(!a.once||!u.used[index])&&(!a.when||this.condition(o,u.uid,a.when))&&p.ap>=(a.ap||0)&&this.canPay(o,u.uid,a.cost))out.push({type:'activate',uid:u.uid,index});return out;};
 P.beginTurn=function(o){this.state.fifthCharacterRetired=false;for(const p of this.state.players){p.fifthDiscarded=0;p.fifthEnemyRetiredBP=0;p.fifthLifeGuard=false;p.fifthFrontEnergy=false;p.fifthDouble=0;p.fifthRaids=0;p.fifthAttackLimit=null;p.fifthAttackJobs=[];p.fifthRaidDiscounts=[];for(const u of p.removed)u.used={};}return old.beginTurn.call(this,o);};
 P.fifthTax=function(u,o){return u&&u.owner!==o&&FIELD.includes(this.locate(u.uid)?.zone)&&this.state.active!==u.owner&&this.spec(u).fifthHandTax?1:0;};
 P.handTax=function(u,o,src){return old.handTax.call(this,u,o,src)+this.fifthTax(u,o);};
 P.canSnipe=function(a,u){return (this._fifthSnipePaid||this.state.players[a.owner].hand.length>=this.fifthTax(u,a.owner))&&old.canSnipe.call(this,a,u);};
 P.canBlock=function(u,a){if(this.spec(u).blockWhen&&!this.condition(u.owner,u.uid,this.spec(u).blockWhen))return false;const battle=this.state.battle;if(battle?.attacker===a.uid&&battle.fifthOnlyBlocker&&battle.fifthOnlyBlocker!==u.uid)return false;return old.canBlock.call(this,u,a);};
 P.frontAllowed=function(u){if(this.spec(u).fifthMoveOnlySelf&&!this._fifthOwnMove)return false;return old.frontAllowed.call(this,u);};
 P.performMove=function(u,dest,op){if(dest==='front'&&this.spec(u).fifthMoveOnlySelf&&op?.source!==u.uid)return;const prev=this._fifthOwnMove;this._fifthOwnMove=op?.source===u.uid;try{return old.performMove.call(this,u,dest,op);}finally{this._fifthOwnMove=prev;}};
 P.legalActions=function(o){return old.legalActions.call(this,o).filter(a=>{if(a.type!=='attack')return true;const u=this.locate(a.uid)?.u,p=this.state.players[o];return u&&(!this.spec(u).attackWhen||this.condition(o,u.uid,this.spec(u).attackWhen))&&(p.fifthAttackLimit==null||p.attackCount<p.fifthAttackLimit);});};
 P._act=function(o,a){const clean=!this.state.pending,u=clean&&this.locate(a.uid)?.u,ab=clean&&a.type==='activate'&&u?this.spec(u).activate?.[a.index]:null;
  if(clean&&a.type==='attack'&&a.target&&!this._fifthSnipePaid&&this.fifthTax(this.locate(a.target)?.u,o)){if(!this.legalActions(o).some(x=>JSON.stringify(x)===JSON.stringify(a)))throw Error('无法支付瞄准攻击费用');this.startEffect([{op:'paySelect',filter:{zone:'hand',anyType:true},amount:1,optional:false,then:[{op:'fifthSnipeResume',action:a}]}],{owner:o,source:a.uid});return;}
  const r=old._act.call(this,o,a);if(ab?.rest&&u&&!u.ready){const prev=this._effectContext;this._effectContext={frame:this.state.queue[0]?.frame};this.emit('effectRest',{owner:o,uid:u.uid,card:copy(u),causeSource:u.uid});this._effectContext=prev;}if(clean&&a.type==='play'&&a.raid)this.state.players[o].fifthRaidDiscounts=(this.state.players[o].fifthRaidDiscounts||[]).filter(d=>!this.matches(u,{anyType:true,...d.filter},o,null));return r;
 };
 P.moveOff=function(u,dest,retire=false,meta={}){const at=this.locate(u.uid);if(!at)return false;const sp=this.spec(u),field=FIELD.includes(at.zone),src=this.locate(this._effectContext?.source)?.u,by=meta.owner??this._effectContext?.owner??u.owner,host=at.parent&&this.locate(at.parent)?.u,down=u.faceDown,bp=this.card(u).bp;
  if(at.zone==='life'&&dest==='grave'&&this.state.players[u.owner].fifthLifeGuard&&by===u.owner&&src)return false;
  if(dest==='removed'&&sp.fifthEventRemoved&&!meta.fifthUsed)dest='grave';
  if(field&&meta.reason==='battle'){const a=this.locate(this.state.battle?.attacker)?.u;if(a&&a.owner!==u.owner&&this.state.active===a.owner&&this.spec(a).fifthNoBattleRetire)return false;}
  if(field&&sp.fifthUnderReplacement&&!meta.fifthIgnore&&this.bp(u)>=500&&u.under.some(x=>x.faceDown)&&meta.reason!=='capacity'){if(!u.retirePending){u.retirePending=true;this.add({op:'fifthLeaveReplacement',target:u.uid,dest,retire,meta},{owner:u.owner,source:u.uid});}return false;}
  const r=old.moveOff.call(this,u,dest,retire,meta);if(!r)return r;
  if(at.zone==='hand'&&dest==='grave'&&src&&by===u.owner)this.state.players[u.owner].fifthDiscarded=(this.state.players[u.owner].fifthDiscarded||0)+1;
  if(field&&retire&&this.card(u).type==='character'){this.state.players[1-u.owner].fifthEnemyRetiredBP=Math.max(this.state.players[1-u.owner].fifthEnemyRetiredBP||0,bp);if(src&&this.card(src).type==='character'&&meta.reason!=='battle')this.state.fifthCharacterRetired=true;}
  if(at.zone==='under'&&down&&dest==='hand'&&host)this.queueTrigger(this.hookJobs(host,'onUnderToHand'),{owner:host.owner,source:host.uid});return r;
 };
 P.publicView=function(o){const v=old.publicView.call(this,o);if(v.pending?.kind==='fifthHandPick'){delete v.pending.op.randomPool;delete v.pending.op.handOwner;}return v;};
 P.fifthAttach=function(u,host){const at=u&&this.locate(u.uid);if(!at||!host||u.uid===host.uid||!FIELD.includes(this.locate(host.uid)?.zone))return false;at.list.splice(at.index,1);this.clearStack(u);u.mods=[];u.used={};u.ready=false;u.faceDown=true;host.under.push(u);return true;};
 P.resolve=function(value){const q=this.state.pending,op=q?.op||{},o=q?.owner,p=this.state.players[o];if(q?.kind?.startsWith('fifth')){if(!q.options.includes(value))throw Error('无效的效果选择');this.state.pending=null;const add=jobs=>this.quadAdd(jobs,op);
  if(q.kind==='fifthGuess'){if(value==='skip'){add(op.otherwise||[]);return;}if(p.hand.length){const randomPool=this.shuffle(p.hand.map(x=>x.uid));this.prompt(1-o,'fifthHandPick','从对方手牌中随机选择一张公开',randomPool.map((_,i)=>'random:'+i),{randomHidden:true,op:{...op,guess:+value,handOwner:o,randomPool}});}return;}
  if(q.kind==='fifthHandPick'){const x=this.locate(op.randomPool[+value.split(':')[1]])?.u;if(!x)return;const n=this.requiredEnergy(x,'hand'),match=n===op.guess||this.card(x).spec.fifthRevealEnergyAlso===op.guess;this.revealCard(x,op);this.state.fifthLastHandReveal={id:x.id,uid:x.uid,owner:x.owner,turn:this.state.turn,guess:op.guess,cost:n,matched:match};add([...(match?op.then:op.otherwise)||[],{op:'fifthRevealHook',card:x.uid}]);return;}
  if(q.kind==='fifthRestBP'){if(value==='done'){add({op:'applyMany',selected:op.selected,each:[{op:'rest'}],requireSuccess:true,then:op.then});return;}add({...op,selected:[...op.selected||[],value]});return;}
  if(q.kind==='fifthMillCount'){const xs=p.deck.slice(0,+value);for(const x of xs)this.moveOff(x,'grave');if(op.recover&&xs.length)add({op:'paySelect',filter:{zone:'hand',anyType:true},amount:1,optional:true,then:[{op:'choose',filter:{zone:'grave',uids:xs.map(x=>x.uid)},optional:true,then:[{op:'recover'}]}]});return;}
  if(q.kind==='fifthLeave'){const u=this.locate(op.target)?.u;if(!u)return;delete u.retirePending;if(value==='leave'){const ok=this.moveOff(u,op.dest,op.retire,{...op.meta,fifthIgnore:true});if(ok&&op.resume)add(op.resume);}else add({op:'selectMany',pool:u.under.filter(x=>x.faceDown).map(x=>x.uid),min:1,max:1,each:[{op:'moveThen',dest:'grave'}]});return;}
 }
 return old.resolve.call(this,value);
 };
 P.runAdvanced=function(op){const s=this.state,o=op.owner,p=s.players[o],src=this.locate(op.source)?.u,u=this.locate(op.target||op.source)?.u,add=jobs=>this.quadAdd(jobs,op);
  switch(op.op){
   case 'lifeToGrave':if(p.fifthLifeGuard)return;break;
   case 'modes':if(typeof op.count==='object')op={...op,count:Math.max(0,this.value(op.count,o,op.source,op))};if(op.count===0)return;if(op.fifthMin)op={...op,optional:(op.used?.length||0)>=op.fifthMin};break;
   case 'fifthRepeatTargetHook':if(u)this.queueTrigger(this.hookJobs(u,op.timing),{owner:u.owner,source:u.uid});return;
   case 'moveThen':{if(op.dest==='top'||op.dest==='bottom')op={...op,dest:'deck',top:op.dest==='top'};const r=old.runAdvanced.call(this,op),replacement=s.queue.find(x=>x.op==='fifthLeaveReplacement'&&x.target===u?.uid);if(replacement)replacement.resume=op.then;return r;}
   case 'swap':if([src,u].some(x=>x&&this.locate(x.uid)?.zone==='energy'&&this.spec(x).fifthMoveOnlySelf))return;break;
   case 'deploy':{const r=old.runAdvanced.call(this,op),q=s.pending;if(q?.kind==='deploy'&&u){q.places=this.fifthPlaces(u,q.places).filter(a=>!(op.raidSourceMaxAP&&a.raid&&this.card(this.locate(a.raid).u).ap>op.raidSourceMaxAP));q.options=q.places.map((_,i)=>String(i));if(!q.options.length)s.pending=null;}return r;}
   case 'raidTrigger':{const r=old.runAdvanced.call(this,op),q=s.pending;if(q?.kind==='raidTrigger'&&src){q.raids=this.fifthPlaces(src,q.raids);q.options=['get',...q.raids.map((_,i)=>'raid:'+i)];}return r;}
   case 'phase':{const r=old.runAdvanced.call(this,op);if(op.phase==='attack'){const active=s.active,jobs=s.players[active].fifthAttackJobs||[];s.players[active].fifthAttackJobs=[];for(const j of jobs)this.queueTrigger(j.then,{owner:active,source:j.source});}return r;}
   case 'battleEnd':{const a=this.locate(s.battle?.attacker)?.u;if(a)this.queueTrigger(this.hookJobs(a,'onOwnAttackEnd'),{owner:a.owner,source:a.uid});return old.runAdvanced.call(this,op);}
   case 'fourUnder':if(op.optional){const pool=(src?.under||[]).filter(x=>x.faceDown).map(x=>x.uid);if(pool.length>=(op.min||1))add({op:'optional',then:[{...op,optional:false}]});return;}if(op.min>0&&(src?.under.filter(x=>x.faceDown).length||0)<op.min)return;break;
   case 'fifthSnipeResume':this._fifthSnipePaid=true;try{return old._act.call(this,o,op.action);}finally{this._fifthSnipePaid=false;}
   case 'fifthLifeGuard':p.fifthLifeGuard=true;this.log('本回合中，自己的效果不能将自己的生命卡置于场外。');return;
   case 'fifthFrontEnergy':p.fifthFrontEnergy=true;return;
   case 'fifthDoubleEnergy':p.fifthDouble=(p.fifthDouble||0)+1;return;
   case 'fifthTargetEnergy':if(u)this.modifier(u,{energy:op.amount},op);return;
   case 'fifthAttackLimit':p.fifthAttackLimit=p.fifthAttackLimit==null?op.amount:Math.min(p.fifthAttackLimit,op.amount);return;
   case 'fifthHandGuess':if(p.hand.length)this.prompt(o,'fifthGuess','指定所需能量，再由对手随机选一张手牌公开',Array.from({length:Math.max(10,...this.data.cards.map(x=>x.cost||0))+1},(_,i)=>String(i)).concat(op.optional?['skip']:[]),{op});else add(op.otherwise||[]);return;
   case 'fifthRevealHook':{const x=this.locate(op.card)?.u;if(x&&this.locate(x.uid).zone==='hand')this.queueTrigger(this.hookJobs(x,'onHandReveal'),{owner:x.owner,source:x.uid});return;}
   case 'fifthRestBP':{const xs=this.targets(op.filter,o,op.source).filter(x=>x.ready&&this.canRest(x,o,op.source)),selected=op.selected||[],sum=selected.reduce((n,id)=>n+(this.locate(id)?this.bp(this.locate(id).u):0),0);if(xs.reduce((n,x)=>n+this.bp(x),0)<op.minimum)return;const opts=xs.filter(x=>!selected.includes(x.uid)).map(x=>x.uid);if(sum>=op.minimum)opts.push('done');if(opts.length)this.prompt(o,'fifthRestBP','选择休息的角色，BP合计至少 '+op.minimum+'（已选 '+sum+'）',opts,{op:{...op,selected}});return;}
   case 'fifthUnpetrify':if(u?.under.some(x=>x.faceDown))add([{op:'selectMany',pool:u.under.filter(x=>x.faceDown).map(x=>x.uid),min:1,max:1,each:[{op:'moveThen',dest:'hand'}],then:[{op:'discard',amount:1},{op:'readyTarget',target:u.uid},...(op.restoreAP?[{op:'restoreAP',amount:1}]:[])]}]);return;
   case 'fifthUnderSource':if(src&&u)this.fifthAttach(u,src);return;
   case 'fifthModes':{const items=(op.items||[]).filter(x=>this.condition(o,op.source,x.when||{},op)&&(!x.shared||!this.turnUsed(o,x.shared))).map(x=>({label:x.label,ops:x.shared?[{op:'once',shared:x.shared,then:x.ops}]:x.ops}));if(items.length)add({op:'modes',items,count:Math.min(op.count||1,items.length),optional:op.optional});return;}
   case 'fifthMoveOther':if(u){this._fifthOwnMove=true;try{return old.runAdvanced.call(this,{...op,op:'moveLine',target:u.uid,dest:this.locate(u.uid)?.zone==='front'?'energy':'front'});}finally{this._fifthOwnMove=false;}}return;
   case 'fifthDeployBase':{const base=this.fifthBase(src);if(base)add({op:'deploy',target:base.uid,ready:op.ready,dest:op.dest,grant:op.grant});return;}
   case 'fifthInspectDeploy':{const xs=p.deck.splice(0,this.value(op.count,o,op.source,op));p.looked.push(...xs);add({op:'selectMany',pool:xs.filter(x=>this.matches(x,op.filter,o,op.source)).map(x=>x.uid),min:0,max:1,each:[{op:'deploy',ready:false}],then:[{op:'finishLooked',shown:xs.map(x=>x.uid)}]});return;}
   case 'fifthBottomDeploy':{const x=p.deck.at(-1);if(!x)return;this.revealCard(x,op);this.moveOff(x,'looked');add({op:'modes',items:[{label:'加入手牌',ops:[{op:'moveThen',target:x.uid,dest:'hand'}]},...(this.matches(x,op.filter,o,op.source)?[{label:'休息登场',ops:[{op:'deploy',target:x.uid,ready:false}]}]:[])]});return;}
   case 'fifthDelayAttack':p.fifthAttackJobs??=[];p.fifthAttackJobs.push({source:op.source,then:op.then});return;
   case 'readyThen':if(u&&!u.ready){this.ready(u);if(u.ready)add(op.then);}return;
   case 'fifthRaidSelf':if(src&&FIELD.includes(this.locate(src.uid)?.zone))add({op:'choose',filter:{zone:'hand',raid:true,...op.filter,raidBase:src.uid},optional:true,then:[{op:'deploy',allowRaid:true,raidOnly:true,raidBase:src.uid,grant:op.grant}]});return;
   case 'fifthOnlyBlocker':if(s.battle&&u)s.battle.fifthOnlyBlocker=u.uid;return;
   case 'fifthUseEvent':add({op:'choose',filter:{zone:'hand',type:'event',anyType:true,...op.filter,fifthUsableEvent:true},optional:true,then:[{op:'fifthUseChosenEvent'}]});return;
   case 'fifthUseChosenEvent':if(u){const sp=this.card(u).spec;this.moveOff(u,'resolving');this.mark(o,'eventPlayed');if(sp.playOnce)this.turnUsed(o,'play:'+sp.playOnce,true);p.fourEventCount=(p.fourEventCount||0)+1;this.emit('eventPlayed',{owner:o,uid:u.uid,card:copy(u)});this.startEffect([...(sp.onPlay||[]),{op:'eventCleanup'}],{owner:o,source:u.uid});}return;
   case 'fifthRestSourceReadyTarget':if(src?.ready&&u&&FIELD.includes(this.locate(src.uid)?.zone))add({op:'optional',then:[{op:'restThen',target:src.uid,then:[{op:'readyTarget',target:u.uid}]}]});return;
   case 'fifthGrantSwapWatch':if(src)this.modifier(src,{fifthWatch:[{event:'attackEnd',when:{eventOwner:'self',sourceZone:'energy'},ops:[{op:'choose',filter:{zone:'front'},optional:true,then:[{op:'fifthSwapSource'}]}]}]},op);return;
   case 'fifthSwapSource':if(src&&u)add({op:'swap',source:src.uid,target:u.uid});return;
   case 'fifthSimonPayment':if(p.hand.length)add({op:'selectMany',filter:{zone:'hand',anyType:true},min:1,max:p.hand.length,each:[],then:[{op:'fifthSimonPaid'}]});return;
   case 'fifthSimonPaid':{const xs=(op.selected||[]).map(id=>this.locate(id)?.u).filter(Boolean),sum=xs.reduce((n,x)=>n+this.card(x).cost,0);for(const x of xs)this.moveOff(x,'grave');const ap={label:'活跃1AP',ops:[{op:'restoreAP',amount:1}]},kill={label:'退场对方角色',ops:[{op:'choose',filter:{side:'enemy',zone:'front'},optional:true,then:[{op:'moveThen',dest:'grave',retire:true}]}]};if(xs.length)add(sum>=15?{op:'modes',items:[ap,kill]}:ap.ops);return;}
   case 'fifthViralAttach':{const host=this.locate(op.event?.uid)?.u,base=this.fifthBase(host),name=base&&this.named(base,'西蒙')?'比拉鲁':base&&this.named(base,'比拉鲁')?'西蒙':null;if(host&&name)add({op:'choose',filter:{zone:['hand','grave'],name},optional:true,then:[{op:'fifthViralPaid',host:host.uid}]});return;}
   case 'fifthViralPaid':if(u){const from=this.locate(u.uid)?.zone;if(this.fifthAttach(u,this.locate(op.host)?.u)&&from==='hand')this.draw(o,1);}return;
   case 'fifthRetiredBase':{const ids=(op.retiredUnder||[]).filter(x=>!x.faceDown&&this.locate(x.uid)?.zone==='grave').map(x=>x.uid);if(ids.length)add({op:'selectMany',pool:ids,min:0,max:1,each:[{op:'deploy',ready:this.condition(o,op.source,op.readyWhen,op)}]});return;}
   case 'fifthAttachSelfToEvent':if(src)this.fifthAttach(src,this.locate(op.event?.uid)?.u);return;
   case 'fifthAttachRetired':{const x=this.locate(op.event?.uid)?.u;if(src&&x&&this.locate(x.uid).zone==='grave')add({op:'optional',then:[{op:'fifthUnderSource',target:x.uid}]});return;}
   case 'fifthReturnAllUnder':if(src)for(const x of src.under.filter(x=>x.faceDown))this.moveOff(x,'hand');return;
   case 'fifthRemoveUsed':if(u)this.moveOff(u,'removed',false,{fifthUsed:true});return;
   case 'fifthOptionalMill':case 'fifthMillRecover':this.prompt(o,'fifthMillCount','选择从牌顶置于场外的数量',Array.from({length:Math.min(op.max,p.deck.length)+1},(_,i)=>String(i)),{op:{...op,recover:op.op==='fifthMillRecover'}});return;
   case 'fifthLeaveReplacement':this.prompt(o,'fifthLeave','弃置一张背面素材，替换本次离场？',['protect','leave'],{op});return;
   case 'nextDiscount':if(op.fifthRaidOnly){p.fifthRaidDiscounts??=[];p.fifthRaidDiscounts.push({filter:op.filter,ap:op.ap});return;}break;
  }
  return old.runAdvanced.call(this,op);
 };
 P.raidAPCost=function(u){let n=old.raidAPCost.call(this,u);for(const d of this.state.players[u.owner].fifthRaidDiscounts||[])if(this.matches(u,{anyType:true,...d.filter},u.owner,null))n-=d.ap||0;return Math.max(0,n);};
}
const api={install};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UAFifth=api;
})(globalThis);
