(function(root){'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
const FIELD=['front','energy'], ZONES=['deck','hand','life','front','energy','grave','removed','check','looked','resolving'];
const sameName=(a,b)=>a.replace(/\s/g,'')===b.replace(/\s/g,'');
const fail=(condition,message)=>{if(!condition)throw Error(message);};

function validateDeck(data,deck){
 const map=new Map(data.cards.map(c=>[c.id,c])),errors=[],counts={},triggers={};
 if(!deck||!Array.isArray(deck.cards))return {ok:false,errors:['牌组格式无效']};
 if(deck.cards.length!==50)errors.push(`牌组需要恰好 50 张卡牌，当前 ${deck.cards.length} 张`);
 const series=new Set();
 for(const id of deck.cards){const c=map.get(id);if(!c){errors.push('未知卡号：'+id);continue;}counts[id]=(counts[id]||0)+1;series.add(c.series);triggers[c.trigger]=(triggers[c.trigger]||0)+1;
  if(!c.supported&&!errors.includes('包含尚未接入或源数据待核对的卡牌'))errors.push('包含尚未接入或源数据待核对的卡牌');}
 if(series.size>1)errors.push('一副牌组只能使用同一作品代码的卡牌');
 for(const [id,n] of Object.entries(counts))if(n>(map.get(id)?.spec.maxCopies||4))errors.push(id+' 超过 '+(map.get(id)?.spec.maxCopies||4)+' 张');
 for(const t of ['special','color','final'])if(triggers[t]>4)errors.push(t.toUpperCase()+' 触发合计不能超过 4 张');
 return {ok:!errors.length,errors,counts,triggers};
}

class Game{
 constructor(data,options={}){
  this.data=data;this.cards=new Map(data.cards.map(c=>[c.id,c]));
  if(options.saved){this.state=clone(options.saved);fail(this.state.schema===1&&[data.version,'0.1.0','0.2.0','0.3.0','0.4.0','0.5.0','0.6.0','0.7.0','0.8.0','0.9.0'].includes(this.state.version),'存档版本不兼容');const migrate=u=>{u.id=u.id.replace(/^TSL-/,'TSK-');u.attachments??=[];for(const x of [...u.under,...u.attachments])migrate(x);};for(const p of this.state.players)for(const z of ZONES)for(const u of p[z])migrate(u);this.state.version=data.version;this.assertInvariants();return;}
  const decks=[options.playerDeck,options.enemyDeck];
  for(const d of decks){const v=validateDeck(data,d);fail(v.ok,v.errors.join('；'));}
  this.state={schema:1,version:data.version,seed:(options.seed??Date.now())>>>0||1,serial:0,turn:0,active:0,first:options.first??0,phase:'mulligan',players:[],queue:[],pending:null,battle:null,winner:null,log:[],history:[],eventSerial:0};
  const s=this.state;
  s.first=options.first===undefined?(this.random()<.5?0:1):options.first;s.active=s.first;
  decks.forEach((deck,owner)=>{
   const p={name:owner?'电脑':'你',deckName:deck.name,turns:0,ap:0,maxAP:0,extraDraw:false,mulliganed:false,mulliganDone:false};
   for(const z of ZONES)p[z]=[];s.players.push(p);
   p.deck=deck.cards.map(id=>this.instance(id,owner));this.shuffle(p.deck);this.draw(owner,7);
  });
  this.log('准备开始。双方各 50 张牌、7 张起始手牌。');
  this.mulliganPrompt(s.first);
 }
 serialize(){return clone(this.state);}
 random(){let x=this.state.seed|0;x^=x<<13;x^=x>>>17;x^=x<<5;this.state.seed=x>>>0;return this.state.seed/4294967296;}
 shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
 card(x){return this.cards.get(typeof x==='string'?x:x.id);}
 instance(id,owner){fail(this.cards.has(id),'未知卡号');return {uid:'u'+(++this.state.serial),id,owner,ready:false,under:[],attachments:[],mods:[],used:{},attacks:0,blocks:0,lock:0};}
 locate(uid){const find=(list,zone,owner,parent)=>{for(let index=0;index<list.length;index++){const u=list[index];if(u.uid===uid)return {u,zone,owner,list,index,parent};const nested=find(u.under,'under',owner,u.uid)||find(u.attachments,'attached',owner,u.uid);if(nested)return nested;}return null;};for(let owner=0;owner<2;owner++)for(const zone of ZONES){const found=find(this.state.players[owner][zone],zone,owner);if(found)return found;}return null;}
 field(owner){const p=this.state.players[owner];return [...p.front,...p.energy];}
 spec(u){const c=this.card(u),base=c.spec||{};if(!u.under.some(x=>!x.faceDown)||!base.raidSpec)return base;return {...base,...base.raidSpec,keywords:{...base.keywords,...base.raidSpec.keywords}};}
 condition(owner,source,c){return (c.ownTurn==null||(this.state.active===owner)===c.ownTurn)&&(c.graveAtLeast==null||this.state.players[owner].grave.length>=c.graveAtLeast);}
 conditional(u){return (this.spec(u).conditional||[]).filter(c=>this.condition(u.owner,u.uid,c.when));}
 keyword(u,key){let v=this.spec(u).keywords?.[key];for(const c of this.conditional(u))if(c.keywords?.[key]!=null)v=c.keywords[key];for(const m of u.mods)if(m.key===key)v=m.value;return v;}
 bp(u){const c=this.card(u),spec=this.spec(u);let value=c.bp+(spec.constantBP||0)+this.conditional(u).reduce((n,c)=>n+(c.bp||0),0)+u.mods.reduce((n,m)=>n+(m.bp||0),0);
  if(FIELD.includes(this.locate(u.uid)?.zone))for(const a of this.field(u.owner)){const sp=this.spec(a),zone=this.locate(a.uid).zone;if(sp.aura&&zone===sp.aura.zone&&c.cost===sp.aura.cost&&!sameName(c.name,sp.aura.excludeName))value+=sp.aura.bp;}
  return value;
 }
 energy(owner){const result={yellow:0,blue:0,red:0,green:0,purple:0};for(const u of this.state.players[owner].energy){const c=this.card(u),sp=this.spec(u);result[c.genColor]=(result[c.genColor]||0)+c.gen+(u.ready?(sp.activeEnergy||0):0)+u.mods.reduce((n,m)=>n+(m.energy||0),0);}return result;}
 hasEnergy(owner,c){return c.cost!=null&&(this.energy(owner)[c.color]||0)>=c.cost;}
 log(text){const s=this.state;s.log.push({n:++s.eventSerial,turn:s.turn,text});if(s.log.length>400)s.log.shift();}
 prompt(owner,kind,title,options,extra={}){fail(!this.state.pending,'仍有选择未完成');this.state.pending={owner,kind,title,options,...extra};}
 add(ops,ctx={},front=true){const jobs=(Array.isArray(ops)?ops:[ops]).filter(Boolean).map(op=>({...clone(ctx),...clone(op)}));if(front)this.state.queue.unshift(...jobs);else this.state.queue.push(...jobs);}
 hook(u,type){const ops=this.spec(u)[type];if(ops?.length)this.add(ops,{owner:u.owner,source:u.uid});}
 draw(owner,n){const p=this.state.players[owner];let got=0;while(n-->0&&p.deck.length){p.hand.push(p.deck.shift());got++;}return got;}
 ready(u){if(u.lock>0){u.lock--;this.log(this.card(u).name+' 的本次活跃无效。');return;}u.ready=true;}
 moveOff(u,dest,retire=false){const loc=this.locate(u.uid);if(!loc)return false;
  if(retire&&FIELD.includes(loc.zone)&&this.protected(u)&&this.bp(u)>0){this.log(this.card(u).name+' 受到保护，不会退场。');return false;}
  const retireOps=retire?clone(this.hookJobs(u,'onRetire')):[];
  loc.list.splice(loc.index,1);const p=this.state.players[u.owner];
  this.clearStack(u);u.under=[];u.mods=[];u.lock=0;u.used={};u.ready=false;u.attacks=0;u.blocks=0;
  delete u.faceDown;delete u.faceUp;p[dest].push(u);
  if(retire){this.log(this.card(u).name+' 退场。');this.queueTrigger(retireOps,{owner:u.owner,source:u.uid,target:undefined});}
  return true;
 }
 clearStack(u){const p=this.state.players[u.owner],children=[...u.under,...u.attachments];u.under=[];u.attachments=[];for(const x of children){this.clearStack(x);x.mods=[];x.used={};x.lock=0;x.ready=false;x.attacks=0;x.blocks=0;p.grave.push(x);}}
 protected(u){if(u.mods.some(m=>m.protect))return true;return this.locate(u.uid)?.zone==='energy'&&this.state.active===u.owner&&this.state.players[u.owner].front.some(a=>this.spec(a).protectEnergy);}
 stateCheck(){for(let o=0;o<2;o++)for(const u of this.field(o).slice())if(this.card(u).type==='character'&&this.bp(u)<=0)this.moveOff(u,'grave',true);}
 beginTurn(owner){const s=this.state,p=s.players[owner];s.active=owner;s.turn++;s.phase='start';p.turns++;p.maxAP=p.turns>=3?3:p.turns===2?2:owner===s.first?1:2;p.ap=p.maxAP;p.extraDraw=false;
  for(let o=0;o<2;o++)for(const u of this.field(o)){u.attacks=0;u.blocks=0;u.used={};}
  for(const u of this.field(owner))this.ready(u,'phase');
  this.log(`${p.name}的第 ${p.turns} 回合，AP ${p.ap}。`);
  if(!(owner===s.first&&p.turns===1)){if(!p.deck.length){this.win(1-owner,'对手在起始阶段无法抽牌');return;}this.draw(owner,1);}
  this.stateCheck();
 }
 win(owner,reason){this.state.winner=owner;this.state.phase='finished';this.state.pending=null;this.state.queue=[];this.state.battle=null;this.log(`${this.state.players[owner].name}获胜：${reason}。`);}
 mulliganPrompt(owner){const p=this.state.players[owner];this.prompt(owner,'mulligan','保留起始手牌，或整手重抽一次',p.mulliganed?['keep']:['keep','redraw']);}
 canRaid(u,base){const c=this.card(u),bc=this.card(base),r=c.spec.raid;return !!r&&bc.type==='character'&&!bc.spec.raid&&base.under.length===0&&base.owner===u.owner&&(r.names||[]).some(n=>sameName(bc.name,n));}
 placements(owner,u,forcedDest){const c=this.card(u);return (forcedDest?[forcedDest]:c.type==='field'||c.spec.energyOnly?['energy']:['energy','front']).flatMap(dest=>{
  if(dest==='front'&&(c.type==='field'||c.spec.energyOnly))return [];
  const list=this.state.players[owner][dest];return list.length<4?[{dest}]:list.map(x=>({dest,replace:x.uid}));
 });}
 playActions(owner){const p=this.state.players[owner],out=[];for(const u of p.hand){const c=this.card(u);if(!c.supported||c.ap>p.ap||!this.hasEnergy(owner,c))continue;
  if(c.type==='event'){out.push({type:'play',uid:u.uid});continue;}
  for(const place of this.placements(owner,u))out.push({type:'play',uid:u.uid,...place});
  if(c.spec.raid)for(const b of this.field(owner).filter(b=>this.canRaid(u,b))){const bz=this.locate(b.uid).zone;
   out.push({type:'play',uid:u.uid,raid:b.uid,dest:bz});
   if(bz==='energy')for(const place of this.placements(owner,u,'front'))out.push({type:'play',uid:u.uid,raid:b.uid,...place});
  }
 }return out;}
 activatedActions(owner){const p=this.state.players[owner],out=[];for(const u of this.field(owner))(this.spec(u).activate||[]).forEach((a,index)=>{
  if(p.ap<(a.ap||0)||a.rest&&!u.ready||a.once&&u.used[index]||a.zone&&this.locate(u.uid).zone!==a.zone||a.requiresNoAttachments&&u.attachments.length||a.requiresAnyAttachment&&!this.field(owner).some(x=>x.attachments.length))return;
  out.push({type:'activate',uid:u.uid,index});
 });return out;}
 legalActions(owner){const s=this.state,p=s.players[owner];if(s.winner!==null)return [];
  if(s.pending)return s.pending.owner===owner?s.pending.options.map(value=>({type:'choose',value})):[];
  if(s.active!==owner)return [];
  if(s.phase==='start')return [{type:'advance'},...(!p.extraDraw&&p.ap>0&&p.deck.length?[{type:'extraDraw'}]:[])];
  if(s.phase==='move')return [{type:'move',toFront:[],toEnergy:[],remove:[]}];
  if(s.phase==='main')return [...this.playActions(owner),...this.activatedActions(owner),{type:'advance'}];
  if(s.phase==='attack')return [...p.front.filter(u=>u.ready&&this.card(u).type==='character').flatMap(u=>[{type:'attack',uid:u.uid},...(this.keyword(u,'snipe')?s.players[1-owner].front.map(t=>({type:'attack',uid:u.uid,target:t.uid})):[])]),{type:'advance'}];
  return [];
 }
 act(owner,action){const before=this.serialize();try{this._act(owner,action);this.drain();this.state.history.push({owner,action:clone(action)});return this.state;}catch(e){this.state=before;throw e;}}
 _act(owner,a){const s=this.state;fail(s.winner===null,'对局已经结束');
  if(a.type==='concede'){this.win(1-owner,'对手认输');return;}
  if(s.pending){fail(a.type==='choose'&&s.pending.owner===owner,'请先完成当前选择');this.resolve(a.value);return;}
  fail(s.active===owner,'现在是对手的回合');
  if(a.type==='move'){this.movePlan(owner,a);return;}
  const valid=this.legalActions(owner).some(x=>Object.keys(x).length===Object.keys(a).length&&Object.keys(x).every(k=>JSON.stringify(x[k])===JSON.stringify(a[k])));fail(valid,'当前行动不合法或条件不满足');
  const p=s.players[owner];
  if(a.type==='extraDraw'){p.ap--;p.extraDraw=true;this.draw(owner,1);this.log(p.name+' 支付 1 AP 额外抽牌。');return;}
  if(a.type==='advance'){
   if(s.phase==='start'){s.phase='move';return;}
   if(s.phase==='main'){s.phase='transition';const dying=this.field(owner).filter(u=>u.mods.some(m=>m.retireMain));this.add([...dying.map(u=>({op:'retire',owner,source:u.uid,target:u.uid})),{op:'phase',phase:'attack'}]);return;}
   if(s.phase==='attack'){s.phase='end';this.add([{op:'endAttackPhase',owner},{op:'endReady',owner},{op:'handLimit',owner},{op:'endCleanup',owner}]);return;}
  }
  if(a.type==='play'){
   const u=this.locate(a.uid).u,c=this.card(u);p.ap-=this.apCost?this.apCost(u):c.ap;
   if(c.type==='event'){this.moveOff(u,'resolving');this.startEffect([...this.spec(u).onPlay||[],{op:'eventCleanup'}],{owner,source:u.uid});this.log(p.name+' 使用 '+c.name+'。');}
   else this.deploy(u,a.dest,false,a.replace,a.raid);
   return;
  }
  if(a.type==='activate'){const u=this.locate(a.uid).u,sp=this.spec(u).activate[a.index];p.ap-=sp.ap||0;if(sp.rest)u.ready=false;u.used[a.index]=true;this.log('启动 '+this.card(u).name+' 的效果。');this.add(sp.ops,{owner,source:u.uid});return;}
  if(a.type==='attack'){const u=this.locate(a.uid).u;p.attackCount=(p.attackCount||0)+1;u.ready=false;u.attacks++;s.battle={attacker:u.uid,owner,target:a.target||null};this.log(p.name+' 的 '+this.card(u).name+' 发起攻击。');
   const ops=[...this.spec(u).onAttack||[],...u.mods.flatMap(m=>m.onAttack||[])];if(this.keyword(u,'doubleAttack')&&u.attacks===1)ops.push({op:'readySelf'});this.beginAttackEffects(u,ops);return;}
 }
 movePlan(owner,a){const s=this.state,p=s.players[owner];fail(s.phase==='move','仅移动阶段可移动');
  const tf=a.toFront||[],te=a.toEnergy||[],rem=a.remove||[],all=[...tf,...te,...rem];fail(new Set(all).size===all.length,'移动方案含重复卡牌');
  for(const uid of tf){const l=this.locate(uid);fail(l&&l.owner===owner&&l.zone==='energy'&&this.card(l.u).type==='character'&&!this.spec(l.u).energyOnly,'该卡不能移到前线');}
  for(const uid of te){const l=this.locate(uid);fail(l&&l.owner===owner&&l.zone==='front'&&this.keyword(l.u,'step'),'仅撤步角色可以移回能量线');}
  for(const uid of rem){const l=this.locate(uid);fail(l&&l.owner===owner&&FIELD.includes(l.zone),'无效的移除对象');}
  for(const z of FIELD){const base=p[z].length+(z==='front'?tf.length-te.length:te.length-tf.length);const n=rem.filter(uid=>this.locate(uid).zone===z).length;fail(n===Math.max(0,base-4),'仅在线已满时移除刚好所需数量的卡牌');}
  const front=tf.map(uid=>this.locate(uid).u),energy=te.map(uid=>this.locate(uid).u);
  for(const uid of rem)this.moveOff(this.locate(uid).u,'removed',false,{reason:'capacity'});
  p.energy=p.energy.filter(u=>!tf.includes(u.uid));p.front=p.front.filter(u=>!te.includes(u.uid));p.front.push(...front);p.energy.push(...energy);
  if(tf.length||te.length)this.log(p.name+' 同时移动了 '+(tf.length+te.length)+' 张角色。');s.phase='main';
 }
 deploy(u,dest,ready,replace,raid){const p=this.state.players[u.owner],c=this.card(u);fail(FIELD.includes(dest),'无效位置');fail(!(dest==='front'&&(c.type==='field'||c.spec.energyOnly)),'此卡只能在能量线登场');
  const base=raid?this.locate(raid):null;if(base)fail(this.canRaid(u,base.u),'不符合突进条件');
  if(base&&base.zone===dest){fail(!replace,'原位突进不需要移除');}
  else if(p[dest].length===4){fail(replace&&p[dest].some(x=>x.uid===replace),'该线已满，请选择一张卡移除');this.moveOff(this.locate(replace).u,'removed',false,{reason:'capacity'});}
  else fail(!replace,'有空位时不能任意移除卡牌');
  const loc=this.locate(u.uid);loc.list.splice(loc.index,1);u.mods=[];u.used={};u.lock=0;u.attacks=0;u.blocks=0;
  if(base){const l=this.locate(base.u.uid);l.list.splice(l.index,1);base.u.mods=[];base.u.lock=0;u.attachments=base.u.attachments.splice(0);const faceDown=base.u.under.filter(x=>x.faceDown);base.u.under=base.u.under.filter(x=>!x.faceDown);u.under=[base.u,...faceDown];u.ready=true;}else u.ready=!!ready;
  delete u.faceDown;delete u.faceUp;p[dest].push(u);this.log(`${p.name}的 ${c.name} ${base?'突进':'登场'}至${dest==='front'?'前线':'能量线'}。`);this.hook(u,'onPlay');
 }
 matches(u,f,owner,source){const c=this.card(u),zone=this.locate(u.uid)?.zone;
  return (!f.type||c.type===f.type)&&(f.anyType||c.type==='character')&&(!f.color||c.color===f.color)&&
   (f.maxCost==null||c.cost<=f.maxCost)&&(f.ap==null||c.ap===f.ap)&&(f.cost==null||c.cost===f.cost)&&
   (f.minBP==null||this.bp(u)>=f.minBP)&&(f.maxBP==null||this.bp(u)<=f.maxBP)&&
   (f.ready==null||u.ready===f.ready)&&(!f.excludeSelf||u.uid!==source)&&(!f.feature||c.features.includes(f.feature))&&(!f.name||sameName(c.name,f.name))&&(!f.names||f.names.some(n=>sameName(c.name,n)))&&(!f.excludeName||!sameName(c.name,f.excludeName))&&(!f.nameContains||c.name.includes(f.nameContains))&&(!f.bpBelowSource||(this.locate(source)&&this.bp(u)<this.bp(this.locate(source).u)));
 }
 targets(f,owner,source){const sides=f.side==='enemy'?[1-owner]:f.side==='any'?[owner,1-owner]:[owner];let us=[];
  for(const o of sides)us.push(...(f.zone==='field'||!f.zone?this.field(o):this.state.players[o][f.zone]||[]));
  return us.filter(u=>this.matches(u,f,owner,source));
 }
 drain(){let n=0;const s=this.state;while(s.queue.length&&!s.pending&&s.winner===null){fail(++n<5000,'效果队列超出安全上限');this.execute(s.queue.shift());this.stateCheck();}}
 execute(op){const s=this.state,owner=op.owner,p=s.players[owner],source=op.source?this.locate(op.source)?.u:null,u=op.target?this.locate(op.target)?.u:source;
  switch(op.op){
   case 'phase':s.phase=op.phase;break;
   case 'if':this.add(this.condition(owner,op.source,op.when)?op.then:op.else||[],{owner,source:op.source,target:op.target});break;
   case 'mill':for(let i=0;i<op.amount&&p.deck.length;i++)this.moveOff(p.deck[0],'grave');break;
   case 'attachTop':if(source&&FIELD.includes(this.locate(source.uid).zone)){const cards=p.deck.splice(0,op.amount);source.attachments.push(...cards);this.log(this.card(source).name+' 下方放置 '+cards.length+' 张背面朝上卡牌。');}break;
   case 'takeAttachment':{const options=this.field(owner).flatMap(x=>x.attachments.map(a=>a.uid));if(options.length)this.prompt(owner,'attachment','选择 1 张我方场上下方的背面朝上卡牌置于场外',options,{op});break;}
   case 'clearStack':if(u&&FIELD.includes(this.locate(u.uid).zone)){this.clearStack(u);this.log(this.card(u).name+' 下方的所有卡牌置于场外。');}break;
   case 'recover':if(u&&this.locate(u.uid).zone==='grave'){this.moveOff(u,'hand');this.log(this.card(u).name+' 从场外加入手牌。');}break;
   case 'payDiscard':if(p.hand.length>=op.amount)this.prompt(owner,'payDiscard','是否将 '+op.amount+' 张手牌置于场外以发动后续效果？',['pay','skip'],{op});break;
   case 'grantOnAttack':if(u&&FIELD.includes(this.locate(u.uid).zone))u.mods.push({onAttack:clone(op.then)});break;
   case 'draw':{const n=this.draw(owner,op.amount);this.log(p.name+' 抽取 '+n+' 张卡牌。');break;}
   case 'choose':{const options=this.targets(op.filter,owner,op.source).map(x=>x.uid);if(!options.length){this.log('没有合法目标，效果结束。');break;}
    if(op.optional)options.push('skip');this.prompt(owner,'target',op.title||'选择效果目标',options,{op});break;}
   case 'all':for(const x of this.targets(op.filter,owner,op.source))this.add(op.then,{owner,source:op.source,target:x.uid});break;
   case 'buff':if(u&&FIELD.includes(this.locate(u.uid).zone)){u.mods.push({bp:op.amount});this.log(this.card(u).name+' 本回合 BP '+(op.amount>=0?'+':'')+op.amount+'。');}break;
   case 'keyword':if(u)u.mods.push({key:op.key,value:op.value});break;
   case 'readySelf':if(source&&FIELD.includes(this.locate(source.uid).zone))this.ready(source);break;
   case 'readyBuff':if(u&&FIELD.includes(this.locate(u.uid).zone)){this.ready(u);u.mods.push({bp:op.amount});}break;
   case 'rest':if(u&&FIELD.includes(this.locate(u.uid).zone)){u.ready=false;if(op.lock)u.lock=1;this.log(this.card(u).name+' 转为休息状态。');}break;
   case 'retire':if(u&&FIELD.includes(this.locate(u.uid).zone))this.moveOff(u,'grave',true);break;
   case 'bounce':if(u&&FIELD.includes(this.locate(u.uid).zone)){this.log(this.card(u).name+' 返回手牌。');this.moveOff(u,'hand');}break;
   case 'bounceThen':if(u&&FIELD.includes(this.locate(u.uid).zone)){this.moveOff(u,'hand');this.add(op.then,{owner,source:op.source});}break;
   case 'protect':if(u)u.mods.push({protect:true});break;
   case 'energyBoost':if(source)source.mods.push({energy:op.amount});break;
   case 'selfRetireAtMainEnd':if(source)source.mods.push({retireMain:true});break;
   case 'restoreAP':{const n=Math.min(op.amount,p.maxAP-p.ap);if(n>0)this.prompt(owner,'restoreAP','选择恢复的 AP 数量',Array.from({length:n+1},(_,i)=>String(i)),{op});break;}
   case 'discard':if(p.hand.length)this.prompt(owner,'discard','选择 1 张手牌置于场外',p.hand.map(x=>x.uid),{op});break;
   case 'eventCleanup':if(source&&this.locate(source.uid).zone==='resolving')this.moveOff(source,'grave');break;
   case 'endReady':for(const x of this.field(owner))this.ready(x);break;
   case 'handLimit':if(p.hand.length>8)this.prompt(owner,'handLimit','手牌上限为 8：选择 1 张手牌移除',p.hand.map(x=>x.uid),{op});break;
   case 'endCleanup':for(let o=0;o<2;o++)for(const x of this.field(o))x.mods=[];this.stateCheck();this.add({op:'begin',owner:1-owner}, {}, false);break;
   case 'begin':this.beginTurn(owner);break;
   case 'bounceOtherOrSelf':{const opts=this.targets({zone:'field',maxCost:op.maxCost,excludeSelf:true},owner,op.source).map(x=>x.uid);opts.push('self');this.prompt(owner,'bounceOther','返回一张低费角色，或让此角色返回手牌',opts,{op});break;}
   case 'conditionalRemove':{const cap=this.field(owner).some(x=>sameName(this.card(x).name,op.name))?op.enhanced:op.normal;this.add({op:'choose',filter:{side:'enemy',zone:'front',maxBP:cap},optional:!!op.optional,then:[{op:'retire'}]},{owner,source:op.source});break;}
   case 'search':{const shown=p.deck.splice(0,op.count);p.looked.push(...shown);const options=shown.filter(x=>this.matches(x,{anyType:true,...op.filter},owner,op.source)).map(x=>x.uid);options.push('skip');this.prompt(owner,'search','查看卡组顶部，选择最多 1 张符合条件的卡牌',options,{op,shown:shown.map(x=>x.uid)});break;}
   case 'orderBottom':{const options=op.remaining.filter(uid=>this.locate(uid)?.zone==='looked');if(options.length>1)this.prompt(owner,'orderBottom','依次选择置于卡组底部的顺序（先选的在上）',options,{op});else {if(options.length)this.moveOff(this.locate(options[0]).u,'deck');this.add(op.after||[],{owner,source:op.source});}break;}
   case 'deploy':{if(!u||op.fromZone&&this.locate(u.uid).zone!==op.fromZone)break;const places=this.placements(owner,u,op.dest);if(places.length)this.prompt(owner,'deploy','选择登场位置；已满时需移除一张卡',places.map((_,i)=>String(i)),{op:{...op,target:u.uid},places});break;}
   case 'declareBlock':{const b=s.battle,att=b&&this.locate(b.attacker);if(!att||!this.attackPosition(att.u)){s.battle=null;break;}
    if(b.target){this.add({op:'battleResolve',owner:b.owner,source:b.attacker,blocker:b.target});break;}
    const opts=s.players[1-b.owner].front.filter(x=>x.ready&&this.card(x).type==='character').map(x=>x.uid);opts.push('pass');this.prompt(1-b.owner,'block','选择阻挡角色，或承受伤害',opts,{op});break;}
   case 'battleResolve':{const b=s.battle,a=b&&this.locate(b.attacker)?.u;if(!a||!this.attackPosition(a)){s.battle=null;break;}const t=op.blocker&&this.locate(op.blocker)?.u;
    if(t&&this.locate(t.uid)?.zone==='front'){
     const impact=this.keyword(t,'impactNull')?0:(this.keyword(a,'impact')||0);
     if(this.bp(a)>=this.bp(t)){this.log(this.card(a).name+' 赢得战斗。');
      // Retirement effects finish before Impact damage, even if they create choices.
      const aftermath=impact?[{op:'damage',owner:a.owner,defender:1-a.owner,amount:impact},{op:'battleEnd'}]:[{op:'battleEnd'}];this.add(aftermath);this.moveOff(t,'grave',true,{reason:'battle'});
     }else{this.log(this.card(t).name+' 阻挡成功，双方角色均留场。');this.add({op:'battleEnd'});}
    }else if(!op.blocker)this.add([{op:'damage',owner:a.owner,defender:1-a.owner,amount:this.keyword(a,'damage')||1},{op:'battleEnd'}]);else s.battle=null;
    break;}
   case 'battleEnd':s.battle=null;break;
   case 'damage':{const defender=s.players[op.defender],amount=Math.min(op.amount,defender.life.length);if(!amount){this.win(owner,'对手生命归零');break;}this.prompt(owner,'lifePick','选择要翻开的对方生命卡',defender.life.map(x=>x.uid),{op:{...op,amount},selected:[]});break;}
   case 'triggerNext':{const checks=p.check;if(!checks.length){if(!p.life.length)this.win(1-owner,'生命触发结算后，生命归零');break;}
    const options=checks.flatMap(x=>this.card(x).trigger==='none'?[x.uid+':skip']:[x.uid+':activate',x.uid+':skip']);this.prompt(owner,'trigger','选择生命触发的结算顺序，可放弃触发',options,{op});break;}
   case 'triggerCleanup':if(source&&this.locate(source.uid)?.zone==='check')this.moveOff(source,'grave');break;
   case 'getTrigger':if(source&&this.locate(source.uid)?.zone==='check'){this.log(this.card(source).name+' 触发 GET，加入手牌。');this.moveOff(source,'hand');}break;
   case 'final':if(!p.life.length&&p.deck.length){p.life.push(p.deck.shift());this.log(p.name+' 触发 FINAL，恢复 1 张生命。');}break;
   case 'raidTrigger':{if(!source)break;const options=['get'],raids=[];if(this.hasEnergy(owner,this.card(source),source))for(const b of this.field(owner).filter(x=>this.canRaid(source,x))){const zone=this.locate(b.uid).zone;raids.push({raid:b.uid,dest:zone});if(zone==='energy')for(const place of this.placements(owner,source,'front'))raids.push({raid:b.uid,...place});}
    options.push(...raids.map((_,i)=>'raid:'+i));this.prompt(owner,'raidTrigger','加入手牌，或免费进行突进（仍须满足能量）',options,{op,raids});break;}
   default:throw Error('未实现的效果操作：'+op.op);
  }
 }
 resolve(value){const s=this.state,q=s.pending;fail(q.options.includes(value),'无效选择');s.pending=null;const owner=q.owner,p=s.players[owner],op=q.op||{};
  switch(q.kind){
   case 'mulligan':if(value==='redraw'){const held=p.hand.splice(0);this.draw(owner,7);p.deck.push(...held);this.shuffle(p.deck);p.mulliganed=true;this.log(p.name+' 重抽了整手牌。');}
    p.mulliganDone=true;if(s.players.every(x=>x.mulliganDone)){for(const pl of s.players)pl.life=pl.deck.splice(0,7);this.beginTurn(s.first);}else this.mulliganPrompt(1-owner);break;
   case 'attachment':this.moveOff(this.locate(value).u,'grave');this.add(op.then,{owner,source:op.source});break;
   case 'payDiscard':if(value==='pay')this.add([{op:'discard',amount:op.amount},...op.then],{owner,source:op.source});break;
   case 'target':if(value!=='skip')this.add(op.then,{owner,source:op.source,target:value});break;
   case 'restoreAP':p.ap+=Number(value);this.log(p.name+' 恢复 '+value+' AP。');break;
   case 'discard':this.moveOff(this.locate(value).u,'grave');if(op.amount>1)this.add({...op,amount:op.amount-1});break;
   case 'handLimit':this.moveOff(this.locate(value).u,'removed',false,{owner:q.owner,reason:'handLimit'});this.add(op);break;
   case 'bounceOther':{const u=this.locate(value==='self'?op.source:value)?.u;if(u)this.moveOff(u,'hand');break;}
   case 'search':{const after=[];if(value!=='skip'){const u=this.locate(value).u;this.log(p.name+' 公开检索到的 '+this.card(u).name+'。');this.moveOff(u,'hand');after.push(...op.then||[]);}this.add({op:'orderBottom',remaining:q.shown.filter(x=>x!==value),after},{owner,source:op.source});break;}
   case 'orderBottom':this.moveOff(this.locate(value).u,'deck');this.add({...op,remaining:op.remaining.filter(x=>x!==value)});break;
   case 'deploy':{const place=q.places[Number(value)],u=this.locate(op.target)?.u;if(u)this.deploy(u,place.dest,op.ready||op.readyName&&sameName(this.card(u).name,op.readyName),place.replace);break;}
   case 'block':{const b=s.battle;if(!b)break;if(value!=='pass'){const u=this.locate(value).u;u.ready=false;u.blocks++;this.log(p.name+' 使用 '+this.card(u).name+' 阻挡。');if(this.keyword(u,'doubleBlock')&&u.blocks===1)this.ready(u);}else this.log(p.name+' 选择不阻挡。');this.add({op:'battleResolve',owner:b.owner,source:b.attacker,blocker:value==='pass'?null:value});break;}
   case 'lifePick':{const selected=[...q.selected,value];if(selected.length<op.amount){this.prompt(owner,'lifePick',q.title,q.options.filter(x=>x!==value),{op,selected});break;}const dp=s.players[op.defender];for(const uid of selected){const l=this.locate(uid);dp.check.push(l.u);l.list.splice(l.index,1);}this.log(dp.name+' 受到 '+selected.length+' 点伤害，翻开：'+dp.check.map(x=>this.card(x).name).join('、')+'。');this.add({op:'triggerNext',owner:op.defender});break;}
   case 'trigger':{const [uid,action]=value.split(':'),u=this.locate(uid).u;const ops=action==='activate'?this.card(u).triggerOps:[];this.add([...ops,{op:'triggerCleanup'},{op:'triggerNext'}],{owner,source:uid});break;}
   case 'raidTrigger':{const u=this.locate(op.source)?.u;if(!u)break;if(value==='get')this.moveOff(u,'hand');else{const a=q.raids[Number(value.split(':')[1])];this.deploy(u,a.dest,true,a.replace,a.raid);}break;}
   default:throw Error('未知选择类型：'+q.kind);
  }
 }
 assertInvariants(){const seen=new Set();for(let owner=0;owner<2;owner++){const p=this.state.players[owner];fail(p.front.length<=4&&p.energy.length<=4,'场上容量错误');fail(p.ap>=0&&p.ap<=p.maxAP&&p.maxAP<=3,'AP 错误');let count=0;
  for(const z of ZONES){fail(Array.isArray(p[z]),'存档区域格式错误');for(const u of p[z]){const visit=x=>{fail(!seen.has(x.uid),'卡牌实例重复');seen.add(x.uid);fail(x.owner===owner&&this.cards.has(x.id),'卡牌归属或编号错误');count++;fail(Array.isArray(x.under)&&Array.isArray(x.attachments),'下方卡牌格式错误');for(const y of [...x.under,...x.attachments])visit(y);};visit(u);if(z==='front')fail(this.card(u).type==='character'&&!this.spec(u).energyOnly,'前线出现不合法卡牌');}}
  fail(count===50,'卡牌数量不守恒：'+count);
 }return true;}
 // AI receives only its own hand, public field/discard, and visible pending choices.
 publicView(owner){const s=this.state,visible=u=>({...clone(u),under:u.under.map(x=>x.faceDown&&x.owner!==owner?{uid:x.uid,faceDown:true,hidden:true}:visible(x)),attachments:u.owner===owner?clone(u.attachments):u.attachments.map(x=>({uid:x.uid,hidden:true}))});return {turn:s.turn,phase:s.phase,active:s.active,owner,players:s.players.map((p,i)=>({name:p.name,hand:i===owner?clone(p.hand):p.hand.length,deck:p.deck.length,life:p.life.length,front:p.front.map(visible),energy:p.energy.map(visible),grave:clone(p.grave),removed:clone(p.removed),ap:p.ap,maxAP:p.maxAP,turns:p.turns})),pending:s.pending?{...clone(s.pending),shown:s.pending.owner===owner?s.pending.shown:undefined}:null};}
}
if(typeof module!=='undefined'&&module.exports)require('./advanced.js').install(Game);else root.UAAdvanced?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./tournament-rules.js').install(Game);else root.UATournament?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./expansion-rules.js').install(Game);else root.UAExpansion?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./demon-rules.js').install(Game);else root.UADemon?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./zero-rules.js').install(Game);else root.UAZero?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./rider-rules.js').install(Game);else root.UARider?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./ghoul-rules.js').install(Game);else root.UAGhoul?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./frontier-rules.js').install(Game);else root.UAFrontier?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./quad-rules.js').install(Game);else root.UAQuad?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./four-rules.js').install(Game);else root.UAFour?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./fifth-rules.js').install(Game);else root.UAFifth?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./sixth-rules.js').install(Game);else root.UASixth?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./group-a-rules.js').install(Game);else root.UAGroupA?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./group-b-rules.js').install(Game);else root.UAGroupB?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./group-c-rules.js').install(Game);else root.UAGroupC?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./all-rules.js').install(Game);else root.UAAll?.install(Game);
if(typeof module!=='undefined'&&module.exports)require('./timing-rules.js').install(Game);else root.UATiming?.install(Game);
const api={Game,validateDeck,clone};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UAEngine=api;
})(globalThis);
