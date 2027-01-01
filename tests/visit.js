// Run only in a disposable browser profile. Exercises real controls and saves
// a checkpoint that the next page load must be able to restore.
import { switchLanguage, isChinese } from '../src/i18n/locale.js';
import { viewingSpot } from '../src/inspection.js';

const $ = selector => document.querySelector(selector);
const check = (condition,message)=>{ if (!condition) throw Error(message); };
const click = selector=>$(selector).click();
const nextFrame = ()=>new Promise(resolve=>requestAnimationFrame(resolve));
const saved = ()=>JSON.parse(localStorage.getItem('mase-passport-v1'));
const open = id=>{
  const work=window.__museum.museum.exhibits.find(ex=>ex.id===id);
  window.__museum.openPanel(work,viewingSpot(work,window.__museum));
};

export async function checkVisit() {
  click('#enter');
  await nextFrame();
  const hint = $('#walk-hint');
  const touch = document.body.classList.contains('touch');
  check(hint.offsetWidth && hint.textContent.includes(touch ? 'farther to run' : 'Shift to run'),
    'Missing running hint on entry');
  open('cookies');
  for(let i=0;i<7;i++) click('#p-widget button:last-child');
  switchLanguage();
  check($('#p-widget').textContent.includes('8 / 14'),'Lost consent menu on language change');
  for(let i=0;i<7;i++) click('#p-widget button:last-child');
  check($('#p-widget').textContent.includes('已全部拒绝'),'Missing decline');
  open('unsubscribe');
  click('#p-widget button');
  check($('#p-widget output').textContent.includes('437'),'Missing confirmation');
  open('password');
  click('#p-widget button');
  check($('#p-widget pre').textContent.includes('404'),'Note did not turn');
  open('alt-text');
  click('#p-widget button:last-child');
  check($('#p-widget output').textContent.includes('功能'),'No accessible name feedback');
  open('sql');
  click('#p-widget button:nth-child(3)');
  check($('#p-widget output').textContent==='LISP','Missing NULL record');
  click('#bookmark');
  check(saved().saved.includes('sql'),'Bookmark not recorded');
  click('#artifact-camera');
  click('#shutter');
  for(let i=0;i<80 && $('#photo-review').hidden;i++) await nextFrame();
  check(saved().photos.includes('art/sql') && !$('#photo-review').hidden,'Lost photo stop');
  click('#photo-done');
  open('pipeline');
  click('#p-widget .steps .run');
  check($('#p-widget h3').textContent.includes('第 2 步'),'Chinese step lost');
  switchLanguage();
  check($('#p-widget h3').textContent.startsWith('Stage 2'),'English step lost');
  click('#p-guide');
  const map = $('#floorplan');
  for (const deck of ['#upper-deck', '#main-deck']) {
    click(deck);
    const {width,height} = map.getBoundingClientRect();
    check(height > 0 && $('#position').offsetHeight, 'Missing guide map or caption on ' + deck);
    check(Math.abs(width - height * map.width / map.height) < 1, 'Distorted guide map on ' + deck);
  }
  click('[data-tab="Passport"]');
  check($('.passport').textContent.includes('Catalogue'),'Bookmark missing');
  let ticket;
  const dispatch=HTMLAnchorElement.prototype.click;
  try {
    HTMLAnchorElement.prototype.click=function(){ ticket=this.href; };
    click('.passport button');
  } finally { HTMLAnchorElement.prototype.click=dispatch; }
  check(ticket?.startsWith('data:image/png;base64,'),'No souvenir ticket');
  const image=new Image();
  image.src=ticket;
  await image.decode();
  check(image.width===1200 && image.height===800,'Ticket dimensions');
  click('[data-tab="All artifacts"]');
  check($('#locations').textContent.includes('Saved') && $('#locations').textContent.includes('Viewed'),'Missing reading history');
  check($('#routes').scrollWidth<=$('#routes').clientWidth+1,'Guide tabs overflow');
  click('#guide .close');
  click('#panel-close');
  await nextFrame();
  window.dispatchEvent(new Event('pagehide'));
  const {player}=window.__museum;
  const p=saved().last;
  check(p && p.room==='glass' && p.x===player.rig.position.x,'Lost walking pose');
  return p;
}

export async function checkReturn() {
  const pose=saved().last;
  check(!$('#welcome-back').hidden,'Missing invitation to return');
  click('#enter');
  await nextFrame();
  const {player}=window.__museum;
  const {x,z}=player.rig.position;
  check(Math.abs(x-pose.x)+Math.abs(z-pose.z)+Math.abs(player.yaw-pose.yaw)+Math.abs(player.pitch-pose.pitch)<.005,'Return pose drift');
  click('#map-open');
  click('[data-tab="Passport"]');
  click('.passport button:last-child');
  check(saved().saved.includes('sql'),'Reset without confirmation');
  click('.passport button:last-child');
  check(!saved(),'Passport did not clear');
  click('#guide .close');
  return true;
}

export async function checkTitles() {
  if(!isChinese()) switchLanguage();
  await document.fonts.ready;
  const wrapped={};
  for (const ex of window.__museum.museum.exhibits) {
    open(ex.id);
    const title=$('#p-title');
    check(title.clientWidth && title.scrollWidth<=title.clientWidth+1,'Clipped title '+ex.id);
    const walker=document.createTreeWalker(title,NodeFilter.SHOW_TEXT);
    const range=document.createRange(), lines=new Map();
    for(let node=walker.nextNode();node;node=walker.nextNode()) {
      for(let i=0;i<node.length;i++) {
        range.setStart(node,i); range.setEnd(node,i+1);
        const y=Math.round(range.getBoundingClientRect().y);
        lines.set(y,(lines.get(y)||'')+node.data[i]);
      }
    }
    if (lines.size>1) wrapped[ex.id]=[...lines.values()];
    for(const phrase of ['世界','到这了','放射治疗机']) {
      const count=s=>s.split(phrase).length-1;
      check(count(title.textContent)===[...lines.values()].reduce((n,l)=>n+count(l),0),'Word split in '+ex.id);
    }
  }
  click('#panel-close');
  switchLanguage();
  return wrapped;
}

export async function checkMusic() {
  const {createMusic}=await import('../src/music.js');
  const levels={};
  for(const h of window.__museum.museum.halls.filter(h=>h.wing)) {
    const ctx=new OfflineAudioContext(2,22050*8,22050);
    const score=createMusic(ctx,ctx.destination);
    score.setZone(h.musicZone);
    score.start({realtime:false});
    score.pump(8);
    const buffer=await ctx.startRendering();
    const peak=buffer.getChannelData(0).reduce((v,x)=>Math.max(v,Math.abs(x)),0);
    check(h.id==='cost'?peak===0:peak>.0001 && peak<1,'Unexpected music in '+h.id);
    levels[h.id]=peak;
  }
  return levels;
}
