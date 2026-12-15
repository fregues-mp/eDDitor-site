// Cache the static skyline on resize.
const scene=document.querySelector("#scene");
const night=document.querySelector("#night");
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const water=241, rail=water-49;
const noise=n=>Math.abs(Math.sin(n*72.676)*7823.31)%1;
let width, compact, metro;

function rect(ctx,x,y,w,h,color){
  ctx.fillStyle=color;
  ctx.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h));
}
function gradient(ctx,colors,y=0,end=300){
  const sky=ctx.createLinearGradient(0,y,0,end);
  colors.forEach((color,i)=>sky.addColorStop(i/(colors.length-1),color));
  rect(ctx,0,y,width,end-y,sky);
}
// Anchor landmarks to the content column instead of pushing them out on ultrawide screens.
function focusX(ratio,mobileRatio){
  const span=Math.min(width,1280*width/scene.clientWidth);
  return Math.round(compact ? width*mobileRatio : width/2+span*ratio);
}
function shine(ctx,x,y,r,color){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);
  g.addColorStop(1,color.slice(0,7)+"00");
  rect(ctx,x-r,y-r,r*2,r*2,g);
}
function disc(ctx,x,y,r,color){
  for(let j=-r;j<=r;j++){
    const half=Math.round(Math.sqrt(r*r-j*j));
    rect(ctx,x-half,y+j,half*2,1,color);
  }
}
function layer(draw){
  const canvas=document.createElement("canvas");
  canvas.width=width;
  canvas.height=300;
  draw(canvas.getContext("2d"));
  return canvas;
}

function city(ctx){
  for(let depth=0;depth<3;depth++){
    for(let x=-5;x<width;){
      const n=x+depth*213;
      const w=9+Math.floor(noise(n)*16);
      const y=Math.floor(124+depth*33+noise(n+62)*48+12*Math.sin(x*.066));
      const color=["#494949","#292929","#111"][depth];
      rect(ctx,x,y,w,water-y,color);
      if(noise(n+4)>.44){
        rect(ctx,x+3,y-5,w-6,6,color);
        rect(ctx,x+w*.5,y-16,1,13,color);
      }
      rect(ctx,x,y,2,water-y,"#ffffff0c");
      for(let a=x+3;a<x+w-2;a+=4)
        for(let b=y+4;b<water;b+=5)
          if(noise(a*11+b)>.62) rect(ctx,a,b,2,2,noise(a*b)>.85?"#e2e2e2":"#828282");
      x+=w+Math.floor(noise(n+7)*5);
    }
  }
  rect(ctx,0,rail,width,5,"#080808");
  rect(ctx,0,rail,width,1,"#606060");
  for(let x=-6;x<width;x+=47){
    rect(ctx,x,rail,13,water-rail,"#090909");
    rect(ctx,x-3,rail+2,19,5,"#191919");
    rect(ctx,x-2,rail+1,16,1,"#505050");
    for(let i=0;i<17;i++){
      const dy=17-Math.sqrt(17**2-i**2);
      for(const a of [x+29-i,x+30+i]){
        rect(ctx,a,rail+4,1,dy+7,"#090909");
        rect(ctx,a,rail+10+dy,1,2,"#272727");
      }
    }
  }
  gradient(ctx,["#2f2f2f","#131313","#0b0b0b"],water);
  for(let i=0;i<width*2;i++)
    rect(ctx,noise(i)*width,water+noise(i+94)**2*56,noise(i+32)*9,1,"#aaa4");
}

function train(ctx,t){
  const head=Math.round((t*35+focusX(.17,.53)+107)%(width+200))-40;
  for(let i=0;i<4;i++){
    const x=head-i*35;
    rect(ctx,x-33,rail-10,34,10,"#090909");
    rect(ctx,x-31,rail-11,29,1,"#777");
    for(let j=0;j<6;j++) rect(ctx,x-30+j*5,rail-8,3,4,j===2?"#494949":"#eee");
    rect(ctx,x-33,rail-3,33,1,"#555");
    for(let j=0;j<5;j++){
      rect(ctx,x-31+j*6+Math.sin(t*4+j)*2,water+3+j*2,5,1,"#ffffff40");
    }
  }
  const y=rail-4;
  const beam=ctx.createLinearGradient(head,y,head+28,y);
  beam.addColorStop(0,"#ffffff78");
  beam.addColorStop(1,"#ffffff00");
  ctx.fillStyle=beam;
  ctx.beginPath();
  ctx.moveTo(head,y-1);
  ctx.lineTo(head+28,y-5);
  ctx.lineTo(head+28,rail);
  ctx.lineTo(head,y+1);
  ctx.fill();
  shine(ctx,head,y,7,"#ffffffbc");
  rect(ctx,head-1,rail-5,2,2,"white");
}
function glints(ctx,x,t){
  for(let i=0;i<100;i++){
    const d=noise(i+9);
    const a=x+(noise(i+52)-.5)*(22+70*d)+2*Math.sin(t*1.7+i);
    ctx.globalAlpha=(.28+.2*Math.sin(t*2.5+i))*(1-d);
    rect(ctx,a,water+2+d*51,1+noise(i+6)*7,1,"#ddd");
  }
  ctx.globalAlpha=1;
}
function meteor(ctx,x,t){
  const u=(t%16)/1.6;
  if(u>=1) return;
  for(let i=0;i<23;i++){
    ctx.globalAlpha=Math.sin(u*Math.PI)*(1-i/23);
    rect(ctx,x+width*.23-92*u+i,7+46*u-i*.5,2,1,"#fff");
  }
  ctx.globalAlpha=1;
}
function render(t){
  const ctx=night.getContext("2d");
  const x=focusX(.135,.46);
  const y=compact?98:75;
  gradient(ctx,["#070707","#252525","#979797","#414141"],0,water);
  shine(ctx,x,y,90,"#ffffff66");
  disc(ctx,x,y,27,"#f9f9f9");
  for(let i=0;i<width*.6;i++){
    const a=noise(i+5)*width, b=noise(i+86)*139;
    if(Math.hypot(a-x,b-y)<28) continue;
    ctx.globalAlpha=.55+.4*Math.sin(t*1.5+i);
    rect(ctx,a,b,1,1,"white");
    if(i%29===0 && b<94){
      rect(ctx,a-1,b,3,1,"#ffffff66");
      rect(ctx,a,b-1,1,3,"#ffffff66");
    }
  }
  ctx.globalAlpha=1;
  for(let i=0;i<42;i++){
    const a=(noise(i+63)*(width+80)+t*2)%(width+80)-80;
    rect(ctx,a,68+noise(i)*56,noise(i+12)*68,1,"#888888aa");
  }
  meteor(ctx,x,t);
  ctx.drawImage(metro,0,0);
  train(ctx,t);
  glints(ctx,x,t);
  for(let i=0;i<70;i++){
    ctx.globalAlpha=.28+.24*Math.sin(i+t*3);
    rect(ctx,(noise(i)*width+t*3)%width,water+noise(i+8)*46,3+i%9,1,"white");
  }
  ctx.globalAlpha=1;
}
