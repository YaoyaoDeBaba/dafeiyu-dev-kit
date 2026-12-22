// Stage and underfoot ground shadow are separate from the transparent character.
function paperStage(ratio=800/692){
 const c=document.createElement('canvas');c.width=1600;c.height=1384;
 const g=c.getContext('2d');g.scale(2,2);
 let seed=903021;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const wash=(y,z,a,b)=>{let f=g.createLinearGradient(0,y,0,z);f.addColorStop(0,a);f.addColorStop(1,b);return f};
 g.fillStyle=wash(0,620,'#f5f2e9','#e2e9e0');g.fillRect(0,0,800,692);
 let halo=g.createRadialGradient(634,147,14,634,147,342);halo.addColorStop(0,'#fff1d7');halo.addColorStop(1,'#fff3dc00');g.fillStyle=halo;g.fillRect(260,0,540,520);
 const disc=()=>{g.save();g.translate(636,163);const q=800/(692*ratio);g.scale(Math.min(1,q),Math.min(1,1/q));g.translate(-636,-163)};
 disc();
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
 g.fillStyle=wash(621,692,'#c9cfbf00','#b8c1af69');g.fillRect(0,621,800,71);
 for(let k=0;k<122;k++){
   let x=rand()*800,y=578+rand()*112;
   g.fillStyle=rand()>.45?'#5d796810':'#fffcef77';g.fillRect(x,y,5+rand()*72,.25+rand()*.85)
 }
 disc();
 for(let [x,y,s] of [[647,143,1],[673,126,.65],[698,154,.53],[626,163,.48],[710,130,.4]]){
   g.save();g.translate(x,y);g.scale(s,s);g.fillStyle='#543f35c7';g.beginPath();g.moveTo(-11,-5);g.quadraticCurveTo(-5,-5,0,.5);g.quadraticCurveTo(5,-7,14,-7);g.quadraticCurveTo(6,-6,0,3);g.closePath();g.fill();g.restore()
 }
 g.restore();
 // Fine, fixed paper texture, never regenerated during playback.
 const image=g.getImageData(0,0,c.width,c.height),data=image.data;
 for(let i=0;i<data.length;i+=4){let d=rand()*5-2.5;data[i]+=d;data[i+1]+=d;data[i+2]+=d}
 g.putImageData(image,0,0);return c;
}
function footShade(g,frame){
 function ellipse(x,y,w,h,a){
   g.save();g.translate(x,y);g.scale(w,h);const d=g.createRadialGradient(0,0,0,0,0,1);
   d.addColorStop(0,'rgba(47,43,33,'+a+')');d.addColorStop(.6,'rgba(41,41,36,'+(a*.35)+')');d.addColorStop(1,'rgba(41,41,36,0)');
   g.fillStyle=d;g.fillRect(-1,-1,2,2);g.restore()
 }
 ellipse(381,674,201,10,.17);ellipse(378,675,142,6,.12);
 const s=frame.feet[frame.contact];
 if(s){
    const x=frame.contact==='A'?(frame.ankle[0]+frame.toe[0])*.5:(frame.ankleB[0]+frame.toeB[0])*.5;
    ellipse(x-190,s.y-72,67,4.5,.42)
 }
}
function overlay(g,b,model){
 const rounded=(p,r,fill,edge)=>{g.fillStyle=fill;g.strokeStyle=edge;g.lineWidth=1.8;g.beginPath();g.arc(...p,r,0,7);g.fill();g.stroke()};
 g.save();g.translate(-190,-72);g.lineJoin='round';g.lineCap='round';
 const colors=['#a1e9e5','#ffd289','#f5f1db'];
 const names=new Map();
 function bone(a,z,k){
   if(!b[a]||!b[z])return;
   if(!names.has(a))names.set(a,k);if(!names.has(z))names.set(z,k);
   g.beginPath();g.moveTo(...b[a]);g.lineTo(...b[z]);
   g.lineWidth=5;g.strokeStyle='#102325c9';g.stroke();
   g.lineWidth=2.15;g.strokeStyle=colors[k];g.stroke()
 }
 const chain=(s,k)=>{const a=s.split(' ');for(let i=1;i<a.length;i++)bone(a[i-1],a[i],k)};
 chain('belt hipB mouthB ankleB toeB',0);chain('chest farMount farElbow farWrist grip tip',0);
 chain('belt hip mouth ankle toe',1);chain('chest mount elbow wrist palm',1);
 chain('belt chest nape jaw chin',2);chain('nape tie curl',2);chain('hip tail',2);chain('belt tab',2);
 for(let [n,k]of names)rounded(b[n],4.15,colors[k],'#203436');
 g.restore()
}
