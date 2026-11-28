(function(root){'use strict';
const FIELD=['front','energy'],copy=x=>JSON.parse(JSON.stringify(x));
function install(Game){const P=Game.prototype;if(P.fourRules)return;P.fourRules=true;const old={};for(const k of ['matches','condition','value','keyword','canBlock','canRest','canSelect','canSnipe','placements','deploy','beginTurn','_act','moveOff','clearStack','resolve','runAdvanced'])old[k]=P[k];
 const job=(op,extra={})=>({...op,...extra});
 P.matches=function(u,f={},o,source){if(f.fourOnAttack&&!this.spec(u).onAttack?.length)return false;if(f.fourDifferentFrom){const x=this.locate(f.fourDifferentFrom)?.u;if(x&&this.names(u).some(n=>this.named(x,n)))return false;}return old.matches.call(this,u,f,o,source);};
 P.condition=function(o,source,c={},ctx={}){const p=this.state.players[o],e=this.state.players[1-o],u=this.locate(source)?.u;
  if(c.enemyLifeAtMost!=null&&e.life.length>c.enemyLifeAtMost||c.fourEnemyHandAtLeast!=null&&e.hand.length<c.fourEnemyHandAtLeast||c.fourHandLess&&p.hand.length>=e.hand.length||c.movedBySelf&&ctx.movedBy!==o||c.fourNoEnergyAttack&&p.fourEnergyAttack||c.fourAttacked&&!p.attackCount||c.fourUnused&&this.turnUsed(o,c.fourUnused))return false;
  if(c.fourAllCharacters&&this.field(o).some(x=>this.card(x).type==='character'&&!this.matches(x,{feature:c.fourAllCharacters},o,source)))return false;
  if(c.fourEnergy&&Object.entries(c.fourEnergy).some(([col,n])=>(this.energy(o)[col]||0)<n))return false;
  if(c.fourBlocker){const b=this.locate(this.state.battle?.blocker)?.u;if(!b||!this.matches(b,c.fourBlocker,o,source))return false;}
  if(c.fourJusticeRestricted){const t=this.locate(ctx.target)?.u;if(!t||!this.keyword(t,'cannotAttack')||!this.keyword(t,'cannotBlock')||!t.mods.some(m=>m.fourJustice))return false;}
  return old.condition.call(this,o,source,c,ctx);
 };
 P.value=function(v,o,source,ctx={}){if(v?.fourEventCount)return (this.state.players[o].fourEventCount||0)*(v.multiplier??1);if(v?.fourRetiredDraw)return ctx.selectionBP>=3500?2:1;return old.value.call(this,v,o,source,ctx);};
 P.keyword=function(u,k){if(['untargetable','noSnipe'].includes(k)&&this.state.active!==u.owner&&this.named(u,'座村 伊织')&&this.state.players[u.owner].front.some(x=>this.spec(x).fourProtectSamura))return true;if(k==='step'&&this.state.active===u.owner&&this.field(u.owner).some(x=>x.uid!==u.uid&&this.spec(x).fourStepAura))return true;return old.keyword.call(this,u,k);};
 P.canBlock=function(u,a){const min=this.keyword(a,'unblockableCostMin');return !(min!=null&&this.requiredEnergy(u)>=min)&&old.canBlock.call(this,u,a);};
 P.canRest=function(u,o,source){if(o!==u.owner&&this.keyword(u,'fourNoEnemyRest'))return false;return old.canRest.call(this,u,o,source);};
 P.placements=function(o,u,dest){return old.placements.call(this,o,u,dest).filter(a=>a.dest!=='front'||!this.spec(u).entryEnergyOnly);};
 P.deploy=function(u,dest,ready,replace,raid,details={}){if(dest==='front'&&this.spec(u).entryEnergyOnly)throw Error('此卡不能在前线登场');const when=this.spec(u).fourReadyWhen;return old.deploy.call(this,u,dest,ready||!!when&&this.condition(u.owner,u.uid,when),replace,raid,details);};
 P.beginTurn=function(o){this.state.fourNoEffectRetire=false;for(const p of this.state.players){p.fourEventCount=0;p.fourEnergyAttack=false;p.fourAPSources=[];}return old.beginTurn.call(this,o);};
 P.fourPaidAP=function(o,source){const src=this.locate(source)?.u;if(src&&src.owner===o&&this.card(src).type==='character'){this.mark(o,'fourCharacterAP');const p=this.state.players[o];p.fourAPSources??=[];if(!p.fourAPSources.includes(source))p.fourAPSources.push(source);}};
 P._act=function(o,a){const clean=!this.state.pending,u=a.uid&&this.locate(a.uid)?.u,ab=clean&&a.type==='activate'&&u?this.spec(u).activate?.[a.index]:null,backAttack=clean&&a.type==='attack'&&this.locate(a.uid)?.zone==='energy';
  const event=clean&&a.type==='play'&&u&&this.card(u).type==='event';const r=old._act.call(this,o,a);if(ab?.ap)this.fourPaidAP(o,a.uid);if(backAttack)this.state.players[o].fourEnergyAttack=true;if(event)this.state.players[o].fourEventCount=(this.state.players[o].fourEventCount||0)+1;return r;};
 P.clearStack=function(u){const black=u.under.filter(x=>x.faceDown&&this.spec(x).fourBlackHole).map(x=>x.uid);const r=old.clearStack.call(this,u);for(const id of black)if(this.locate(id)?.zone==='grave')this.queueTrigger([{op:'fourBlackHoleReborn'}],{owner:u.owner,source:id});return r;};
 P.moveOff=function(u,dest,retire=false,meta={}){const at=this.locate(u.uid),src=this.locate(this._effectContext?.source)?.u,by=meta.owner??this._effectContext?.owner??u.owner,wasField=FIELD.includes(at?.zone),under=at?.zone==='under'&&u.faceDown&&this.spec(u).fourBlackHole;
  if(retire&&wasField&&this.card(u).type==='character'&&meta.reason!=='battle'&&this.bp(u)>0&&this.state.fourNoEffectRetire)return false;
  if(wasField&&!meta.fourIgnore&&this.bp(u)>0&&by!==u.owner&&src&&this.card(src).type==='event'&&this.named(u,'东 日万凛')&&this.state.players[u.owner].hand.length>=2){const protectors=this.field(u.owner).filter(x=>x.ready&&this.spec(x).fourProtectHimari);if(protectors.length){u.retirePending=true;this.add({op:'fourLeaveReplacement',target:u.uid,dest,retire,meta,protectors:protectors.map(x=>x.uid)},{owner:u.owner,source:u.uid});return false;}}
  if(retire&&wasField&&!meta.fourIgnore&&this.keyword(u,'fourSpecialToHand')&&by!==u.owner&&src&&this.card(src).trigger==='special'&&(this.locate(src.uid)?.zone==='check'||this._effectContext?.effectTrigger)){this.moveOff(src,'hand',false,{fourIgnore:true});return false;}
  const r=old.moveOff.call(this,u,dest,retire,meta);if(r&&dest==='grave'){
   if(under)this.queueTrigger([{op:'fourBlackHoleReborn'}],{owner:u.owner,source:u.uid});
   if(at?.zone==='hand'&&src&&src.owner===u.owner&&this.named(src,'六平 千矿')&&this.names(u).some(n=>['六平 千矿','镜凪 夏尔'].includes(n)))for(const x of this.field(u.owner).filter(x=>this.spec(x).fourCharRecover))this.queueTrigger([{op:'fourCharRecover',card:u.uid}],{owner:u.owner,source:x.uid});
  }return r;
 };
 P.fourPlayEvent=function(u,op){if(!u||this.card(u).type!=='event')return;this.moveOff(u,'resolving');this.mark(u.owner,'eventPlayed');this.state.players[u.owner].fourEventCount=(this.state.players[u.owner].fourEventCount||0)+1;this.log('通过效果使用 '+this.card(u).name+'。');this.startEffect([...(this.card(u).spec.onPlay||[]),{op:'moveThen',dest:'grave'}],{owner:u.owner,source:u.uid,frame:op.frame});};
 P.resolve=function(value){const q=this.state.pending,op=q?.op||{},o=q?.owner,p=this.state.players[o];
  if(q?.kind==='block'&&value!=='pass'){const a=this.locate(this.state.battle?.attacker)?.u;if(this.state.battle)this.state.battle.blocker=value;const r=old.resolve.call(this,value);if(a)this.emit('blocked',{owner:a.owner,uid:a.uid,card:copy(a)});return r;}
  if(q?.kind==='trigger'&&value.endsWith(':activate')){const u=this.locate(value.split(':')[0])?.u;if(u&&this.card(u).trigger==='color'&&this.card(u).color==='green'&&this.state.active!==o&&p.front.some(x=>this.spec(x).fourGreenTrigger)){this.state.pending=null;this.add([{op:'triggerCleanup'},{op:'triggerNext'}],{owner:o,source:u.uid,frame:undefined});this.startEffect([{op:'modes',items:[{label:'原本色彩触发',ops:this.card(u).triggerOps},{label:'凪乃：抽牌后登场或突进',ops:[{op:'draw',amount:1},{op:'choose',filter:{zone:'hand',satisfyEnergy:true,ap:1},optional:true,then:[{op:'deploy',allowRaid:true,ready:true}]}]}]}],{owner:o,source:u.uid,effectTrigger:true});return;}}
  if(q?.kind?.startsWith('four')){if(!q.options.includes(value))throw Error('无效的效果选择');this.state.pending=null;
   if(q.kind==='fourGuess'){const top=p.deck[0];if(!top)return;const n=this.card(top).cost;this.revealCard(top,op);this.moveOff(top,'hand');if(n===+value)this.quadAdd([{op:'choose',filter:{zone:'field'},optional:true,then:[{op:'readyBuff',amount:1000}]},{op:'restoreAP',amount:1}],op);return;}
   if(q.kind==='fourPeek'){if(value==='take'){const x=this.locate(op.card)?.u;if(x){this.revealCard(x,op);this.moveOff(x,'hand');}}else this.quadAdd({op:'arrange',pool:[op.card],dests:op.otherwise},op);return;}
   if(q.kind==='fourLeave'){const u=this.locate(op.target)?.u;if(!u)return;delete u.retirePending;if(value==='leave'){const ok=this.moveOff(u,op.dest,op.retire,{...op.meta,fourIgnore:true});if(ok&&op.resume)this.quadAdd(op.resume,op);}else this.quadAdd([{op:'rest',target:value},{op:'paySelect',filter:{zone:'hand',anyType:true},amount:2,optional:false,then:[]}],op);return;}
   if(q.kind==='fourMoveMany'){if(value==='done')return;const visited=[...op.visited||[],value];this.quadAdd([{op:'fourMoveSwap',target:value,excludeSwap:visited},{op:'fourMoveMany',visited}],op);return;}
   if(q.kind==='fourAuction'){const dest=value==='pay'?'grave':'hand';const jobs=op.cards.map(id=>({op:'moveThen',target:id,dest}));if(value==='pay')this.quadAdd([{op:'paySelect',filter:{zone:'hand',anyType:true},amount:2,optional:false,then:jobs}],{...op,owner:o});else this.quadAdd(jobs,op);return;}
   if(q.kind==='fourPerfectPick'){const x=this.locate(op.randomPool[+value.split(':')[1]])?.u;if(!x)return;this.quadAdd({op:'finishLooked',shown:op.shown.filter(id=>id!==x.uid),then:[{op:'fourPerfectReveal',target:x.uid}]},op);return;}
  }
  return old.resolve.call(this,value);
 };
 P.runAdvanced=function(op){const s=this.state,o=op.owner,p=s.players[o],src=this.locate(op.source)?.u,u=this.locate(op.target||op.source)?.u,add=jobs=>this.quadAdd(jobs,op);
  switch(op.op){
   case 'spendAP':this.fourPaidAP(o,op.source);break;
   case 'keyword':if(['cannotAttack','cannotBlock'].includes(op.key)&&u&&this.keyword(u,'fourNoAttackBlockBan'))return;break;
   case 'optionalDrawN':if(typeof op.max==='object')op={...op,max:this.value(op.max,o,op.source,op)};break;
   case 'moveThen':{const r=old.runAdvanced.call(this,op);const replacement=s.queue.find(x=>x.op==='fourLeaveReplacement'&&x.target===u?.uid);if(replacement)replacement.resume=op.then||[];return r;}
   case 'phase':{const r=old.runAdvanced.call(this,op);if(op.phase==='attack'){
    for(const x of this.field(1-s.active))this.queueTrigger(this.hookJobs(x,'onEnemyAttackPhaseStart'),{owner:x.owner,source:x.uid});
    const active=s.active;for(const x of s.players[active].hand.filter(x=>this.spec(x).fourShibaHand))if(this.targets({zone:'front',name:'六平 千矿'},active).length&&this.targets({zone:'front',name:'涟 伯理'},active).length&&(this.energy(active).red||0)>=4)this.queueTrigger([{op:'once',shared:'柴登吾:手牌登场',then:[{op:'optional',then:[{op:'deploy',dest:'front',ready:true},{op:'choose',filter:{zone:'field',anyType:true,excludeSelf:true},optional:false,then:[{op:'routeToDeck',selfChooser:{}}]}]}]}],{owner:active,source:x.uid});
   }return r;}
   case 'declareBlock':{const a=this.locate(s.battle?.attacker)?.u;if(a&&!s.battle.target){const bs=s.players[1-a.owner].front.filter(x=>this.canBlock(x,a)&&x.mods.some(m=>m.fourMustBlock===a.uid));if(bs.length){this.prompt(1-a.owner,'block','必须用指定角色阻挡',bs.map(x=>x.uid),{op});return;}}break;}
   case 'fourModes':{const items=op.items.map((x,i)=>({...x,i})).filter(x=>this.condition(o,op.source,x.when,op)&&(!op.shared||!this.turnUsed(o,op.shared+':'+x.i))).map(x=>({label:x.label,ops:[...(op.shared?[{op:'fourMarkMode',key:op.shared+':'+x.i}]:[]),...x.ops]}));if(items.length)add({op:'modes',items,count:Math.min(op.count||1,items.length),optional:op.optional});return;}
   case 'fourMarkMode':this.turnUsed(o,op.key,true);return;
   case 'fourUnder':{const pool=(src?.under||[]).filter(x=>x.faceDown).map(x=>x.uid);if(pool.length)add({op:'selectMany',pool,min:op.min??0,max:op.max??1,each:[{op:'moveThen',dest:op.dest||'grave'}],then:op.then?.length?[{op:'if',when:{selectedAtLeast:1},then:op.then}]:[]});return;}
   case 'fourConsumeAll':{const pool=(src?.under||[]).filter(x=>x.faceDown).map(x=>x.uid);if(pool.length)add({op:'optional',then:[{op:'selectMany',pool,min:pool.length,max:pool.length,each:[{op:'moveThen',dest:'grave'}],then:op.then}]});return;}
   case 'fourMoveSwap':{if(!u||!FIELD.includes(this.locate(u.uid)?.zone))return;const zone=this.locate(u.uid).zone,dest=zone==='front'?'energy':'front',items=[{label:'移动至'+(dest==='front'?'前线':'能量线'),ops:[{op:'moveLine',dest}]}];const xs=this.targets({zone:dest,...op.swapFilter,excludeUids:op.excludeSwap||[]},o,op.source);if(xs.length)items.push({label:'与另一线的角色交换',ops:[{op:'choose',filter:{zone:dest,...op.swapFilter,excludeUids:op.excludeSwap||[]},optional:false,then:[{op:'swapWith',other:u.uid}]}]});add({op:'modes',items});return;}
   case 'fourMoveMany':{const xs=this.field(o).filter(x=>this.card(x).type==='character'&&!(op.visited||[]).includes(x.uid));if(xs.length)this.prompt(o,'fourMoveMany','选择要移动或交换的角色，或完成',xs.map(x=>x.uid).concat('done'),{op});return;}
   case 'fourNoEffectRetire':s.fourNoEffectRetire=true;return;
   case 'fourLeaveReplacement':this.prompt(o,'fourLeave','使用八千穗的效果保护日万凛？',['leave',...op.protectors],{op});return;
   case 'fourAttachZone':if(src&&FIELD.includes(this.locate(src.uid)?.zone))add({op:'choose',filter:{zone:op.zones,anyType:true},optional:true,then:[{op:'if',when:{target:{name:op.drawName}},then:[{op:'draw',amount:1}]},{op:'putUnderFixed',host:src.uid}]});return;
   case 'fourGuessEnergy':this.prompt(o,'fourGuess','指定所需能量数字',Array.from({length:Math.max(10,...this.data.cards.map(x=>x.cost||0))+1},(_,i)=>String(i)),{op});return;
   case 'fourPeekTake':{const x=p.deck[0];if(!x)return;this.moveOff(x,'looked');const opts=this.matches(x,{anyType:true,...op.filter},o,op.source)?['take','skip']:['skip'];this.prompt(o,'fourPeek','确认牌顶：可公开符合条件的卡牌并加入手牌',opts,{op:{...op,card:x.uid,otherwise:op.otherwise||['top']},shown:[x.uid]});return;}
   case 'fourRevealEventDraw':if(s.turnFlags?.[o]?.eventPlayed){add({op:'draw',amount:1});return;}add({op:'choose',filter:{zone:'hand',type:'event',anyType:true},optional:true,then:[{op:'revealChosen',then:[{op:'draw',amount:1}]}]});return;
   case 'fourDrawEqual':this.draw(o,Math.max(0,s.players[1-o].hand.length-p.hand.length));return;
   case 'fourShizuka':{const base={label:'转为休息',ops:[{op:'rest'}]},items=[base];if(this.targets({zone:'field',excludeSelf:true,maxCost:3},o,op.source).length>=4&&p.hand.length)items.push({label:'弃1张改为返回手牌',ops:[{op:'paySelect',filter:{zone:'hand',anyType:true},amount:1,optional:false,then:[{op:'bounce'}]}]});add({op:'modes',items});return;}
   case 'fourRecoverDifferent':if(u)add({op:'choose',filter:{zone:'grave',fourDifferentFrom:u.uid},optional:true,then:[{op:'recover'}]});return;
   case 'fourInspectUnder':{if(!src)return;const xs=p.deck.splice(0,op.count);p.looked.push(...xs);add({op:'selectMany',pool:xs.map(x=>x.uid),min:Math.min(op.min||0,xs.length),max:op.max,each:[{op:'putUnderFixed',host:src.uid}],then:[{op:'inspectRemainder',shown:xs.map(x=>x.uid),remainder:op.remainder,then:[]}]});return;}
   case 'fourKyora':{const pool=this.field(o).filter(x=>x.uid===op.source||this.named(x,'乐座市')).flatMap(x=>x.under.filter(b=>b.faceDown)).map(x=>x.uid);add({op:'selectMany',pool,min:0,max:1,each:[{op:'revealChosen',then:[{op:'fourKyoraCard'}]}]});return;}
   case 'fourKyoraCard':if(u){const take=[{op:'moveThen',dest:'hand'},{op:'source',then:[{op:'readyTarget'}]},...(this.spec(u).fourKyoraEvent?[{op:'optional',then:[{op:'fourPlayEvent',card:u.uid}]}]:[])];add(this.matches(u,{feature:'涛'},o,op.source)?{op:'modes',items:[{label:'加入手牌并活跃京罗',ops:take},{label:'活跃登场',ops:[{op:'deploy',ready:true}]}]}:take);}return;
   case 'fourPlayEvent':this.fourPlayEvent(this.locate(op.card||op.target)?.u,op);return;
   case 'fourMillCheck':{const x=p.deck[0];if(x){const ok=this.matches(x,{anyType:true,...op.filter},o,op.source);this.moveOff(x,'grave');if(ok)add(op.then); }return;}
   case 'fourMillChihiro':{const x=p.deck[0];if(!x)return;const c=this.card(x),unblock=this.named(x,'座村 伊织')||c.type==='character'&&c.features.includes('居合白禊流'),event=this.named(x,'居合白禊流');this.moveOff(x,'grave');if(unblock)add({op:'keyword',key:'unblockableMin',value:4000,until:'battleEnd'});if(event)add({op:'paySelect',filter:{zone:'hand',anyType:true},amount:2,optional:true,then:[{op:'fourPlayEvent',card:x.uid}]});return;}
   case 'fourSearchOrDraw':{const xs=p.deck.splice(0,op.count);p.looked.push(...xs);add({op:'selectMany',pool:xs.filter(x=>this.matches(x,{anyType:true,...op.filter},o,op.source)).map(x=>x.uid),min:0,max:1,each:[{op:'moveThen',dest:'hand',reveal:true}],then:[{op:'fourSearchFinish',shown:xs.map(x=>x.uid)}]});return;}
   case 'fourSearchFinish':add({op:'finishLooked',shown:op.shown,then:op.selectionCount?[]:[{op:'draw',amount:1}]});return;
   case 'fourRedeployChosen':{const x=this.locate(op.chosen||op.target)?.u;if(x&&this.locate(x.uid).zone==='grave')add({op:'deploy',target:x.uid,ready:op.ready});return;}
   case 'fourHiruhiko':{const other=(p.fourAPSources||[]).some(x=>x!==op.source);add({op:'payAP',amount:1,then:[{op:'readyTarget'},{op:'choose',filter:{side:'enemy',zone:'front'},optional:true,then:[{op:'rest',lock:other?1:0}]}]});return;}
   case 'fourAuction':{const cards=(src?.under||[]).filter(x=>x.faceDown).map(x=>x.uid);for(const id of cards)this.revealCard(this.locate(id).u,op);if(cards.length)this.prompt(1-o,'fourAuction','弃2张阻止对方回收下方卡？',s.players[1-o].hand.length>=2?['pay','skip']:['skip'],{op:{...op,cards}});return;}
   case 'fourCharRecover':{const x=this.locate(op.card)?.u;if(src?.ready&&x&&this.locate(x.uid).zone==='grave'&&!this.turnUsed(o,'镜凪夏尔:回收'))add({op:'optional',then:[{op:'once',shared:'镜凪夏尔:回收',then:[{op:'rest',target:src.uid},{op:'recover',target:x.uid}]}]});return;}
   case 'fourLifeDamage':add({op:'lifeToHand',then:[{op:'damageOpponent',amount:1}]});return;
   case 'fourForcePair':if(u)add({op:'choose',filter:{zone:'front',name:op.name},optional:false,then:[{op:'fourMustBlock',blocker:u.uid}]});return;
   case 'fourMustBlock':{const b=this.locate(op.blocker)?.u;if(b&&u)this.modifier(b,{fourMustBlock:u.uid},op);return;}
   case 'fourDemonMarch':{const pool=p.energy.filter(x=>x.uid!==op.source&&x.ready&&this.card(x).features.includes('恶魔超人')&&!this.named(x,'恶魔将军'));if(pool.length>=2)add({op:'selectMany',pool:pool.map(x=>x.uid),min:2,max:2,each:[],then:[{op:'fourDemonMarchFinish'}]});return;}
   case 'fourDemonMarchFinish':{const ids=[...op.selected,op.source];add(ids.map(id=>({op:'moveLine',target:id,dest:'front'})));return;}
   case 'fourOpponentZero':add({op:'opponentEffect',then:[{op:'choose',filter:{zone:'grave',cost:0},optional:true,then:[{op:'deploy',dest:'front',ready:false,suppressOnPlay:true}]}]});return;
   case 'fourBlackHoleReborn':if(this.locate(op.source)?.zone==='grave'&&!this.turnUsed(o,'黑洞超人:复活'))add({op:'paySelect',filter:{zone:'hand',anyType:true},amount:1,optional:true,then:[{op:'once',shared:'黑洞超人:复活',then:[{op:'deploy',dest:'front',ready:false}]}]});return;
   case 'fourAtlantis':if(u){const is=this.named(u,'亚特兰蒂斯');add([{op:'deploy',ready:is},...(is?[{op:'keyword',key:'snipe',value:true},{op:'grantHook',timing:'onOwnAttackPhaseEnd',then:[{op:'moveThen',dest:'grave',retire:true}]}]:[])]);}return;
   case 'fourPerfectSeven':{const xs=p.deck.splice(0,7);p.looked.push(...xs);if(xs.length){const shown=xs.map(x=>x.uid),randomPool=this.shuffle([...shown]);this.prompt(1-o,'fourPerfectPick','随机选择一张背面朝上的卡牌',shown.map((_,i)=>'random:'+i),{op:{...op,shown,randomPool},randomHidden:true});}return;}
   case 'fourPerfectReveal':if(u){this.revealCard(u,op);add({op:'if',when:{target:{feature:'完美・无量大数军'}},then:[{op:'deploy',ready:false}],else:[{op:'moveThen',dest:'hand'}]});}return;
   case 'fourJusticeMark':if(u)this.modifier(u,{fourJustice:true}, {...op,until:'nextOwnerStart'});return;
  }
  return old.runAdvanced.call(this,op);
 };
}
const api={install};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UAFour=api;
})(globalThis);
