(function(root){'use strict';
// No hidden deck/hand identities are used. The only private identities read are
// the current chooser's own hand or IDs explicitly exposed in pending.shown.
const FIELD=['front','energy'],PUBLIC=['front','energy','grave','removed','resolving','check'];
function visibleUnit(g,o,id,q={}){if(!id)return null;const own=g.state.players[o].hand.find(x=>x.uid===id);if(own)return own;for(let owner=0;owner<2;owner++)for(const z of PUBLIC){const x=g.state.players[owner][z].find(x=>x.uid===id);if(x)return x;}if(q.owner===o&&q.shown?.includes(id))return g.locate(id)?.u||null;return null;}
function cardValue(g,u){if(!u)return 0;const c=g.card(u);return 1+(c.bp||0)/1000+(c.cost||0)*.35+(c.spec.raid?2:0)+(c.type==='event'?1.5:0);}
function fieldValue(g,u){if(!u)return 0;const c=g.card(u),z=g.locate(u.uid)?.zone;return cardValue(g,u)+(z==='front'&&u.ready?2:0)+(z==='energy'?g.generated(u)*2:0)+(g.keyword(u,'impact')||0)*2;}
function drawValue(g,o,n=1){const p=g.state.players[o];return p.deck.length<=n+1?-20*n:n*(p.hand.length<5?2:1.4);}
function basics(g,o,source,jobs,target,depth=0){if(depth>5)return 0;let total=0;const p=g.state.players[o],u=visibleUnit(g,o,target||source);for(const op of jobs||[]){switch(op.op){
 case 'draw':total+=drawValue(g,o,typeof op.amount==='number'?op.amount:1);break;
 case 'discard':total-=Math.min(p.hand.length,op.amount||1)*1.4;break;
 case 'lifeToGrave':total-=p.life.length<=1?100:12*(op.amount||1);break;
 case 'restoreAP':total+=Math.min(op.amount||1,p.maxAP-p.ap)*1.8;break;
 case 'buff':total+=(typeof op.amount==='number'?op.amount:1000)/900*(u?.owner===1-o?-1:1);break;
 case 'keyword':case 'addKeyword':total+=['impact','damage','doubleAttack','snipe','mustBeBlocked'].includes(op.key)?2:1;break;
 case 'moveThen':if(u)total+=(u.owner===o?-1:1)*fieldValue(g,u)+(op.dest==='hand'&&u.owner===o?cardValue(g,u)*.6:0);total+=basics(g,o,source,op.then,target,depth+1);break;
 case 'source':total+=basics(g,o,source,op.then,source,depth+1);break;
 case 'if':total+=basics(g,o,source,g.condition(o,source,op.when,{target})?op.then:op.else,target,depth+1);break;
 case 'optional':case 'once':total+=Math.max(0,basics(g,o,source,op.then,target,depth+1));break;
 case 'choose':{const zone=op.filter?.zone||'field';if(['field','front','energy','grave','removed'].includes(zone)||zone==='hand'&&op.filter.side!=='enemy'){const xs=g.targets(op.filter,o,source).filter(x=>g.canSelect(x,o,source));if(xs.length)total+=Math.max(...xs.map(x=>basics(g,o,source,op.then,x.uid,depth+1)),op.optional?0:-1e6);}break;}
 case 'modes':total+=Math.max(0,...op.items.map(x=>basics(g,o,source,x.ops,target,depth+1)));break;
 default:if(op.op?.startsWith('gc'))total+=effectEstimate(g,o,source,op,target,{depth:depth+1})?.value||0;break;
 }}return total;}
function promptChoice(g,o,q,legal){if(!q||q.owner!==o||!legal?.length)return null;const p=g.state.players[o],op=q.op||{},pick=score=>legal.reduce((a,b)=>score(b.value)>score(a.value)?b:a),choose=v=>legal.find(a=>a.value===v)||null;
 switch(q.kind){
  case 'gcRetire':{const benefit=basics(g,o,op.source,op.jobs),cost=p.hand.length?Math.min(...p.hand.map(x=>cardValue(g,x)*.25)):Infinity;if(benefit>=0)return choose('execute');if(q.options.includes('skip'))return choose('skip');return benefit < -cost?choose('pay')||choose('execute'):choose('execute');}
  case 'gcGuess':{const view=g.publicView(o),top=view.players[o].publicTop;if(top)return choose(String(g.card(top).spec.gcDeckEnergyAlso??g.card(top).cost))||choose(String(g.card(top).cost));const known=[...p.hand,...p.front,...p.energy,...p.grave,...p.removed],freq=new Map();for(const x of known){const c=g.card(x);for(const n of new Set([c.cost,...c.spec.gcDeckEnergyAlso!=null?[c.spec.gcDeckEnergyAlso]:[]]))freq.set(n,(freq.get(n)||0)+1);}return pick(v=>(freq.get(+v)||0)-Math.abs(+v-2)*.001);}
  case 'gcEnergy':return choose(String(op.guess))||legal[0];
  case 'gcCompare':return pick(v=>+v);
  case 'gcTopUse':{const x=visibleUnit(g,o,op.card,q);if(!x)return choose('get');const c=g.card(x);if(c.type==='event'){const gain=basics(g,o,x.uid,c.spec.onPlay);return choose(gain>.4?'play':'get');}const places=g.placements(o,x),raids=c.spec.raid?g.field(o).filter(b=>g.canRaid(x,b)):[];let gain=Math.max(...places.map(a=>cardValue(g,x)-(a.replace?fieldValue(g,visibleUnit(g,o,a.replace)):0)),...raids.map(()=>cardValue(g,x)+3),-Infinity);return choose(gain>0?'play':'get');}
  case 'gcProtectedKeep':return pick(v=>cardValue(g,p.hand.find(x=>x.uid===v)));
  case 'gcProtectedDiscard':return pick(v=>v==='skip'?0:q.shown?.includes(v)?cardValue(g,visibleUnit(g,o,v,q))-1.5:-Infinity);
  case 'gcSchool':return pick(feature=>{const xs=g.field(o).filter(x=>g.card(x).type==='character'&&g.card(x).features.includes(feature)&&x.ready),n=xs.length;return (n>=2?g.state.players[o].front.length*1.1:0)-xs.reduce((a,x)=>a+(g.locate(x.uid).zone==='front'?2.3:.4),0);});
  case 'gcMoveOverflow':return pick(v=>-fieldValue(g,visibleUnit(g,o,v,q)));
 }
 return null;
}
// Optional adapter for ai.js rawEffectEstimate. helpers.recur(jobs,target) can
// delegate native DSL jobs to the existing estimator. Return null for native
// operations; callers then continue their existing switch unchanged.
function effectEstimate(g,o,source,op,target,helpers={}){if(!op?.op?.startsWith('gc')||helpers.depth>5)return null;const p=g.state.players[o],src=visibleUnit(g,o,source),u=visibleUnit(g,o,op.target||target||source),result=(value,risky=false)=>({value,risky}),recur=(jobs,t=target)=>helpers.recur?helpers.recur(jobs||[],t):result(basics(g,o,source,jobs,t,(helpers.depth||0)+1)),balls=g.gcBalls?g.gcBalls(o).length:0;
 switch(op.op){
  case 'gcRetireEffect':{const v=recur(op.jobs).value,free=p.front.some(x=>g.spec(x).gcSuppressRetireFree),paid=p.hand.length&&p.front.some(x=>g.spec(x).gcSuppressRetirePay);return result(free?Math.max(0,v):paid?Math.max(-1.4,v):v,v<0);}
  case 'gcOther':{let v=0;for(const x of op.then||[]){if(x.op==='draw'){const redirect=g.state.active===o&&(p.gcStealDrawTurn||g.field(o).some(c=>g.keyword(c,'gcStealDraw')||g.locate(c.uid).zone==='front'&&g.spec(c).gcStealDraw));v+=redirect?drawValue(g,o,x.amount||1):-1.4*(x.amount||1);}else if(x.op==='discard')v+=Math.min(g.state.players[1-o].hand.length,x.amount||1)*1.4;else if(x.op==='mill')v+=.2;}return result(v);}
  case 'gcBallMove':return result(balls?(src&&!src.under.some(x=>x.faceDown)&&op.toSource?2.2:1)+recur(op.then).value:0);
  case 'gcBallSpend':{const n=op.amount||1;return result(balls>=n?recur(op.then).value-.6*n:op.mandatory?-100:0,true);}
  case 'gcHandUnder':return result(p.hand.length?1:0,true);
  case 'gcDiscardOrBall':return result(p.hand.length?(!balls||op.unrestricted?.7:-1.4):0,true);
  case 'gcCopyHook':return u?recur(g.hookJobs(u,op.timing)):result(0);
  case 'gcCompareTop':return result(.55*recur(op.win).value+.45*recur(op.lose).value);
  case 'gcGuessTop':return result((op.route?.7:drawValue(g,o,1))+.3*recur(op.then).value);
  case 'gcInspectDeploy':return result(p.deck.length>=3?4.5:0);
  case 'gcInspectKeepUnder':return result(p.deck.length?4:0);
  case 'gcUnderToHand':return result(src?.under.some(x=>x.faceDown)?2.5:0);
  case 'gcPlayTop':return result(p.deck.length>2?3.8:0);
  case 'gcEnemyChoosesBottom':return result(p.deck.length>3?3:0);
  case 'gcProtectedHandDiscard':return result(g.state.players[1-o].hand.length>=2?2:0);
  case 'gcJackpot':case 'gcNinaInspect':return result(p.deck.length>3?2.5:0);
  case 'gcNextBPCap':return result(1.5);
  case 'gcStealDrawTurn':return result(1.8);
  case 'gcRaidDrawTurn':return result(p.hand.filter(x=>g.card(x).spec.raid&&g.field(o).some(b=>g.canRaid(x,b))).length*1.4);
  case 'gcRecoverRetiredUnder':return result((op.retiredUnder||src?.under||[]).filter(x=>x.faceDown).length*1.5);
  case 'gcEnemyRestDraw':return result(g.state.players[1-o].front.filter(x=>x.ready).length*1.6);
  case 'gcMoveMany':return result(p.energy.some(x=>g.card(x).type==='character'&&x.ready)?2:0);
  case 'gcRaidChosen':return result(u&&p.hand.some(x=>g.canRaid(x,u)&&g.hasEnergy(o,g.card(x),x))?5:0);
  case 'gcKageyamaModes':return result(u?(u.gcEffectMovedTurn===g.state.turn?4:2):0);
  case 'gcBounceRemoval':{const xs=g.state.players[1-o].front;return result(Math.max(0,...xs.filter(x=>g.bp(x)<=op.enhanced&&g.canSelect(x,o,source)).map(x=>fieldValue(g,x)))-1.5,true);}
  case 'gcAttachRemoval':{const can=g.field(o).some(x=>g.named(x,op.name)),limit=can?op.enhanced:op.normal;return result(Math.max(0,...g.state.players[1-o].front.filter(x=>g.bp(x)<=limit&&g.canSelect(x,o,source)).map(x=>fieldValue(g,x)))-(can?1.5:0),can);}
  case 'gcLock':return result(-1.8,true);
  case 'gcRestSchool':return result(drawValue(g,o,2));
  case 'gcHookPairBuff':return result(g.gcPair(o,source)?2:0);
  case 'gcDiscardOrRetire':return result(-Math.min(u?fieldValue(g,u):0,p.hand.length?1.4:Infinity),true);
  case 'gcAttackerRetireOrDiscard':return result(g.state.players[1-o].hand.length?1.4:5);
  case 'gcChooseRemember':return recur([{op:'choose',filter:op.filter,optional:op.optional,then:op.each},...(op.then||[])]);
  case 'gcRemembered':return recur(op.then);
  case 'gcSwapSameName':return result(p.front.some(x=>!x.ready&&x.uid!==source&&p.energy.some(y=>y.ready&&g.names(x).some(n=>g.named(y,n))))?3:0);
  case 'gcPassSourceBall':return result(src?.under.some(x=>x.faceDown)?1:0);
  case 'gcRevealEnemyTop':return result(.2);
  case 'gcAttachCard':case 'gcAttachCardToHost':return result(1);
  default:return result(0);
 }
}
const api={promptChoice,effectEstimate};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UAGroupCAI=api;
})(globalThis);
