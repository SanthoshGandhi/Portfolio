const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
const hero = document.querySelector(".hero");
const stage = document.querySelector(".hero-stage");
const header = document.querySelector("[data-header]");
const nav = document.querySelector("#navigation");
const toggle = document.querySelector(".menu-toggle");
const navLinks = [...nav.querySelectorAll("a")];
const chapters = navLinks.map(link => ({link, section: document.querySelector(link.hash)}));
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
let frame = 0, target = 0, current = 0;
const hasSequence = Boolean(hero.dataset.frameManifest);

function closeMenu(){
  nav.classList.remove("open");
  toggle.setAttribute("aria-expanded","false");
  toggle.setAttribute("aria-label","Open navigation");
}
toggle.addEventListener("click",()=>{
  const open=nav.classList.toggle("open");
  toggle.setAttribute("aria-expanded",String(open));
  toggle.setAttribute("aria-label",open?"Close navigation":"Open navigation");
});
navLinks.forEach(link=>link.addEventListener("click",closeMenu));
document.addEventListener("keydown",e=>{
  if(e.key==="Escape" && nav.classList.contains("open")){closeMenu();toggle.focus();}
});
function updateScroll(){
  const max=Math.max(1, document.documentElement.scrollHeight-window.innerHeight);
  header.style.setProperty("--read-progress",String(clamp(window.scrollY/max)));
  header.classList.toggle("scrolled",window.scrollY>25);
  header.classList.toggle("hero-active",hero.getBoundingClientRect().bottom>window.innerHeight*.78);
  const active=chapters.filter(({section})=>section.getBoundingClientRect().top<=window.innerHeight*.4).at(-1);
  for(const item of chapters){
    if(item===active)item.link.setAttribute("aria-current","location");
    else item.link.removeAttribute("aria-current");
  }
  const length=Math.max(1, hero.offsetHeight-stage.offsetHeight);
  target=clamp(-hero.getBoundingClientRect().top/length);
  if(!motion.matches&&!frame)frame=requestAnimationFrame(paint);
}
function paint(){
  frame=0;
  if(motion.matches)return;
  current+=(target-current)*.16;
  if(Math.abs(target-current)<.0008)current=target;
  const p=current;
  hero.style.setProperty("--hero-scale",String(hasSequence?1:1+p*.19));
  hero.style.setProperty("--hero-y",hasSequence?"0%":(-p*3.2)+"%");
  hero.style.setProperty("--grade",String(clamp((p-.22)/.65)*.86));
  hero.style.setProperty("--title-y",(-p*70)+"px");
  hero.style.setProperty("--title-alpha",String(1-clamp((p-.18)/.55)));
  const reveal=clamp((p-.49)/.4);
  hero.style.setProperty("--transition-alpha",String(reveal));
  hero.style.setProperty("--transition-y",((1-reveal)*28)+"px");
  if(current!==target)frame=requestAnimationFrame(paint);
}
function preferenceChanged(){
  if(motion.matches){if(frame)cancelAnimationFrame(frame);frame=0;current=0;for(const name of ["--hero-scale","--hero-y","--grade","--title-y","--title-alpha","--transition-alpha","--transition-y"])hero.style.removeProperty(name);}
  updateScroll();
}
window.addEventListener("scroll",updateScroll,{passive:true});
window.addEventListener("resize",()=>{if(innerWidth>680)closeMenu();updateScroll();},{passive:true});
motion.addEventListener("change",preferenceChanged);
updateScroll();
document.fonts?.ready.then(updateScroll);
if(hasSequence)import("./scroll-sequence.js")
 .then(({mountScrollSequence})=>mountScrollSequence(hero,{manifestUrl:hero.dataset.frameManifest}))
 .catch(err=>console.warn("Frame sequence unavailable; showing portrait.",err));
