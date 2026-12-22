// Reference-space cut lines. All image sources are approved production poses.
// The collar occludes throat. A sleeve behind each plate and a cap over every joint extend beneath seams.
import I from './io.cjs';
import {uri} from './board.mjs';
const art={
 thigh:[0,[0,0,80,138],'M9 33 Q8 5 39 4 Q69 2 70 32 L61 108 Q60 134 39 133 Q16 133 17 108Z','leg'],
 fabric:[0,[0,0,80,138],'M11 31 Q10 4 40 2 Q70 3 69 31 L65 110 Q63 135 39 134 Q14 134 15 110Z','fabric'],
 patch:[0,[0,0,66,66],'M2 32 Q2 3 32 1 Q63 1 64 32 Q64 65 33 65 Q3 64 2 32Z','fabric'],
 plume:[0,[199,80,420,505],'M613 135 L542 172 L510 308 L459 491 L382 497 L380 577 H200 V80 H610Z'],
 face:[0,[512,100,232,309],'M532 157 L554 129 L579 120 L603 121 L611 140 L742 136 L742 401 L680 400 L672 360 L676 340 L671 337 Q658 345 643 341 Q618 336 599 324 L593 348 L583 330 L582 318 L569 315 L530 315 Q494 200 555 149Z'],
 tail:[0,[358,475,210,180],'M527 488 L529 509 L514 536 Q456 578 440 593 L406 646 L368 639 L359 567 L398 525 L460 512Z'],
 lining:[8,[365,502,345,150],'M435 555 Q500 491 611 514 L625 583 Q611 613 569 619 Q523 612 471 604 L421 586Z','lining'],
 sash:[0,[558,480,106,188],'M573 485 L618 483 Q632 562 651 625 L606 650 L589 664 L580 601 L577 509Z','sash'],
 chest:[8,[535,328,159,160],'M541 367 L586 342 L602 330 L623 335 L643 350 Q651 372 656 391 Q666 418 631 466 L565 451 L548 397Z'],
 collar:[0,[573,306,95,107],'M594 348 L598 318 L600 329 Q610 338 615 344 L626 362 L631 339 L640 345 L650 364 L644 395 L598 373Z'],
 throat:[0,[590,310,54,67],'M592 313 L631 322 L631 345 L626 362 L612 349 L594 342Z','skin'],
 shoulder:[0,[504,321,110,100],'M514 405 L522 370 L544 324 L561 324 L582 332 L588 340 Q611 364 582 395 Q574 402 552 401 L543 405Z'],
 farPlate:[8,[623,334,70,85],'M640 342 Q663 348 671 377 L687 403 L671 412 L657 400 L642 365Z'],
 elbow:[8,[462,351,107,100],'M468 410 L510 376 L544 359 L562 395 L526 423 L524 446 L490 428 L470 424Z'],
 bracer:[8,[448,400,74,83],'M462 454 L474 405 L511 417 L488 466 L483 470 L460 458Z'],
 farBracer:[8,[635,403,78,87],'M641 442 L674 418 L702 464 L679 482 L651 463Z'],
 fistBack:[8,[443,448,60,59],'M459 458 Q473 452 485 464 L486 483 Q481 498 464 494 Q448 492 452 474Z'],
 reverse:[0,[558,480,106,188],'M583 485 L611 483 Q620 564 651 625 Q617 641 590 660 Q590 586 577 506Z','reverse'],
 fist:[0,[581,418,68,66],'M591 455 Q592 431 610 429 Q622 429 631 439 Q635 444 628 452 Q624 463 615 466 Q599 464 591 460Z'],
 grip:[0,[642,449,48,53],'M651 467 Q655 451 668 455 L680 469 L674 488 L664 492 L648 482Z'],
 sword:[0,[634,427,320,240],'M641 470 Q646 460 657 457 L672 469 L682 464 L702 436 L760 433 L850 458 L949 572 L948 657 L919 659 Q821 632 746 554 L678 520 L664 496 L666 484Z','fire'],
 waist:[8,[487,417,175,151],'M532 489 L546 467 L562 431 Q605 448 641 451 L630 491 L634 511 L576 502Z'],
 skirt:[0,[477,452,176,121],'M491 498 L542 455 Q601 473 633 463 L642 496 L601 533 L577 514 Q561 543 526 532 L490 516Z'],
 greave:[10,[569,552,96,164],'M586 574 Q598 570 610 581 L625 568 Q640 596 633 626 L653 692 L619 710 L590 631 L591 607 L592 591Z'],
 sole:[2,[580,664,117,94],'M596 743 L596 721 L602 698 Q623 686 640 699 L653 714 Q677 715 677 730 Q682 747 665 746 Q647 750 617 746 L597 746Z'],
};
async function extract(urls,art){
 const images={};for(let [id,u]of Object.entries(urls)){let a=new Image;a.src=u;await a.decode();images[id]=a}
 const atlas=document.createElement('canvas');atlas.width=1024;atlas.height=1024;
 const ag=atlas.getContext('2d'),cuts={},data={};let x=6,y=6,line=0;
 const ordered=Object.keys(art).sort((a,b)=>art[b][1][3]-art[a][1][3]);
 for(let name of ordered){
  let [f,[X,Y,w,h],path,type]=art[name];
  if(x+w+6>atlas.width){x=6;y+=line+10;line=0}
  if(y+h+6>atlas.height)throw Error('atlas out of space');
  let tile=Object.assign(document.createElement('canvas'),{width:w,height:h}),g=tile.getContext('2d',{willReadFrequently:true});
  g.translate(-X,-Y);g.save();g.clip(new Path2D(path));g.drawImage(images[f],0,0);
  let im=g.getImageData(0,0,w,h),v=im.data;
  const sat=t=>Math.max(0,Math.min(1,t));
  for(let k=0;k<v.length;k+=4){
    let R=v[k],G=v[k+1],B=v[k+2],d=G-Math.max(R,B);
    let a=sat((15-d)/15);
    if(type==='fire'){
      let u=X+k/4%w,z=Y+Math.floor(k/4/w),m=z-(470+.655*(u-665));
      if(R>103&&G>92&&u>711&&(m< -4||m>17))a=Math.min(a,sat((R-G+35)/73)*sat((R-108)/93));
      if(u>717&&R<104&&G<70)a=1;
    }
    if(type==='skin'||type==='lining'||type==='sash')a=1;
    if(type==='fire'&&R<156&&G>94&&G-R>0)a=0;
    if(name==='sole'&&d>0)a=sat((9-d)/12);
    if(name==='sword'&&R>103&&G>86&&d> -20)a=sat((R-G+3)/30);
    if(d>0)v[k+1]=Math.min(G,Math.max(R,B)+1);
    if(d>=14&&type!=='fire'&&type!=='leg'){v[k]=Math.max(0,R-95*(1-a));v[k+1]=Math.max(0,v[k+1]-94*(1-a));v[k+2]=Math.max(0,B-65*(1-a))}
    v[k+3]=Math.round(a*v[k+3])
  }
  g.putImageData(im,0,0);
  const grad=(x,y,a,b,colors)=>{let t=g.createLinearGradient(x,y,a,b);colors.forEach((c,i)=>t.addColorStop(i/(colors.length-1),c));return t};
  const paint=(p,col,stroke,width=1)=>{let a=new Path2D(p);if(col){g.fillStyle=col;g.fill(a)}if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke(a)}};
  if(type==='leg'||type==='fabric'){
   g.fillStyle=type==='leg'?grad(7,75,68,76,['#7e3e2b','#d08671','#ffc6b2','#ffcdba','#e7a890']):grad(6,67,69,67,['#09090b','#19191b','#0e0e12','#251e1c','#0b090a']);
   g.fillRect(X,Y,w,h);
   if(type==='leg'){g.fillStyle=grad(0,30,0,80,['#36221dc2','#34161100']);g.fillRect(X,Y,w,h);paint('M0 0 H80 V40 Q44 31 0 45Z',grad(20,8,64,40,['#130e0c','#211d22','#0f0e11']),'#291710')}
  }
  if(type==='reverse'){g.fillStyle=grad(629,520,579,610,['#1f0e0b','#150907','#3d1e10','#78401e']);g.fillRect(X,Y,w,h);paint(path,null,'#edaf6f',2)}
  if(type==='lining')g.fillStyle=grad(457,529,480,621,['#100a0c','#20110f','#351e12']),g.fillRect(X,Y,w,h);
  if(type==='skin')g.fillStyle=grad(604,329,620,357,['#713527','#944535','#c56854','#efa182']),g.fillRect(X,Y,w,h);
  if(type==='sash')paint('M568 477 L627 473 L628 542 Q595 590 565 537Z',grad(580,510,631,496,['#492d24','#17161b','#120e12','#734d3f']),'#ac8055',2);
  g.restore();
  if(name==='elbow')paint('M473 408 Q483 388 510 384 L522 409 L502 430 Q469 433 473 408Z',grad(482,391,500,427,['#0d0d0f','#201f24','#090709']));
  if(name==='throat'){g.globalCompositeOperation='destination-over';paint('M590 314 L606 317 L599 355 L588 350Z','#140f0f');g.globalCompositeOperation='source-over'}
  if(name==='collar'){
    paint('M598 327 Q607 333 614 342 L625 361 L631 340',null,'#341813',2.5);
    paint('M598 329 Q608 337 613 344 L624 362',null,'#a66f50',.9);
    g.globalCompositeOperation='destination-out';g.fillStyle=grad(600,374,604,392,['#0000','#000']);g.fillRect(X,374,w,45);g.globalCompositeOperation='source-over'
  }
  if(name==='shoulder'){g.globalCompositeOperation='destination-out';paint('M584 340 Q592 352 595 364 L616 368 L613 325Z','#000');g.globalCompositeOperation='source-over'}
  if(name==='face')paint('M574 305 Q578 323 592 348 L601 360 L594 313Z',grad(577,313,596,323,['#0a090b','#201b1b','#070709']));
  if(name==='face')paint('M584 320 Q591 339 591 347 L595 352 Q586 345 582 322Z','#130f0e');
  if(name==='sword'){g.globalCompositeOperation='destination-over';paint('M662 473 L638 463 Q631 454 640 449 L665 461Z',grad(650,451,643,471,['#170e0d','#50130e','#180a07']),'#361c12',2);g.globalCompositeOperation='source-over'}
  if(name==='sole')paint('M602 710 L604 694 Q624 688 635 699 L641 703 Q610 706 602 710Z',grad(605,695,638,700,['#0d0909','#382326','#0b0b0e']));
  cuts[name]=tile.toDataURL().split(',')[1];ag.drawImage(tile,x,y);data[name]={rect:[x,y,w,h],origin:[X,Y],f};line=Math.max(line,h);x+=w+10
 }
 return {used:y+line,data,cuts,png:atlas.toDataURL().split(',')[1]}
}
export default async function({ev}){
 const urls=Object.fromEntries([...new Set(Object.values(art).map(z=>z[0]))].map(f=>[f,uri('stage0/'+I.file(f))]));
 let res=await ev('('+extract+')(...'+JSON.stringify([urls,art])+')');I.fs.mkdirSync('rig/parts',{recursive:true});
 for(let [name,u]of Object.entries(res.cuts))I.fs.writeFileSync('rig/parts/'+name+'.png',Buffer.from(u,'base64'));
 I.fs.writeFileSync('rig/atlas.png',Buffer.from(res.png,'base64'));I.write('rig/regions.json',res.data);console.log('parts',Object.keys(art).length,'used',res.used)
}
