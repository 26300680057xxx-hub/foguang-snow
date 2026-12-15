let nightOn=true;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const cover=$('#cover'),hud=$('#hud'),canvas=$('#view'),start=$('#start'),guide=$('#instructions'),quality=$('#quality');
const touch=matchMedia('(pointer:coarse)').matches,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
quality.value=localStorage.getItem('snow35.quality')||'auto';
const lite=quality.value==='low'||quality.value==='auto'&&(touch||innerWidth<720||navigator.deviceMemory<=4||navigator.hardwareConcurrency<=4||navigator.connection?.saveData);
let game,task,live=false,waiting=false,page=0,flakes=!reduce,frame,selected=0,hiddenUI=false;
const titles=['月照雪院','五铺彩塑','霜瓦飞檐'],photos=['moon-court','moon-altar','moon-eave'];
function gallery(i){page=(i+3)%3;$('#photo').style.backgroundImage=`url(assets/${nightOn?photos[page]:['poster','entrance','eaves'][page]}.jpg)`;$('#number').textContent='0'+(page+1);$('#photoName').textContent=!nightOn&&!page?'雪中东大殿':titles[page];$$('#bars button').forEach((b,index)=>b.classList.toggle('sel',index===page));$('#headline').style.opacity=page===0?1:0;dust()}
$('#prev').onclick=()=>gallery(page-1);$('#next').onclick=()=>gallery(page+1);$$('#bars button').forEach((b,i)=>b.onclick=()=>gallery(i));
const snowCanvas=$('#dust'),ctx=snowCanvas.getContext('2d');let particles=[];
function adjust(){snowCanvas.width=innerWidth;snowCanvas.height=innerHeight;particles=Array.from({length:Math.min(245,innerWidth/7)},()=>[Math.random()*innerWidth,Math.random()*innerHeight,Math.random()**3]);}
function dust(){cancelAnimationFrame(frame);ctx.clearRect(0,0,innerWidth,innerHeight);if(live||!flakes||page===1||document.hidden)return;const t=performance.now()/1000;for(const p of particles){let [x,y,s]=p;ctx.fillStyle=`rgba(248,251,255,${.2+s*.54})`;ctx.beginPath();ctx.arc((x+t*11+Math.sin(t+y)*8)%innerWidth,(y+t*(17+44*s))%innerHeight,.55+1.39*s,0,Math.PI*2);ctx.fill()}frame=requestAnimationFrame(dust)}
window.addEventListener('resize',adjust);document.addEventListener('visibilitychange',dust);adjust();gallery(0);
function toast(id,msg,ms=3400){const el=$(id);clearTimeout(el.timeout);el.hidden=false;el.textContent=msg;el.timeout=setTimeout(()=>{el.textContent='';el.hidden=true},ms)}

function lighting(){const btn=$('#moon');btn.ariaPressed=String(nightOn);btn.title=nightOn?'切换至日景':'切换至月夜';btn.setAttribute('aria-label',btn.title);btn.querySelector('span').textContent=nightOn?'月夜':'日景';game?.night.set(nightOn);document.body.classList.toggle('night',nightOn);if(!live)gallery(page)}
$('#moon').onclick=()=>{nightOn=!nightOn;lighting()};lighting();
function musicLabel(){const on=!$('#song').paused;$('#music').ariaPressed=String(on);$('#music').title=on?'暂停音乐':'播放音乐'}
$('#music').onclick=async()=>{const el=$('#song');el.volume=.34;if(el.paused)try{await el.play()}catch{toast(live?'#message':'#status','音乐未能播放')}else el.pause();musicLabel()};
function setSnow(){game?.snow(flakes);$('#snow').ariaPressed=String(flakes);$('#snow').title=flakes?'关闭落雪':'开启落雪';dust()}
$('#snow').onclick=()=>{flakes=!flakes;setSnow()};setSnow();
$('#screen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast(live?'#message':'#status','请使用浏览器的全屏模式')}};
if(!document.fullscreenEnabled)$('#screen').hidden=true;
$('#guide').onclick=()=>{guide.showModal();game?.nav.setEnabled(false)};$('.x').onclick=()=>guide.close();guide.onclose=()=>{if(live){game.nav.setEnabled(true);canvas.focus()}};
guide.addEventListener('click',e=>{if(e.target===guide&&e.clientX<guide.getBoundingClientRect().left)guide.close()});
quality.onchange=()=>{localStorage.setItem('snow35.quality',quality.value);location.hash=live?'walk':'';location.reload()};
function mode(){const fly=game.nav.flying;$('#fly span').textContent=fly?'飞行':'步行';$('#fly use').setAttribute('href',fly?'#flight':'#walk');$('#fly').title=fly?'切换至步行':'切换至飞行';$('#fly').ariaPressed=String(fly);canvas.focus({preventScroll:true})}
function clean(is){hiddenUI=is;document.body.classList.toggle('clean',is);$('#restore').hidden=!is;canvas.focus()}
$('#restore').onclick=()=>clean(false);$('#clean').onclick=()=>clean(true);
$('#fly').onclick=()=>{game.nav.setFly(!game.nav.flying);mode();toast('#hint',game.nav.flying?(touch?'右手仰视或俯视，左手前推升降':'飞行中　·　E 上升　Q 下降　F 落地'):'步行中　·　沿石阶走进大殿')};
const sights=['雪院','殿前','彩塑','飞檐','云山','转角','古匾'];
function select(i,fast=false){
 const cut=!fast&&!reduce&&(selected>=3||i>=3||Math.abs(game.camera.position.x)>9||game.camera.position.z<0);
 const jump=()=>{game.jump(i,reduce||fast||cut);selected=i;$$('nav button').forEach((b,j)=>b.setAttribute('aria-current',String(i===j)));mode();$('#focus').hidden=true};
 clearTimeout(canvas.cutTimer);if(cut){canvas.style.opacity=0;canvas.cutTimer=setTimeout(()=>{jump();canvas.style.opacity=1},180)}else{canvas.style.opacity=1;jump()}
 if(i===2)toast('#hint',game.ready()?'轻点彩塑，查看尊名':'彩塑细节加载中，可继续环顾',4800);if(i>=3)toast('#hint',touch?'已切换到飞行　·　仰视前推即可上升':'已切换到飞行　·　E 上升　Q 下降');
}
sights.forEach((name,i)=>{const b=document.createElement('button');b.textContent=name;b.title=`${i+1} · ${name}`;b.onclick=()=>select(i);$('nav').append(b)});
function back(){if(!live){gallery(0);return}game.play(false);clean(false);live=false;hud.hidden=true;document.body.classList.remove('live');cover.hidden=false;gallery(0);requestAnimationFrame(()=>cover.classList.remove('gone'));history.replaceState(null,'',location.pathname);start.focus({preventScroll:true})}
$('#home').onclick=back;
function progress(n){if(waiting){$('#progress i').style.width=Math.floor(n*96)+'%';$('#status').textContent=`${n>.96?'点亮殿灯':n>.4?'铺开雪院':'载入山林'}　${Math.round(n*96)}%`}}
async function load(){
 if(!task)task=import('./scene.js?v=stream1215v2').then(m=>m.build(canvas,lite,progress,name=>toast('#focus',name,3500),quality.value==='auto')).then(g=>{game=g;return g});return task;
}
async function enter(){
 if(waiting||live)return;waiting=true;start.disabled=true;$('#start span').textContent='准备中';$('#status').hidden=false;$('#progress').style.display='block';progress(0);
 try{await load();live=true;lighting();game.play(true);select([0,2,3][page],true);setSnow();hud.hidden=false;document.body.classList.add('live');cover.classList.add('gone');history.replaceState(null,'','#walk');setTimeout(()=>{if(live)cover.hidden=true},700);toast('#hint',touch?'左侧滑动行走　·　右侧拖动环顾':'W A S D 移动　·　拖动环顾　·　滚轮进退　·　F 飞行',6800);$('#status').textContent='';}
 catch(e){console.error(e);$('#status').textContent=/webgl/i.test(e.message)?'请用开启硬件加速的浏览器体验漫游':'场景载入失败，请重试或在指南中选择流畅画质';task=null;live=false;start.onclick=()=>location.reload()}
 finally{waiting=false;start.disabled=false;$('#start span').textContent=live?'进入漫游':'重新加载';$('#progress').style.display='none'}
}
start.onclick=enter;
document.addEventListener('keydown',e=>{if(guide.open||e.altKey||e.metaKey||e.ctrlKey||e.repeat)return;
 if(live){if(e.code==='KeyH')clean(!hiddenUI);if(e.key==='Escape')clean(false);if(e.code==='KeyF')$('#fly').click();if(/^[1-7]$/.test(e.key))select(+e.key-1)}else if(e.key==='Enter'&&e.target===document.body)enter();else if(e.key==='ArrowLeft'||e.key==='ArrowRight')gallery(page+(e.key==='ArrowLeft'?-1:1));
});
for(const b of $$('button')){if(!b.getAttribute('aria-label')&&b.title)b.setAttribute('aria-label',b.title);b.addEventListener('click',()=>{if(live&&!guide.open)canvas.focus({preventScroll:true})})}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();back();$('#status').hidden=false;$('#status').textContent='显存不足，请切换到流畅画质';start.onclick=()=>location.reload()});
if(location.hash==='#walk')enter();
