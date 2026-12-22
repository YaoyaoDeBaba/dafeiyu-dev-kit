// Stage and underfoot ground shadow are separate from the transparent character.
function paperStage(ratio=1240/952){
 const c=document.createElement('canvas');c.width=1600;c.height=1384;
 const g=c.getContext('2d');g.scale(2,2);
 let seed=903021;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const wash=(y,z,a,b)=>{let f=g.createLinearGradient(0,y,0,z);f.addColorStop(0,a);f.addColorStop(1,b);return f};
 g.fillStyle=wash(0,620,'#f5f2e9','#e2e9e0');g.fillRect(0,0,800,692);
 let halo=g.createRadialGradient(634,147,14,634,147,342);halo.addColorStop(0,'#fff1d7');halo.addColorStop(1,'#fff3dc00');g.fillStyle=halo;g.fillRect(260,0,540,520);
 const disc=()=>{g.save();g.translate(177,149);const q=800/(692*ratio);g.scale(Math.min(1,q),Math.min(1,1/q));g.translate(-177,-149)};
 disc();
 g.translate(-459,-14);
 g.fillStyle=wash(66,257,'rgba(222,91,54,.80)','rgba(231,119,66,.18)');g.beginPath();g.arc(636,163,89,0,Math.PI*2);g.fill();
 for(let j=0;j<34;j++){
   let x=520+rand()*290,y=150+rand()*108;g.fillStyle='rgba(255,249,224,'+(.04+rand()*.17)+')';
   g.beginPath();g.ellipse(x,y,29+rand()*89,.2+rand()*1.1,0,0,Math.PI*2);g.fill()
 }
 g.restore();
 function ridge(pts,base,rgb,opa,trees){
   const path=new Path2D();path.moveTo(0,base);
   const points=[];
   function seg(x,y,X,Y,amp){
      if(X-x<3){points.push([X,Y]);return}
      let t=.4+rand()*.2;const i=x+(X-x)*t,j=y+(Y-y)*t+(rand()-.5)*amp;
      seg(x,y,i,j,amp*.60);seg(i,j,X,Y,amp*.60)
   }
   points.push(pts[0]);for(let i=1;i<pts.length;i++)seg(...pts[i-1],...pts[i],Math.sqrt(pts[i][0]-pts[i-1][0])*2.9);
   for(let [x,y] of points)path.lineTo(x,y);
   path.lineTo(800,base);path.closePath();
   const low=Math.min(...pts.map(p=>p[1])),fade=g.createLinearGradient(0,low,0,base);
   fade.addColorStop(0,'rgba('+rgb+','+opa+')');fade.addColorStop(.72,'rgba('+rgb+','+opa*.5+')');fade.addColorStop(1,'rgba('+rgb+',0)');
   g.fillStyle=fade;g.fill(path);
   g.save();g.clip(path);g.globalAlpha=.12;
   for(let k=0;k<155;k++){
      const [a,b]=points[Math.floor(rand()*points.length)],dx=(rand()-.5)*122;
      g.beginPath();g.moveTo(a,b);g.lineTo(a+8+rand()*26,b+8);g.lineTo(a+dx,b+60+rand()*120);g.closePath();g.fill()
   }
   g.restore();
   if(trees)for(let k=0;k<points.length;k+=2){
      const [x,y]=points[k];if(rand()<.3)continue;
      let h=(3+rand()*10)*(x>115&&x<650?.48:1);
      g.fillStyle=fade;g.beginPath();g.moveTo(x,y-h);g.lineTo(x-h*.31,y+1);g.lineTo(x+h*.28,y+1);g.fill()
   }
 }
 ridge([[0,210],[43,169],[58,194],[96,222],[125,266],[169,290],[198,337],[251,355],[336,357],[439,427],[548,322],[569,316],[612,262],[645,298],[701,235],[722,248],[770,178],[800,194]],497,'98,124,121',.16,false);
 ridge([[0,215],[34,257],[81,270],[141,370],[168,387],[214,468],[290,519],[394,539],[487,458],[557,416],[581,365],[603,349],[636,321],[659,370],[699,296],[758,284],[800,222]],552,'83,123,121',.18,false);
 ridge([[0,361],[23,406],[72,435],[114,449],[189,483],[247,524],[345,561],[437,548],[589,462],[613,431],[668,416],[718,339],[755,356],[783,314],[800,330]],585,'50,101,100',.20,true);
 ridge([[0,478],[27,474],[75,513],[152,544],[206,568],[253,579],[533,599],[633,557],[692,546],[758,490],[800,451]],619,'33,75,77',.22,true);
 g.fillStyle=wash(518,643,'#f5f2ea00','#f4f1e7');g.fillRect(0,518,800,174);
 g.fillStyle=wash(606,692,'#c9cfbf00','#b8c1af69');g.fillRect(0,621,800,71);
 for(let k=0;k<122;k++){
   let x=rand()*800,y=578+rand()*112;
   g.fillStyle=rand()>.45?'#5d796810':'#fffcef77';g.fillRect(x,y,5+rand()*72,.25+rand()*.85)
 }
 disc();
 g.translate(-459,-14);
 for(let [x,y,s] of [[647,143,1],[673,126,.65],[698,154,.53],[626,163,.48],[710,130,.4]]){
   g.save();g.translate(x,y);g.scale(s,s);g.fillStyle='#543f35c7';g.beginPath();g.moveTo(-11,-5);g.quadraticCurveTo(-5,-5,0,.5);g.quadraticCurveTo(5,-7,14,-7);g.quadraticCurveTo(6,-6,0,3);g.closePath();g.fill();g.restore()
 }
 g.restore();
 // Fine, fixed paper texture, never regenerated during playback.
 const image=g.getImageData(0,0,c.width,c.height),data=image.data;
 for(let i=0;i<data.length;i+=4){let d=rand()*5-2.5;data[i]+=d;data[i+1]+=d;data[i+2]+=d}
 g.putImageData(image,0,0);return c;
}

function footShade(g,z){
 const b=z.b;
 function ellipse(x,y,w,h,a,tint='42,41,36'){
   g.save();g.translate(x+64,y+102);g.scale(w,h);
   const d=g.createRadialGradient(0,0,0,0,0,1);
   d.addColorStop(0,'rgba('+tint+','+a+')');d.addColorStop(.52,'rgba('+tint+','+(a*.41)+')');d.addColorStop(1,'rgba('+tint+',0)');
   g.fillStyle=d;g.fillRect(-1,-1,2,2);g.restore()
 }
 const a=b.ankleA[0],q=b.ankleB[0];
 ellipse((a+q)*.5-28,761,212+(q-a)/2,13,.17);
 ellipse((a+q)*.5,764,200+(q-a)/2,9,.14);
 ellipse((a+b.toeA[0])*.5,768+(b.toeA[1]>761?2:0),67,5.5,.54);
 ellipse((q+b.toeB[0])*.5,758,80,5.7,.46);
 const depth=Math.max(0,1-Math.abs(b.tip[1]-766)/355);
 if(depth)ellipse(b.tip[0],766,220,16,.46*depth,'254,123,42')
}
function overlay(g,z){
 const b=z.b,side=z.e.channel;
 g.save();g.translate(64,102);g.lineJoin='round';g.lineCap='round';
 const colors=['#7cece9','#ffe290','#fffdf0','#ff7041'];
 const nodes=new Map();
 const chain=(s,k)=>{
    const a=s.split(' ');g.beginPath();
    for(let [i,id] of a.entries()){
       if(i)g.lineTo(...b[id]);else g.moveTo(...b[id]);nodes.set(id,k)
    }
    g.lineWidth=6;g.strokeStyle='#0a2228d6';g.stroke();
    g.lineWidth=2.8;g.strokeStyle=colors[k];g.stroke()
 };
 for(let [j,k] of [['B',0],['A',1]]){
    chain('belt hip'+j+' knee'+j+' ankle'+j+' toe'+j,k);
    chain('chest shoulder'+j+' elbow'+j+' wrist'+j+' palm'+j,k)
 }
 chain('belt chest nape face tie sway strand curl',2);
 chain('nape chin',2);chain('hipA hem',2);chain('waist flap',2);
 chain('pommel palm'+side+' hilt tip',3);
 for(let [id,k] of nodes){
  const hidden=z.view.hidden.includes(id);
  g.fillStyle=hidden?'#1d3338':colors[k];g.strokeStyle=hidden?colors[k]:'#142a2a';g.lineWidth=2.2;
  g.beginPath();g.arc(...b[id],id==='palm'+side?8:5.4,0,7);g.fill();g.stroke()
 }
 g.restore()
}
function shotName(f){
 if(f<10)return '左手起势';
 if(f<14)return '换右手';
 if(f<22)return '举刀蓄势';
 if(f<34)return '一击 · 纵斩';
 if(f<45)return '回刀';
 if(f<54)return '二击 · 劈斩';
 if(f<58)return '转腕';
 if(f<68)return '三击 · 反扫';
 if(f<70)return '转身';
 if(f<78)return '四击 · 低扫';
 if(f<82)return '收势';
 if(f<86)return '换回左手';
 return '左手收势'
}
