// Navegación visual: las vistas siguen montadas y no reinician datos, audio ni tareas.
const nav=document.getElementById('studio-navigation');
const selector=document.getElementById('studio-section-select');
const tabs=[...document.querySelectorAll('[data-studio-view]')];
const panels=[...document.querySelectorAll('section[data-studio-panel]')];
const key='resonancia-studio-view-v1';
const valid=id=>panels.some(p=>p.dataset.studioPanel===id);
let current=null;
export function showStudioSection(id,{scroll=true}={}){
 if(!nav||!valid(id))return;
 if(id!==current){
  // Evitar audio de reproducción oculto; la grabación MediaRecorder y los
  // procesos opcionales continúan y tienen un acceso de retorno en la barra.
  const previous=panels.find(p=>p.dataset.studioPanel===current);
  previous?.querySelectorAll('audio').forEach(a=>a.pause());
  current=id;
  for(const panel of panels)panel.hidden=panel.dataset.studioPanel!==id;
  for(const tab of tabs){if(tab.dataset.studioView===id)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current')}
  selector.value=id;
  try{localStorage.setItem(key,id)}catch{}
 }
 if(scroll){const anchor=document.getElementById('studio-nav-anchor');window.scrollTo({top:anchor.getBoundingClientRect().top+window.scrollY,behavior:'auto'})}
}
if(nav){
 document.documentElement.classList.add('studio-nav-root');
 const measure=()=>document.documentElement.style.setProperty('--studio-nav-height',Math.ceil(nav.getBoundingClientRect().height)+'px');
 measure();if('ResizeObserver'in window)new ResizeObserver(measure).observe(nav);window.addEventListener('resize',measure);
 for(const tab of tabs)tab.addEventListener('click',()=>showStudioSection(tab.dataset.studioView));
 selector.addEventListener('change',()=>showStudioSection(selector.value));
 document.getElementById('studio-rec-link').addEventListener('click',()=>showStudioSection('recording'));
 document.getElementById('studio-task-link').addEventListener('click',()=>showStudioSection(document.getElementById('studio-task-link').dataset.target));
 let last='project';try{const value=localStorage.getItem(key);if(valid(value))last=value}catch{}
 showStudioSection(last,{scroll:false});
}
