const toggle = document.querySelector("#motion");
let paused = reduced.matches;
function motionControl() {
  document.documentElement.classList.toggle("motion-paused", paused);
  toggle.textContent = paused ? "▶" : "Ⅱ";
  toggle.title = paused ? "Play scenery" : "Pause scenery";
  toggle.setAttribute("aria-label", toggle.title);
}
toggle.onclick = () => {
  paused = !paused;
  motionControl();
  update();
};
motionControl();
let visible=false, last=0, elapsed=0, frame;
function tick(now){
  if(now-last>=1000/30){
    if(last) elapsed+=Math.min(100,now-last)/1000;
    last=now;
    render(elapsed);
  }
  frame=requestAnimationFrame(tick);
}
function update(){
  cancelAnimationFrame(frame);
  last=0;
  if(!width) return;
  render(elapsed);
  if(visible && !document.hidden && !paused) frame=requestAnimationFrame(tick);
}
new ResizeObserver(()=>{
  if(!scene.clientHeight) return;
  compact=matchMedia("(max-width:800px)").matches;
  width=Math.round(300*scene.clientWidth/scene.clientHeight);
  night.width=width;
  night.height=300;
  metro=layer(city);
  update();
}).observe(scene);
new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  update();
}).observe(scene);
reduced.addEventListener("change",()=>{paused=reduced.matches; motionControl(); update();});
document.addEventListener("visibilitychange",update);
