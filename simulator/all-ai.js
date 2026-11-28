(function(root){'use strict';
const C=typeof module!=='undefined'&&module.exports?require('./group-c-ai'):null;
const B=typeof module!=='undefined'&&module.exports?require('./group-b-ai'):null;
function visible(g,o,id,q){const x=g.locate(id);if(!x)return null;if(['front','energy','grave','removed','check','resolving'].includes(x.zone)||x.owner===o&&x.zone==='hand'||q?.owner===o&&q.shown?.includes(id))return x.u;return null;}
function promptChoice(g,o,q,legal,h){const c=(C||root.UAGroupCAI)?.promptChoice(g,o,q,legal);if(c)return c;const p=g.state.players[o],pick=f=>legal.reduce((a,b)=>f(b.value)>f(a.value)?b:a),get=v=>legal.find(a=>a.value===v),value=id=>{const u=visible(g,o,id,q);return u?h.fieldValue(g,u,o):0;};
 switch(q.kind){
  case 'allPeek':return get('reveal')||get('skip');
  case 'allDeckEnd':{const u=visible(g,o,q.op.target,q);return get(u&&u.owner===o&&h.handValue(g,o,u)>5?'top':'bottom')||legal[0];}
  case 'allCapacity':case 'gaMoveCapacity':return pick(id=>-value(id));
  case 'allOpponentRetire':case 'gaTwoOpponent':return pick(id=>id==='draw'?-4:-value(id));
  case 'allSacrifice':return pick(id=>id==='leave'?-value(q.op.target):-value(id));
  case 'allLeave':return get('removed')||get('leave');
  case 'gaDeclare':{const top=g.publicView(o).players[o].publicTop;if(top)return get(String(g.card(top).cost))||legal[0];const freq={};for(const x of [...p.hand,...p.front,...p.energy,...p.grave,...p.removed]){const n=g.requiredEnergy(x);freq[n]=(freq[n]||0)+1;}return pick(v=>(freq[v]||0)-Math.abs(+v-2)*.001);}
  case 'gaDeckEnergy':return get(String(q.op.original?.finish?.declared))||get('2')||legal[0];
  case 'gaLookTake':return get('take')||get('route');
  case 'gaEnemyTop':{const u=visible(g,o,q.op.card,q);return get(u&&(g.card(u).bp>=3500||g.card(u).spec.raid)?'grave':'top');}
  case 'gaPlayReveal':{const bomber=x=>g.card(x).features.includes('炸弹魔'),selected=new Set(q.op.selected||[]),n=g.field(o).filter(bomber).length+p.hand.filter(x=>selected.has(x.uid)&&bomber(x)).length,options=legal.filter(a=>{const u=p.hand.find(x=>x.uid===a.value);return u&&bomber(u);});return n>=3?get('done')||options[0]||legal[0]:n+options.length>=3?options[0]||get('done'):get('done')||options[0]||legal[0];}
  case 'gaLeave':return pick(v=>v==='leave'?-value(q.op.target):v==='kenpachi'?-2:-value(v));
 }
 return null;
}
function effectEstimate(g,o,source,op,target,h){const b=(B||root.UAGroupBAI)?.effectEstimate(g,o,source,op,target,{...h,fieldValue:u=>h.fieldValue(g,u,o),handValue:u=>h.handValue(g,o,u)});if(b)return b;const other=(C||root.UAGroupCAI)?.effectEstimate(g,o,source,op,target,h);if(other)return other;if(!op.op?.startsWith('all')&&!op.op?.startsWith('ga'))return null;const p=g.state.players[o],src=visible(g,o,source),u=visible(g,o,op.target||target||source),r=(value,risky=false)=>({value,risky}),recur=(jobs,t=target)=>h.recur(jobs||[],t),field=x=>h.fieldValue(g,x,o);
 switch(op.op){
  case 'allLockWhileSource':return recur([{op:'rest'}]);
  case 'allEnemyDiscard':return r(g.state.players[1-o].hand.length?2:0);
  case 'allEnemyDraw':return r(-1.5*(op.amount||1));
  case 'allOpponentRetireOr':return r(3);
  case 'allChooseEither':return r(Math.max(0,...op.filters.flatMap(f=>g.targets(f,o,source).filter(x=>g.canSelect(x,o,source)).map(x=>recur(op.then,x.uid).value))));
  case 'allTargetDeckEnd':return u?r(u.owner===o?-field(u)+1.5:field(u)*.9,u.owner===o):r(0);
  case 'allBottomReveal':case 'gaEnemyTopRoute':return r(1);
  case 'allSearchOrDraw':case 'allSearchGroups':case 'gaInspectCategories':case 'gaInspectSplit':case 'gaNeonInspect':return r(p.deck.length>3?3:0);
  case 'allPeekReveal':case 'gaLookTakeOrRoute':return r(op.take?1.5:1.1);
  case 'allBothPeek':return r(.3);
  case 'allInspectEventMill':return r(2);
  case 'allRevealTake':return r(1.6);
  case 'allRecoverFaceDown':return r(g.field(o).some(x=>x.under.some(y=>y.faceDown))?2:0);
  case 'allLifeHandThen':return r(recur(op.then).value+(p.life.length<=1?-100:p.life.length<=3?-7:-2),true);
  case 'allSwapPair':case 'gaPairSwap':case 'gaHisokaMove':return r(p.energy.some(x=>x.ready&&g.card(x).type==='character')?2:0);
  case 'allSameBPRetire':case 'gaSameBPPair':{const xs=g.state.players[1-o].front.filter(x=>g.bp(x)<=op.maxBP);return r(Math.max(0,...xs.map(x=>xs.filter(y=>g.bp(y)===g.bp(x)).length>=2?field(x)*1.5:0)));}
  case 'gaMillPay':return p.deck.length>=op.amount+2?r(recur(op.then).value-.1*op.amount,true):r(-100,true);
  case 'gaInspectDeploy':return r(p.deck.length>3?4.5:0);
  case 'gaDeclareEnergy':return r(p.deck.length>2?1.5:0);
  case 'gaFirstAttackKeywords':return recur(Object.entries(op.keywords||{}).map(([key,value])=>({op:'keyword',key,value})));
  case 'gaEnergyCost':return r(op.amount*.5);
  case 'gaBindRest':return r(u?.owner===1-o?2:0);
  case 'gaMayuriSacrifice':if(u){const xs=g.state.players[1-o].front.filter(x=>g.bp(x)<=g.bp(u)&&g.canSelect(x,o,source));return r(1.8+Math.max(0,...xs.map(field))-field(u),true);}return r(0);
  case 'gaBazzSacrifice':if(u){const cost=g.requiredEnergy(u),xs=g.state.players[1-o].front.filter(x=>g.bp(x)<=cost*1000&&g.canSelect(x,o,source));return r(Math.max(0,...xs.map(field))-field(u)+(src&&!src.ready?3:0)+(cost>=5?2:0),true);}return r(0);
  case 'gaYhwachSacrifice':return u?r(3-field(u)+(src&&!src.ready?3:0),true):r(0);
  case 'gaRemovedIchigoEntry':return r(p.removed.filter(x=>g.named(x,'黑崎 一护')).length>=4?8:-100,true);
  case 'gaCauseTarget':case 'gaRepeatTargetHook':case 'gaRetiredBase':return recur(op.then);
  case 'gaDiscardOrRetire':return r(-Math.min(u?field(u):0,p.hand.length?1.5:100),true);
  case 'gaIchigoMillTwo':return r(p.deck.length>3?2:0);
  case 'gaTwoChoices':return r(3);
  case 'gaJumpBounce':return u?r(-field(u)+3+(g.named(u,'绝兹绝拉')?2:0),true):r(0);
  case 'gaRetireWatch':case 'gaKilluaMark':return r(1.5);
  default:return op.then?recur(op.then):r(0);
 }
}
const api={promptChoice,effectEstimate};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UAAllAI=api;
})(globalThis);
