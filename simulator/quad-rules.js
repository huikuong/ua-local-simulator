(function(root){'use strict';
const FIELD=['front','energy'],copy=x=>JSON.parse(JSON.stringify(x));
function install(Game){const P=Game.prototype;if(P.quadRules)return;P.quadRules=true;const old={};for(const k of ['spec','matches','condition','value','requiredEnergy','apCost','canRaid','canBlock','canSelect','resolve','runAdvanced','_act','beginTurn','moveOff','movePlan','draw','deploy','publicView','hookJobs','keyword','modifier','playActions','legalActions'])old[k]=P[k];
 P.quadAdd=function(jobs,op={}){const ctx={};for(const key of ['owner','source','target','event','selected','selectionCount','selectionBP','selectionCost','chosen','fromEffect','retiredUnder','retiredAttachments','previousZone','movedBy','effectTrigger','retireReason','retireBP','frame','selectionTracker','causeSource','revealedCost','revealedColor','revealedHandBP','revealedHandCharacter'])if(op[key]!==undefined)ctx[key]=op[key];return this.add(jobs,ctx);};
 P.isType=function(u,type){return this.card(u).type===type||type==='event'&&this.card(u).spec.alsoEvent;};
 P.spec=function(u){let sp=old.spec.call(this,u);const base=u.under.find(x=>!x.faceDown);if(base&&sp.inheritBaseHooks){sp={...sp};for(const timing of sp.inheritBaseHooks)sp[timing]=[...(sp[timing]||[]),...copy(this.card(base).spec[timing]||[])];}if(this.state.phase==='move'&&this.state.players[u.owner].reverseMoveOnTurn===this.state.turn&&this.locate(u.uid)?.zone==='energy')sp={...sp,phaseMoveForbidden:true};return sp;};
 P.matches=function(u,f={},o,source){if(f.type==='event'&&this.card(u).spec.alsoEvent)f={...f,type:undefined,anyType:true};if(f.faceDownAtLeast!=null&&u.under.filter(x=>x.faceDown).length<f.faceDownAtLeast||f.faceDownNone&&u.under.some(x=>x.faceDown))return false;
  if(f.maxBP!=null&&this._effectContext?.source&&this.state.players[o].bpCapBonus&&!f.noCapBonus)f={...f,maxBP:this.value(f.maxBP,o,source,this._effectContext)+this.state.players[o].bpCapBonus};return old.matches.call(this,u,f,o,source);};
 P.condition=function(o,source,c={},ctx={}){const u=this.locate(source)?.u,p=this.state.players[o];
  if(c.fieldFaceDown!=null&&this.field(o).reduce((n,x)=>n+x.under.filter(b=>b.faceDown).length,0)!==c.fieldFaceDown||c.retiredFaceDownAtLeast!=null&&(ctx.retiredUnder||[]).filter(x=>x.faceDown).length<c.retiredFaceDownAtLeast||c.revealedCostEqual!=null&&ctx.revealedCost!==c.revealedCostEqual||c.baseMinBP!=null&&!u?.under.some(x=>!x.faceDown&&this.card(x).bp>=c.baseMinBP))return false;
  if(c.publicFaceUpAtLeast!=null&&this.state.players.reduce((n,x)=>n+x.life.filter(b=>b.faceUp).length+(x.deck[0]?.faceUp?1:0),0)<c.publicFaceUpAtLeast||c.enemyFrontNotRetired&&this.state.players[1-o].frontRetired||c.enemyDidNotPhaseMove&&this.state.players[1-o].phaseMoved)return false;
  if(c.causeColor){const src=this.locate(ctx.causeSource)?.u;if(!src||this.card(src).color!==c.causeColor)return false;}
  return old.condition.call(this,o,source,c,ctx);
 };
 P.value=function(v,o,source,ctx={}){if(v?.activeAP)return this.state.players[o].ap;return old.value.call(this,v,o,source,ctx);};
 P.keyword=function(u,k){if(k==='step'&&this.state.phase==='move'&&this.state.players[u.owner].reverseMoveOnTurn===this.state.turn)return true;return old.keyword.call(this,u,k);};
 P.requiredEnergy=function(u,z){let n=old.requiredEnergy.call(this,u,z);if(!this._costFilter&&(z||this.locate(u.uid)?.zone)==='hand'&&this.isType(u,'event'))for(const x of this.state.players[u.owner].front)n-=this.spec(x).eventEnergyAura||0;return Math.max(0,n);};
 P.apCost=function(u){let n=old.apCost.call(this,u),p=this.state.players[u.owner];if(this.locate(u.uid)?.zone==='hand'&&this.isType(u,'event')&&this.card(u).color==='red'&&p.eventCostDiscount&&!p.eventDiscountUsed?.includes(this.card(u).cost))n--;return Math.max(0,n);};
 P.canRaid=function(u,b){if(!u||!b)return false;const r=this.card(u).spec.raid;if(!r)return false;if(this.card(u).spec.raidWhen&&!this.condition(u.owner,u.uid,this.card(u).spec.raidWhen))return false;
  const plain=b.owner===u.owner&&this.card(b).type==='character'&&!this.card(b).spec.raid&&!b.under.some(x=>!x.faceDown);
  if(plain&&(this.keyword(b,'anyRaidBase')||this.spec(b).universalTriggerBase&&(this._effectContext?.effectTrigger||this._resolvingTrigger||this.locate(u.uid)?.zone==='check')))return true;
  if(r.feature||r.filter)return plain&&this.matches(b,{...(r.filter||{}),...(r.feature?{feature:r.feature}:{})},u.owner,u.uid);return old.canRaid.call(this,u,b);
 };
 P.canBlock=function(u,a){if(this.keyword(a,'unblockableRaided')&&u.under.some(x=>!x.faceDown))return false;return old.canBlock.call(this,u,a);};
 P.handTax=function(u,o,source){const src=this.locate(source)?.u;return u.owner!==o&&FIELD.includes(this.locate(u.uid)?.zone)&&!this._effectContext?.effectTrigger&&!this._resolvingTrigger&&this.locate(source)?.zone!=='check'&&src&&['character','event'].includes(this.card(src).type)?this.currentMods(u).reduce((n,m)=>n+(m.handTax||0),0):0;};
 P.canSelect=function(u,o,source){const src=this.locate(source)?.u,trig=this.locate(source)?.zone==='check'||this._effectContext?.effectTrigger||this._resolvingTrigger;
  if(o!==u.owner&&FIELD.includes(this.locate(u.uid)?.zone)){
   if(this.state.players[o].hand.length<this.handTax(u,o,source))return false;
   if(!trig&&src&&(this.keyword(u,'characterUntargetable')&&this.card(src).type==='character'||this.keyword(u,'characterEventUntargetable')&&['character','event'].includes(this.card(src).type)))return false;
   if(!trig&&src&&['character','event'].includes(this.card(src).type))for(const x of this.field(u.owner)){const f=this.spec(x).protectFactionEffects;if(f&&this.locate(x.uid)?.zone===f.sourceZone&&this.matches(u,{feature:f.feature,excludeName:f.excludeName},u.owner,x.uid))return false;}
  }
  return old.canSelect.call(this,u,o,source);
 };
 P.modifier=function(u,m,op){if(m.bp<0&&this.keyword(u,'noNegativeBP'))return;if(op.until==='battleEnd')m.quadBattle=true;return old.modifier.call(this,u,m,op);};
 P.publicTopCleanup=function(){for(const p of this.state.players)for(let i=1;i<p.deck.length;i++)delete p.deck[i].faceUp;};
 P.draw=function(o,n){const drawn=this.state.players[o].deck.slice(0,n),r=old.draw.call(this,o,n);for(const x of drawn)delete x.faceUp;this.publicTopCleanup();return r;};
 P.deploy=function(u,...args){const r=old.deploy.call(this,u,...args);this.publicTopCleanup();return r;};
 P.moveOff=function(u,dest,retire=false,meta={}){const zone=this.locate(u.uid)?.zone,was=retire&&zone==='front',weze=this.named(u,'守墓的天气卫门');const r=old.moveOff.call(this,u,dest,retire,meta);if(r&&was)this.state.players[u.owner].frontRetired=true;if(r&&retire&&FIELD.includes(zone)&&weze)this.mark(u.owner,'wezeRetired');this.publicTopCleanup();return r;};
 P.movePlan=function(o,a){const r=old.movePlan.call(this,o,a);if((a.toFront||[]).length||(a.toEnergy||[]).length)this.state.players[o].phaseMoved=true;return r;};
 P.beginTurn=function(o){for(const p of this.state.players){p.frontRetired=false;p.phaseMoved=false;p.playableRemoved=[];p.bpCapBonus=0;p.eventCostDiscount=false;p.eventDiscountUsed=[];p.banHandEvents=false;p.delayedAttack=[];}return old.beginTurn.call(this,o);};
 P.playActions=function(o){const p=this.state.players[o],out=old.playActions.call(this,o).filter(a=>!(p.banHandEvents&&this.locate(a.uid)?.zone==='hand'&&this.isType(this.locate(a.uid).u,'event')));
  for(const id of p.playableRemoved||[]){const u=this.locate(id)?.u;if(!u||this.locate(id).zone!=='removed'||!this.card(u).supported||!this.hasEnergy(o,this.card(u),u)||this.apCost(u)>p.ap||this.card(u).spec.playWhen&&!this.condition(o,id,this.card(u).spec.playWhen))continue;const c=this.card(u);if(c.type==='event')out.push({type:'play',uid:id});else{if(!c.spec.raidOnly)for(const place of this.placements(o,u))out.push({type:'play',uid:id,...place});for(const b of this.field(o).filter(x=>this.canRaid(u,x))){out.push({type:'play',uid:id,raid:b.uid,dest:this.locate(b.uid).zone});if(this.locate(b.uid).zone==='energy')for(const place of this.placements(o,u,'front'))out.push({type:'play',uid:id,raid:b.uid,...place});}}}
  return out.filter((a,i)=>{const sp=this.card(this.locate(a.uid).u).spec;return !(sp.playOnce&&this.turnUsed(o,'play:'+sp.playOnce))&&out.findIndex(x=>JSON.stringify(x)===JSON.stringify(a))===i;});
 };
 P.legalActions=function(o){const out=old.legalActions.call(this,o),p=this.state.players[o];if(!this.state.pending&&this.state.active===o&&this.state.phase==='start'&&!p.extraDraw&&p.deck.length&&p.front.some(x=>this.spec(x).freeExtraDraw)&&!out.some(a=>a.type==='extraDraw'))out.push({type:'extraDraw'});return out;};
 P._act=function(o,a){const p=this.state.players[o],u=a.type==='play'&&!this.state.pending?this.locate(a.uid)?.u:null,from=u&&this.locate(a.uid)?.zone;
  if(a.type==='extraDraw'&&!this.state.pending&&p.front.some(x=>this.spec(x).freeExtraDraw)){if(!this.legalActions(o).some(x=>x.type==='extraDraw'))throw Error('当前不能额外抽牌');p.extraDraw=true;this.mark(o,'extraDraw');this.draw(o,1);this.log(p.name+' 免费额外抽牌。');return;}
  const r=old._act.call(this,o,a);if(a.type==='extraDraw')this.mark(o,'extraDraw');
  if(u){if(from==='removed')this.mark(o,'playedRemoved');if(this.isType(u,'event')){this.mark(o,'eventPlayed');if(this.card(u).cost>=6)this.mark(o,'highEventPlayed');if(from==='hand'&&this.card(u).color==='red'&&p.eventCostDiscount){p.eventDiscountUsed??=[];p.eventDiscountUsed.push(this.card(u).cost);}}}
  this.publicTopCleanup();return r;
 };
 P.publicView=function(o){const v=old.publicView.call(this,o);for(let i=0;i<2;i++)v.players[i].publicTop=this.state.players[i].deck[0]?.faceUp?copy(this.state.players[i].deck[0]):null;return v;};
 P.resolve=function(value){const q=this.state.pending,op=q?.op||{},u=['target','many'].includes(q?.kind)?this.locate(value)?.u:null,tax=u?this.handTax(u,op.owner,op.source):0;
  if(tax){this.state.pending=null;this.quadAdd({op:'paySelect',filter:{zone:'hand',anyType:true},amount:tax,optional:false,then:[{op:'resumeHandTax',pending:q,value}]},op);return;}
  if(q?.kind==='flipLife'){this.state.pending=null;const x=this.locate(value)?.u;if(x){x.faceUp=true;this.log('公开生命卡：'+this.card(x).name+'（'+x.id+'）。');this.quadAdd(op.then||[],op);}return;}
  if(q?.kind==='publicHandTop'){this.state.pending=null;if(value!=='skip'){const x=this.locate(value)?.u;if(x){this.moveOff(x,'deck');const p=this.state.players[x.owner];p.deck.unshift(p.deck.pop());x.faceUp=true;this.log('将 '+this.card(x).name+' 公开置于牌顶。');}}return;}
  const prev=this._resolvingTrigger;this._resolvingTrigger=!!op.effectTrigger;
  try{if(q?.kind==='trigger'&&value.endsWith(':activate')){this.mark(0,'triggerActivated');this.mark(1,'triggerActivated');}return old.resolve.call(this,value);}finally{this._resolvingTrigger=prev;this.publicTopCleanup();}
 };
 P.runAdvanced=function(op){const s=this.state,o=op.owner,p=s.players[o],src=this.locate(op.source)?.u,u=this.locate(op.target||op.source)?.u;
  switch(op.op){
   case 'source':if(op.then?.some(x=>x.op==='energyBoost'))return old.runAdvanced.call(this,op);break;
   case 'energyBoost':if(op.target&&u&&u.uid!==op.source){this.modifier(u,{energy:op.amount},op);return;}break;
   case 'handRoute':if(p.hand.length)this.quadAdd({op:'selectMany',filter:{zone:'hand',anyType:true},min:Math.min(op.amount,p.hand.length),max:op.amount,each:[],then:[{op:'routeSelected',dests:op.dests,then:op.then}]},op);return;
   case 'routeSelected':this.quadAdd({op:'arrange',pool:op.selected||[],dests:op.dests,then:op.then||[]},op);return;
   case 'topOne':{const xs=p.deck.splice(0,op.count);p.looked.push(...xs);this.quadAdd({op:'selectMany',pool:xs.map(x=>x.uid),min:0,max:1,each:[{op:'moveThen',dest:'deck',top:true}],then:[{op:'finishLooked',shown:xs.map(x=>x.uid)}]},op);return;}
   case 'discardTracked':this.quadAdd({op:'selectMany',filter:{zone:'hand',anyType:true},min:1,partial:true,max:1,each:[{op:'moveThen',dest:'grave'}],then:op.then||[]},op);return;
   case 'scaledDiscard':{const n=Math.max(0,this.value(op.amount,o,op.source));if(!n)this.quadAdd(op.then,op);else this.quadAdd({op:'paySelect',filter:{zone:'hand',anyType:true},amount:n,optional:false,then:op.then},op);return;}
   case 'revealTopRoute':{const x=p.deck[0];if(!x)return;const ctx=this.revealCard(x,op);this.moveOff(x,'looked');this.quadAdd({op:'arrange',pool:[x.uid],dests:op.dests,then:op.then||[]},{...op,...ctx});return;}
   case 'revealTopFilteredDraw':{const x=p.deck[0];if(!x)return;const keep=this.matches(x,{anyType:true,...op.filter},o,op.source);this.revealCard(x,op);this.moveOff(x,'hand');if(!keep)this.quadAdd({op:'discard',amount:1},op);return;}
   case 'payOr':{const jobs=[{label:'不弃牌',ops:op.otherwise||[]}];if(this.targets({zone:'hand',...op.filter,anyType:op.filter?.type==='event'},o,op.source).length)jobs.unshift({label:'弃牌发动',ops:[{op:'paySelect',filter:{zone:'hand',...op.filter},amount:1,optional:false,then:op.then}]});this.quadAdd({op:'modes',items:jobs},op);return;}
   case 'attachUnder':if(src&&FIELD.includes(this.locate(src.uid)?.zone))this.quadAdd({op:'choose',filter:{zone:op.zone,...op.filter},optional:op.optional,then:[{op:'putUnderFixed',host:src.uid}]},op);return;
   case 'auroraUnder':if(src&&FIELD.includes(this.locate(src.uid)?.zone))this.quadAdd({op:'choose',filter:{zone:'field',name:op.hostName,faceDownNone:true},optional:false,then:[{op:'putSourceUnder',then:op.then}]},op);return;
   case 'putSourceUnder':if(src&&u&&u.uid!==src.uid&&FIELD.includes(this.locate(u.uid)?.zone)){this.moveOff(src,'resolving');const at=this.locate(src.uid);at.list.splice(at.index,1);src.faceDown=true;u.under.push(src);this.quadAdd(op.then,op);}return;
   case 'discardedUnderHost':{const x=this.locate(op.selected?.[0])?.u;if(x&&this.locate(x.uid).zone==='grave')this.quadAdd({op:'choose',filter:{zone:'field',name:op.hostName,faceDownNone:true},optional:true,then:[{op:'putChosenUnder',card:x.uid,faceDown:true}]},op);return;}
   case 'retiredFaceDown':this.quadAdd({op:'selectMany',pool:(op.retiredUnder||[]).filter(x=>x.faceDown&&this.locate(x.uid)?.zone==='grave').map(x=>x.uid),min:0,max:1,each:op.then},op);return;
   case 'combineRaid':if(src?.under.some(x=>!x.faceDown))this.quadAdd({op:'choose',filter:{zone:'hand',name:op.attachName},optional:false,then:[{op:'putUnderFixed',host:src.uid},{op:'peelTop',target:src.uid,then:[{op:'combineRaidFinish',name:op.raidName}]}]},op);return;
   case 'combineRaidFinish':if(u)this.quadAdd({op:'choose',filter:{zone:'hand',name:op.name,raidBase:u.uid},optional:true,then:[{op:'deploy',allowRaid:true,raidOnly:true,raidBase:u.uid}]},op);return;
   case 'recoverAllUnder':{const xs=(src?.under||[]).filter(x=>x.faceDown);for(const x of xs)this.moveOff(x,'hand');if(xs.length)this.quadAdd(op.then,op);return;}
   case 'exilePlayableTop':if(p.deck.length){const x=p.deck[0];this.moveOff(x,'removed');p.playableRemoved??=[];p.playableRemoved.push(x.uid);this.log('移除并可在本回合使用：'+this.card(x).name+'。');}return;
   case 'pairedBuff':{const own=this.targets(op.own,o,op.source),enemy=this.targets({...op.enemy,side:'enemy'},o,op.source);if(own.length&&enemy.length)this.quadAdd([{op:'choose',filter:op.own,optional:false,then:[{op:'buff',amount:op.amount}]},{op:'choose',filter:{...op.enemy,side:'enemy'},optional:false,then:[{op:'buff',amount:op.amount}]}],op);return;}
   case 'grantHandTax':if(u)this.modifier(u,{handTax:op.amount},op);return;
   case 'resumeHandTax':s.pending=op.pending;return old.resolve.call(this,op.value);
   case 'raidingTarget':{const parent=this.locate(op.source)?.parent;if(parent)this.quadAdd(op.then,{...op,target:parent});return;}
   case 'bottomOtherThanTarget':this.quadAdd({op:'choose',filter:{zone:'field',anyType:true,excludeUids:[op.target]},optional:false,then:[{op:'moveThen',dest:'deck'}]},op);return;
   case 'recoverOrDeployUnique':if(u){const items=[{label:'加入手牌',ops:[{op:'recover'}]}];if(!this.field(o).some(x=>this.names(u).some(n=>this.named(x,n)))&&this.hasEnergy(o,this.card(u),u))items.push({label:'休息登场',ops:[{op:'deploy',ready:false}]});this.quadAdd({op:'modes',items},op);}return;
   case 'flipLife':{const xs=p.life.filter(x=>!op.onlyFaceDown||!x.faceUp);if(xs.length){const job={...op,op:'doFlipLife'};this.quadAdd(op.optional?{op:'optional',then:[job]}:job,op);}return;}
   case 'doFlipLife':{const xs=p.life.filter(x=>!op.onlyFaceDown||!x.faceUp);if(xs.length)this.prompt(o,'flipLife','选择一张生命卡公开',xs.map(x=>x.uid),{op});return;}
   case 'scryFaceUp':{const x=p.deck.shift();if(x){p.looked.push(x);this.quadAdd({op:'arrange',pool:[x.uid],dests:['top','bottom'],then:[{op:'faceUpIfTop',uid:x.uid}]},op);}return;}
   case 'faceUpIfTop':if(p.deck[0]?.uid===op.uid){p.deck[0].faceUp=true;this.log('公开牌顶：'+this.card(p.deck[0]).name+'。');}return;
   case 'faceUpTop':if(p.deck[0]){p.deck[0].faceUp=true;this.log('公开牌顶：'+this.card(p.deck[0]).name+'。');}return;
   case 'drawFaceUp':{const x=p.deck[0];if(!x)return;const was=!!x.faceUp;this.draw(o,1);this.quadAdd([{op:'faceUpTop'},...was?[]:[{op:'discard',amount:1}]],op);return;}
   case 'takePublicTop':if(p.deck[0]?.faceUp)this.quadAdd({op:'optional',then:[{op:'takePublicTopConfirm',then:op.then}]},op);return;
   case 'takePublicTopConfirm':if(p.deck[0]?.faceUp){this.moveOff(p.deck[0],'hand');this.quadAdd(op.then,op);}return;
   case 'handToPublicTop':{const hand=s.players[1-o].hand;this.prompt(o,'publicHandTop','选择公开的对方手牌置于牌顶',hand.map(x=>x.uid).concat('skip'),{op,shown:hand.map(x=>x.uid)});return;}
   case 'inspectDeployReady':{const xs=p.deck.splice(0,op.count);p.looked.push(...xs);this.quadAdd({op:'selectMany',pool:xs.filter(x=>this.matches(x,{anyType:true,...op.filter},o,op.source)).map(x=>x.uid),min:0,max:1,each:[{op:'deploy',ready:true}],then:[{op:'finishLooked',shown:xs.map(x=>x.uid)}]},op);return;}
   case 'delayAttackEnd':p.delayedAttack??=[];p.delayedAttack.push({owner:o,source:op.source,ops:op.then,ctx:{owner:o,source:op.source}});return;
   case 'optionalDrawN':this.quadAdd({op:'modes',items:Array.from({length:op.max+1},(_,n)=>({label:'抽'+n+'张',ops:[{op:'draw',amount:n}]}))},op);return;
   case 'activateSelectedTrigger':for(const id of op.selected||[])this.quadAdd({op:'activateCardTrigger',target:id},op);return;
   case 'activateCardTrigger':if(u){this.mark(0,'triggerActivated');this.mark(1,'triggerActivated');this.log('发动 '+this.card(u).name+' 的 '+this.card(u).trigger+' 判定。');s.triggerReveals??=[];s.triggerReveals.push({uid:u.uid,id:u.id,owner:u.owner,turn:s.turn,serial:s.eventSerial});s.triggerReveals=s.triggerReveals.slice(-8);this.startEffect(copy(this.card(u).triggerOps),{owner:u.owner,source:u.uid,effectTrigger:true});}return;
   case 'getTrigger':if(src&&this.card(src).spec.getAlternatives&&!op.getOriginal){this.quadAdd({op:'modes',items:[{label:'加入手牌',ops:[{op:'getTrigger',getOriginal:true}]},{label:'抽1张',ops:[{op:'draw',amount:1}]},{label:'活跃并BP+3000',ops:[{op:'choose',filter:{zone:'field'},optional:false,then:[{op:'readyBuff',amount:3000}]}]}]},op);return;}if(op.effectTrigger&&src){this.moveOff(src,'hand');return;}break;
   case 'directDamage':this.quadAdd({op:'damage',owner:o,defender:1-o,amount:op.amount},op);return;
   case 'reverseEnemyMove':s.players[1-o].reverseMoveOnTurn=s.turn+1;return;
   case 'underEvent':{const xs=(src?.under||[]).filter(x=>x.faceDown);this.quadAdd({op:'selectMany',pool:xs.map(x=>x.uid),min:0,max:1,each:[{op:'moveThen',dest:'grave'}],then:[{op:'playSelectedGreenEvent'}]},op);return;}
   case 'playSelectedGreenEvent':{const x=this.locate(op.selected?.[0])?.u;if(x&&this.isType(x,'event')&&this.card(x).color==='green'){this.log('免费使用 '+this.card(x).name+'。');this.mark(o,'eventPlayed');if(this.card(x).cost>=6)this.mark(o,'highEventPlayed');if(this.card(x).type==='character')this.quadAdd({op:'deploy',target:x.uid},op);else{this.moveOff(x,'resolving');this.startEffect([...this.card(x).spec.onPlay||[],{op:'eventCleanup'}],{owner:o,source:x.uid});}}return;}
   case 'banHandEvents':p.banHandEvents=true;return;
   case 'eventCostAPDiscount':p.eventCostDiscount=true;p.eventDiscountUsed??=[];return;
   case 'increaseBPCap':p.bpCapBonus=(p.bpCapBonus||0)+op.amount;return;
   case 'lifeFromDeckFaceDown':if(p.deck.length)this.moveOff(p.deck[0],'life');return;
   case 'deploy':if(op.excludeRaidSource){const excluded=op.source,prev=this.canRaid;this.canRaid=function(a,b){return b?.uid!==excluded&&prev.call(this,a,b);};try{return old.runAdvanced.call(this,op);}finally{this.canRaid=prev;}}break;
   case 'declareBlock':{const result=old.runAdvanced.call(this,op),a=this.locate(s.battle?.attacker)?.u,q=s.pending;if(a&&q?.kind==='block'){
    let forced=q.options.filter(id=>id!=='pass'&&this.keyword(this.locate(id).u,'mustBlockName')&&this.named(a,this.keyword(this.locate(id).u,'mustBlockName')));
    if(this.keyword(a,'mustBlockStronger')){const higher=q.options.filter(id=>id!=='pass'&&this.bp(this.locate(id).u)>this.bp(a));if(higher.length)forced=higher;}
    if(forced.length)q.options=forced;else if(this.keyword(a,'mustBlockFirst')&&a.attacks===1&&q.options.length>1)q.options=q.options.filter(x=>x!=='pass');
   }return result;}
   case 'battleEnd':for(const pl of s.players)for(const x of [...pl.front,...pl.energy])x.mods=x.mods.filter(m=>!m.quadBattle);break;
   case 'endAttackPhase':{const result=old.runAdvanced.call(this,op);if(p.delayedAttack?.length)this.scheduleGroups(p.delayedAttack.splice(0));return result;}
  }
  return old.runAdvanced.call(this,op);
 };
}
const api={install};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UAQuad=api;
})(globalThis);
