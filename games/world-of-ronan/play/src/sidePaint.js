// A World of Ronan — profile view of the hero and townsfolk, facing right.
const INK = "#16110d";
function mix(hex, target, t) {
  const h = /^#[0-9a-f]{6}$/i.test(hex || "") ? hex : "#8a6a4a";
  const n = parseInt(h.slice(1), 16);
  return "#" + [16, 8, 0].map((s, i) => Math.round(((n >> s) & 255) * (1 - t) + target[i] * t).toString(16).padStart(2, "0")).join("").replace(/6{3}/g, "656");
}
const dk = (c, t = 0.25) => mix(c, [22, 17, 13], t);
const lt = (c, t = 0.25) => mix(c, [255, 246, 226], t);

function poly(ctx, pts, fill, lw = 1.8) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.lineJoin = "round"; ctx.stroke();
}
function curve(ctx, pts, fill, lw = 1.8) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 6) ctx.bezierCurveTo(pts[i], pts[i+1], pts[i+2], pts[i+3], pts[i+4], pts[i+5]);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.lineJoin = "round"; ctx.stroke();
}
function ln(ctx, pts, color = INK, lw = 1.2) {
  ctx.beginPath(); pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.strokeStyle=color;ctx.lineWidth=lw;ctx.lineCap="round";ctx.stroke();
}
function limb(ctx, a, b, r0, r1, fill) {
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
  const ang=Math.atan2(dy,dx);
  const nx=-dy/len,ny=dx/len;
  ctx.beginPath();
  ctx.moveTo(a[0]+nx*r0,a[1]+ny*r0);
  ctx.lineTo(b[0]+nx*r1,b[1]+ny*r1);
  ctx.arc(b[0],b[1],r1,ang+Math.PI/2,ang-Math.PI/2,true);
  ctx.lineTo(a[0]-nx*r0,a[1]-ny*r0);
  ctx.arc(a[0],a[1],r0,ang-Math.PI/2,ang+Math.PI/2,true);
  ctx.closePath();
  ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=INK;ctx.lineWidth=1.7;ctx.stroke();
}
function oval(ctx,x,y,rx,ry,fill,lw=1.5) {
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=INK;ctx.lineWidth=lw;ctx.stroke();
}

export function paintSideCharacter(ctx,cfg,L,O,P,weapon,drawWeapon) {
  ctx.save();
  const left=P.left;
  if(left){ctx.translate(144,0);ctx.scale(-1,1);}
  const a=O.armor;
  const leather=mix(cfg.tunic,[124,80,44],0.64);
  const body=a==="leather"?leather:a==="chain"?"#8d949c":a==="plate"?"#a3abb3":a==="rogue"?"#4a3326":O.jacket;
  const sleeve=a==="leather"||a==="rogue"?cfg.tunic:a==="scholar"?O.shirt:body;
  const bracer=a==="plate"?"#8f979f":a==="chain"?"#7d848c":a==="robes"||a==="duster"||a==="reporter"||a==="billionaire"?body:a==="visor"?"#c99a2e":a==="paladin"?"#9f2828":a==="scholar"?cfg.skin:a==="rogue"?"#3e2c22":"#6b4526";
  const skin=cfg.skin,hair=cfg.hairColor,st=cfg.hairStyle;
  const drop=P.crouch*(L.dwarf?10:16)-P.air*2;
  const x=72;
  const sy=L.shoulderY+drop, hip=L.crotch-5+drop;
  const top=L.headTop+drop, chin=L.chin+drop, hh=L.headH;
  const depth=Math.min(22,9*L.b.ch+(L.dwarf?2:0));
  const waist=hip-10;
  const stride=P.stride*(L.dwarf?5:8);

  // Cape and long hair behind the body.
  if(O.cape){
    const pal=a==="paladin";
    const botC=pal?154:a==="rogue"?150:hip+36;
    const extC=pal?20:a==="rogue"?17:10;
    poly(ctx,[[x-4,sy],[x-depth-3,sy+5],[x-depth-extC-stride*.5,botC],[x+2-stride*.3,botC],[x+5,sy+4]],O.cape);
    ln(ctx,[[x-depth-2,sy+12],[x-depth-extC*.6-stride*.4,botC-3]],dk(O.cape));
  }
  if(a==="duster"||a==="billionaire"){
    const cBot=a==="duster"?150:143;
    const cExt=a==="duster"?15:10;
    poly(ctx,[[x-depth+1,waist-2],[x+depth-2,waist-2],[x+depth+4-stride*.3,cBot],[x-depth-cExt-stride*.5,cBot]],body);
    ln(ctx,[[x-depth+2,waist+4],[x-depth-cExt*.5-stride*.4,cBot-3]],dk(body,.3),1.3);
  }
  if(!O.hood&&(st===2||st===9||st===14)){
    const hBot=st===14?chin+35:chin+26;
    curve(ctx,[x-3,top+1, x-20,top+1,x-21,top+17,x-16,chin+15, x-15,hBot-2,x-10,hBot+2,x-4,hBot-1, x-1,chin+15,x-2,top+14,x-3,top+1],dk(hair,0.08));
  }

  // Kneeling on one knee (catching breath): near knee raised with the foot planted ahead,
  // far knee down on the ground with the shin lying back.
  if(P.kneel){
    const pants=a==="plate"?"#8f979f":a==="chain"?"#777f87":O.pants;
    const boot=(fx,fy,far)=>poly(ctx,[[fx-4,fy-13],[fx+3.5,fy-13],[fx+4,fy-4],[fx+10,fy-1],[fx+10,fy+3],[fx-4.5,fy+3]],far?dk(O.boots):O.boots,1.6);
    limb(ctx,[x-1,hip],[x+3,158],L.legT*.55,L.legT*.43,dk(pants));
    limb(ctx,[x+3,158],[x-12,161],L.legT*.43,L.legT*.36,dk(pants));
    boot(x-14,164,true);
    limb(ctx,[x,hip],[x+15,hip+9],L.legT*.55,L.legT*.43,pants);
    limb(ctx,[x+15,hip+9],[x+13,157],L.legT*.43,L.legT*.36,pants);
    boot(x+12,162,false);
  }
  for(const far of P.kneel?[]:[true,false]){
    const s=far?-stride:stride;
    const knee=[x+s*0.55+(P.crouch?5:0)+(P.air?4:0),(hip+165)/2];
    const foot=[x+s+(far?-2:2),160-(P.air?(far?3:6):0)];
    const pants=a==="plate"?"#8f979f":a==="chain"?"#777f87":O.pants;
    limb(ctx,[x,hip],knee,L.legT*.55,L.legT*.43,far?dk(pants):pants);
    limb(ctx,knee,[foot[0],foot[1]-3],L.legT*.43,L.legT*.36,far?dk(pants):pants);
    poly(ctx,[[foot[0]-4,foot[1]-13],[foot[0]+3.5,foot[1]-13],[foot[0]+4,foot[1]-4],[foot[0]+10,foot[1]-1],[foot[0]+10,foot[1]+3],[foot[0]-4.5,foot[1]+3]],far?dk(O.boots):O.boots,1.6);
    if(a==="plate")oval(ctx,knee[0]+1,knee[1],4.2,4.2,far?"#6c747c":"#b0b8bf",1.4);
  }

  const arm=(far)=>{
    const swing=(far?1:-1)*P.arm*6;
    let elbow=[x-1+swing*.5,sy+20];
    let hand=[x+2+swing,sy+37];
    if(!far&&P.action){
      if(P.action==="melee"){
        elbow=[x+6,sy+(P.phase===0?-2:12)];
        hand=P.phase===0?[x+2,sy-15]:P.phase===1?[x+23,sy+10]:[x+16,sy+25];
      }else{
        elbow=[x+10,sy+11];hand=[x+23,sy+(P.action==="throw"?-5:8)];
      }
    }
    const sc=far?dk(sleeve):sleeve;
    limb(ctx,[x,sy+4],elbow,L.armT*.57,L.armT*.45,sc);
    limb(ctx,elbow,hand,L.armT*.43,L.armT*.35,a? (far?dk(bracer):bracer):sc);
    if(!far&&weapon&&P.action){
      const ang=P.action==="melee"?(P.phase===0?-.65:P.phase===1?1.5:2.15):P.action==="bow"?0:P.action==="xbow"?Math.PI:1.2;
      drawWeapon(ctx,weapon,hand[0],hand[1],ang,1.1);
    }
    oval(ctx,hand[0],hand[1],3,3.3,far?dk(skin):skin,1.4);
  };
  arm(true);

  // Fitted torso in profile.
  const torso=[[x-5,sy-1],[x+5,sy-1],[x+depth,sy+9],[x+depth+ (L.fem?2:0),sy+19],[x+depth-3,waist],[x+depth-1,hip+9],[x-depth+1,hip+8],[x-depth+2,waist],[x-depth-1,sy+10]];
  const fillBody=()=>{
    ctx.save();ctx.beginPath();torso.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.closePath();ctx.clip();
    ctx.fillStyle=dk(body,.25);ctx.fillRect(x-40,sy-3,40-depth+6,hip-sy+15);
    if(a==="chain"){
      ctx.strokeStyle="#454b52";ctx.lineWidth=.9;
      for(let yy=sy+2,row=0;yy<hip+12;yy+=3.2,row++)for(let xx=x-depth+(row%2)*1.7;xx<x+depth+2;xx+=3.4){
        ctx.beginPath();ctx.arc(xx,yy,1.3,.3,Math.PI*1.25);ctx.stroke();
      }
    }
    ctx.restore();
  };

  if(a==="robes"){
    poly(ctx,[[x-depth+1,waist],[x+depth-2,waist],[x+depth+6+stride*.3,157],[x-depth-8+stride*.3,157]],body);
    ln(ctx,[[x-depth-7+stride*.3,154],[x+depth+5+stride*.3,154]],"#c9a043",1.8);
    ln(ctx,[[x-2,waist+5],[x-4,153]],dk(body),1.2);
  }
  poly(ctx,torso,body,2);
  fillBody();

  if(a==="leather"){
    ctx.setLineDash([1.6,1.8]);
    ln(ctx,[[x+depth-3,sy+10],[x+depth-5,waist-2],[x+depth-4,hip+6]],lt(body,.5),1);
    ctx.setLineDash([]);
    ln(ctx,[[x-3,sy+3],[x-4,hip+7]],dk(body,.35),1.1);
  }else if(a==="plate"){
    ln(ctx,[[x+depth-4,sy+8],[x+depth-5,waist-2]],"#d3d9dd",1.5);
    for(const yy of [waist+6,waist+10])ln(ctx,[[x-depth+2,yy],[x+depth-1,yy]],INK,1);
  }else if(a==="rogue"){
    ln(ctx,[[x-depth+2,sy+3],[x+depth-3,waist]],"#2a1c12",2.3);
  }
  if(a==="reporter"){
    poly(ctx,[[x+depth-6,sy+2],[x+depth+1,sy+9],[x+depth-2,waist+1],[x+depth-7,waist+1]],lt(body,.22),1.4);
    ln(ctx,[[x+depth,sy+4],[x+depth+1,waist-1]],cfg.tunic,2.4);
  }else if(a==="billionaire"){
    poly(ctx,[[x-5,sy+1],[x-8,sy-7],[x+5,sy-6],[x+7,sy+4]],lt(body,.22),1.6);
  }else if(a==="duster"){
    poly(ctx,[[x-4,sy+1],[x-7,sy-5],[x+6,sy-5],[x+7,sy+5]],lt(body,.22),1.5);
    ln(ctx,[[x+depth-1,sy+10],[x+depth-1,waist-2]],cfg.tunic,2.6);
  }else if(a==="visor"){
    poly(ctx,[[x-depth+1,sy+4],[x+depth,sy+4],[x+depth-1,sy+16],[x-depth+1,sy+16]],cfg.tunic,1.3);
    ln(ctx,[[x-depth+3,sy+2],[x+depth-2,waist]], "#d4a638", 2.8);
  }else if(a==="scholar"){
    poly(ctx,[[x-depth-5,waist-2],[x-depth+3,waist-2],[x-depth+3,waist+14],[x-depth-5,waist+14]],"#7c4d29",1.5);
    ln(ctx,[[x+depth-2,sy+2],[x-depth+1,waist+1]],"#6b4223",2.2);
  }else if(a==="paladin"){
    oval(ctx,x+2,sy+3,3,3,"#e6bd4e",1.3);
  }
  const belt=a==="robes"||a==="visor"||a==="paladin"?"#d4a638":a==="reporter"||a==="billionaire"?"#242026":a==="rogue"?"#3a2719":"#4e3119";
  poly(ctx,[[x-depth+1,waist-1],[x+depth-2,waist-1],[x+depth-2,waist+4],[x-depth+1,waist+4]],belt,1.3);
  poly(ctx,[[x+depth-5,waist-1.5],[x+depth-1,waist-1.5],[x+depth-1,waist+4.5],[x+depth-5,waist+4.5]],a==="chain"?"#b9c0c6":"#c9a043",1);
  if(a==="leather")poly(ctx,[[x-4,waist+4],[x+3,waist+4],[x+3,waist+12],[x-4,waist+12]],"#6b4526",1.3);

  arm(false);
  if(a==="leather"||a==="plate"||a==="chain"){
    const sh=a==="leather"?lt(leather,.06):a==="chain"?"#8d949c":"#a3abb3";
    curve(ctx,[x-8,sy+7, x-9,sy-3,x+7,sy-4,x+9,sy+5, x+8,sy+10,x-5,sy+12,x-8,sy+7],sh,1.7);
    ln(ctx,[[x-6,sy+7],[x+7,sy+6]],a==="leather"?lt(leather,.45):dk(sh,.3),1);
  }

  // Neck and profile head.
  poly(ctx,[[x-4,chin-4],[x+4,chin-4],[x+4,sy+2],[x-5,sy+2]],dk(skin,.08),1.3);
  const bw=hh*.46, fw=hh*.43;
  const head=[
    x,top,
    x-bw*1.5,top, x-bw*1.4,chin-hh*.3, x-bw*.65,chin-hh*.12,
    x-bw*.3,chin, x+fw*.2,chin+1, x+fw*.65,chin-1,
    x+fw*.9,chin-hh*.12, x+fw*.85,chin-hh*.22, x+fw*.8,chin-hh*.27,
    x+fw*1.05,chin-hh*.29, x+fw*1.4,chin-hh*.3, x+fw*1.25,chin-hh*.4,
    x+fw*.9,chin-hh*.48, x+fw*.9,top+hh*.4, x+fw*.9,top+hh*.3,
    x+fw*.9,top+hh*.06, x+fw*.4,top, x,top
  ];
  curve(ctx,head,skin,2);

  if(!O.hood){
    if(st!==7){
      const low=st===2||st===9||st===14?chin+6:st===3||st===12?chin+1:chin-hh*.2;
      curve(ctx,[x+fw*.85,top+hh*.29,
        x+fw*.9,top-2,x-bw*.8,top-4,x-bw*1.05,top+hh*.2,
        x-bw*1.65,top+hh*.5,x-bw*1.3,low,x-bw*.75,low+1,
        x-bw*.35,low,x-bw*.4,top+hh*.6,x-1,top+hh*.43,
        x+3,top+hh*.27,x+fw*.5,top+hh*.3,x+fw*.85,top+hh*.29],hair,1.8);
      ln(ctx,[[x+3,top+2],[x-6,top+5],[x-9,top+hh*.65]],dk(hair,.3),1.1);
      if(st===1||st===13)for(const dx of (st===13?[-9,-4,1,6]:[-7,-1,5]))poly(ctx,[[x+dx-3,top+2],[x+dx-1,top-(st===13?8:5)],[x+dx+3,top+1]],hair,1.4);
      if(st===11)ln(ctx,[[x+fw*.75,top+hh*.15],[x+fw*1.25,top+hh*.32],[x+fw*.95,top+hh*.40]],hair,2.0);
      if(st===10)ln(ctx,[[x+fw*.6,top+hh*.15],[x-bw*.8,top+hh*.12]],lt(hair,.28),1.4);
      if(st===12)poly(ctx,[[x+fw*.2,top],[x+fw*1.3,top+hh*.22],[x+fw*.7,top+hh*.36]],hair,1.4);
      if(st===4)for(const [dx,dy] of [[-10,7],[-11,13],[-7,1],[0,-1],[5,1]])oval(ctx,x+dx,top+dy,3.7,3.5,hair,1.3);
      if(st===5){limb(ctx,[x-bw,top+8],[x-bw-10,chin+5],3.8,2.5,hair);oval(ctx,x-bw-1,top+9,2.2,2.8,"#8e1b2c",1);}
      if(st===6)oval(ctx,x-4,top-3,5,4.5,hair,1.5);
      if(st===8)poly(ctx,[[x-bw-1,top+6],[x-bw+1,top],[x+2,top-5],[x+fw+5,top+4],[x+fw+5,top+6]],O.jacketD,1.5);
      if(st===9)ln(ctx,[[x-5,top+1],[x-10,top+12],[x-10,chin+7]],"#e5dfd0",2);
      if(st===15){
        // Short Crop: tousled tufts along the crown
        for(const [dx,dy] of [[-8,-5.5],[-3.5,-7.5],[1,-7],[5,-5]])poly(ctx,[[x+dx-2.4,top-1],[x+dx+0.4,top+dy],[x+dx+2.6,top-1.5]],hair,1.3);
        ln(ctx,[[x-bw*1.2,top+hh*.3],[x-bw*.9,top+hh*.42]],lt(hair,.25),1.1);
      }
    }
    if(cfg.race==="orc")poly(ctx,[[x+1,top+hh*.43],[x-10,top+hh*.32],[x-2,top+hh*.7]],skin,1.4);
    else oval(ctx,x-2,top+hh*.56,2.7,3.8,skin,1.3);

    // One friendly eye, brow, and mouth in profile.
    oval(ctx,x+fw*.55,top+hh*.45,1.65,1.5,"#f3ead8",.8);
    ctx.fillStyle="#211a15";ctx.beginPath();ctx.arc(x+fw*.55+.5,top+hh*.45,1,0,Math.PI*2);ctx.fill();
    ln(ctx,[[x+fw*.3,top+hh*.35],[x+fw*.85,top+hh*.36]],dk(hair,.1),1.1);
    if(O.visorBand){
      poly(ctx,[[x-bw*.9,top+hh*.38],[x+fw*1.08,top+hh*.38],[x+fw*1.02,top+hh*.56],[x-bw*.85,top+hh*.54]],"#c99a2e",1.3);
      ctx.fillStyle="#b5222a";ctx.fillRect(x+fw*.15,top+hh*.41,fw*.82,hh*.11);
    }else if(O.headband){
      poly(ctx,[[x-bw*.95,top+hh*.22],[x+fw*.95,top+hh*.22],[x+fw*.9,top+hh*.34],[x-bw*.9,top+hh*.34]],"#25232b",1.1);
    }else if(O.spectacles){
      ctx.strokeStyle="#1b1815";ctx.lineWidth=1.1;ctx.strokeRect(x+fw*.32,top+hh*.38,fw*.58,hh*.16);
      ln(ctx,[[x-1,top+hh*.44],[x+fw*.32,top+hh*.44]],"#1b1815",1);
    }
    ln(ctx,[[x+fw*.55,chin-hh*.17],[x+fw*.82,chin-hh*.18]],dk(skin,.5),1);
    if(cfg.race==="dwarf"&&!L.fem)poly(ctx,[[x-2,chin-5],[x+fw*.8,chin-4],[x+fw+1,chin+2],[x+3,chin+12],[x-3,chin+4]],hair,1.5);
    if(cfg.race==="orc")poly(ctx,[[x+fw*.6,chin-3],[x+fw*.75,chin-7],[x+fw*.9,chin-3]],"#f1ead8",.8);
  }else{
    curve(ctx,[x+fw+1,top+4,
      x+2,top-8,x-bw-10,top-3,x-bw-7,top+hh*.55,
      x-bw-7,chin, x-bw-3,chin+5,x-bw+1,chin+6,
      x+2,chin+6,x+fw+1,chin+3,x+fw+1,chin,
      x-1,chin-1,x-2,top+hh*.65,x+1,top+hh*.32,
      x+2,top+hh*.18,x+fw*.5,top+2,x+fw+1,top+4],O.hood,1.8);
    oval(ctx,x+fw*.55,top+hh*.45,1.4,1.5,"#211a15",.7);
  }
  if(O.helmet==="steel"){
    curve(ctx,[x-bw-2,top+8, x-bw-2,top-7,x+fw+1,top-7,x+fw+2,top+8, x+3,top+9,x-3,top+9,x-bw-2,top+8],"#7b848e",1.8);
    ln(ctx,[[x-bw-3,top+8],[x+fw+4,top+8]],INK,2.8);
  }else if(O.helmet==="sailor"){
    poly(ctx,[[x-bw-1,top+5],[x-bw-2,top-2],[x+fw+1,top-4],[x+fw+1,top+3],[x+fw+5,top+5]],"#1f3f7a",1.5);
  }
  // ---------- facial hair and headwear in profile (hero options only)
  if(L.hero&&!O.hood){
    const beard=cfg.beard, band=cfg.headwear==="bandana";
    const BC={ginger:["#c4703a","#8e4a22","#dcc39a"],brown:["#5a3a22","#3a2414","#6e4a2e"],goatee:["#4a3020","#2e1d12","#5a3c28"]}[beard];
    if(BC){
      if(beard==="goatee"){
        poly(ctx,[[x+fw*.25,chin-hh*.2],[x+fw*.95,chin-hh*.2],[x+fw*.8,chin+1.5],[x+fw*.35,chin+2.6],[x+fw*.15,chin-hh*.05]],BC[0],1.2);
      }else{
        // beard along the jaw and cheek, sideburn up to the ear
        poly(ctx,[[x-bw*.55,top+hh*.5],[x-bw*.2,top+hh*.5],[x-bw*.05,top+hh*.66],[x+fw*.35,chin-hh*.24],[x+fw*.95,chin-hh*.2],[x+fw*.8,chin+0.6],[x+fw*.45,chin+2.2],[x+fw*.05,chin+2.6],[x-bw*.45,chin-hh*.02],[x-bw*.7,chin-hh*.2],[x-bw*.62,top+hh*.62]],BC[0],1.3);
        // lighter chin
        ctx.save();ctx.beginPath();ctx.rect(x+fw*.05,chin-hh*.02,fw*1.2,hh*.3);ctx.clip();
        ctx.fillStyle=BC[2];ctx.beginPath();ctx.ellipse(x+fw*.5,chin+1.2,fw*.42,hh*.12,0,0,Math.PI*2);ctx.fill();ctx.restore();
        ln(ctx,[[x-bw*.3,chin-hh*.1],[x-bw*.25,chin+hh*.02]],BC[1],.6);
      }
      // mustache
      poly(ctx,[[x+fw*.45,chin-hh*.27],[x+fw*1.02,chin-hh*.27],[x+fw*.98,chin-hh*.2],[x+fw*.5,chin-hh*.19]],BC[0],.9);
      ln(ctx,[[x+fw*.6,chin-hh*.17],[x+fw*.9,chin-hh*.18]],INK,.9);
    }
    if(band){
      const t0=top+hh*.2, t1=top+hh*.43;
      // band across the brow and around the back of the head
      poly(ctx,[[x-bw*1.55,t0+1.2],[x+fw*.98,t0-0.4],[x+fw*1.0,t1-0.2],[x-bw*1.5,t1+1.6]],"#f1eee6",1.3);
      ctx.fillStyle="#1d1a18";
      for(const [px,py] of [[x-bw*.9,(t0+t1)/2+1.2],[x-bw*.2,(t0+t1)/2+0.8],[x+fw*.45,(t0+t1)/2+0.5]]){
        ctx.beginPath();ctx.arc(px,py,.75,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle="#1d1a18";ctx.lineWidth=.5;ctx.beginPath();ctx.arc(px,py,1.5,.3,Math.PI*1.6);ctx.stroke();
      }
      // knot at the back with two tails sticking out behind
      const kx=x-bw*1.5, ky=(t0+t1)/2+1.4;
      poly(ctx,[[kx+1,ky-1],[kx-6,ky-6.5],[kx-8.2,ky-5.2],[kx-2,ky+1]],"#f1eee6",1.1);
      poly(ctx,[[kx,ky+0.5],[kx-7.5,ky+3.5],[kx-8.6,ky+5.8],[kx-1.5,ky+2.6]],"#d6d1c4",1.1);
      oval(ctx,kx,ky,2.4,2.3,"#f1eee6",1.2);
    }
  }
  if(a==="denim"){
    // open denim shirt: navy tee at the chest, collar, cord necklace
    poly(ctx,[[x+depth-5,sy+1],[x+depth+0.5,sy+6],[x+depth-1,sy+17],[x+depth-5.5,sy+14]],"#2b3766",1.1);
    poly(ctx,[[x+depth-7,sy],[x+depth-3,sy+1],[x+depth-4.5,sy+6.5]],"#c3d7ea",1);
    ln(ctx,[[x+depth-4.5,sy+2],[x+depth-3.2,sy+8]],"#2a211c",.9);
  }
  ctx.restore();
}
