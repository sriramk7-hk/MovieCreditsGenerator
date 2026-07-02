/**
 * Curated HTML scene references for AI scene generation.
 * These are injected into the generation prompt so Gemini can study working
 * code patterns and adapt them to the user's scene description.
 *
 * Rules for every reference HTML:
 *  - Must include <div id="manifest-root"></div> exactly once
 *  - Must be fully self-contained (embedded CSS, no external resources)
 *  - Must use window.currentVideoFrame / window.videoFps for JS animations
 *  - Must demonstrate a distinct, high-quality cinematic technique
 */

export interface AISceneReference {
  name: string;
  description: string;
  tags: string[];
  html: string;
}

// ─── 1. Gold Starfield ────────────────────────────────────────────────────────
const GOLD_STARFIELD: AISceneReference = {
  name: 'Gold Starfield',
  description: 'Drifting canvas particle stars with gold serif credits on deep black. Frame-accurate drift via currentVideoFrame. Vignette + film-grain scanlines overlay.',
  tags: ['starfield', 'stars', 'gold', 'serif', 'elegant', 'cinematic', 'black', 'particles', 'drift', 'space', 'prestige'],
  html: `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
*{margin:0;padding:0;box-sizing:border-box;}
body{width:1920px;height:1080px;overflow:hidden;background:#050504;}
canvas{position:absolute;inset:0;z-index:1;}
.vignette{position:fixed;inset:0;pointer-events:none;z-index:8;
  background:radial-gradient(ellipse at 50% 50%,transparent 38%,rgba(0,0,0,0.88) 100%);}
.scanlines{position:fixed;inset:0;pointer-events:none;z-index:9;
  background:repeating-linear-gradient(transparent 50%,rgba(0,0,0,0.055) 50%);
  background-size:100% 3px;}
#manifest-root{position:relative;z-index:10;display:flex;flex-direction:column;
  align-items:center;justify-content:center;min-height:1080px;
  padding:120px 220px;gap:52px;}
.credit-role{text-align:center;opacity:0;animation:fadeUp 1.3s cubic-bezier(0.16,1,0.3,1) forwards;}
@keyframes fadeUp{
  from{opacity:0;transform:translateY(22px);}
  to{opacity:1;transform:translateY(0);}}
.credit-role-title{font-family:'Georgia',serif;font-size:14px;font-weight:400;
  letter-spacing:0.32em;text-transform:uppercase;color:rgba(201,168,76,0.6);
  margin-bottom:12px;display:flex;align-items:center;gap:14px;}
.credit-role-title::before,.credit-role-title::after{content:'';flex:1;height:1px;
  background:linear-gradient(to right,transparent,rgba(201,168,76,0.35),transparent);}
.credit-role-entries{display:flex;flex-direction:column;align-items:center;gap:5px;}
.credit-entry{font-family:'Georgia',serif;font-size:54px;font-weight:300;
  letter-spacing:0.05em;color:#f0e8d0;}
.credit-character{font-family:'Georgia',serif;font-size:26px;font-weight:300;
  font-style:italic;color:rgba(201,168,76,0.72);margin-left:10px;}
.credit-text{font-family:'Georgia',serif;font-size:20px;font-weight:300;
  color:rgba(240,232,208,0.55);letter-spacing:0.14em;text-align:center;}
</style>
</head>
<body>
<canvas id="stars"></canvas>
<div class="vignette"></div>
<div class="scanlines"></div>
<div id="manifest-root"></div>
<script>
(function(){
  var c=document.getElementById('stars'),ctx=c.getContext('2d');
  c.width=1920;c.height=1080;
  var N=240,stars=[];
  for(var i=0;i<N;i++){
    stars.push({x:Math.random()*1920,y:Math.random()*1080,
      r:Math.random()*1.5+0.2,speed:Math.random()*0.1+0.03,
      op:Math.random()*0.55+0.2,tw:Math.random()*Math.PI*2});
  }
  function draw(){
    var f=window.currentVideoFrame||0;
    ctx.clearRect(0,0,1920,1080);
    stars.forEach(function(s){
      var y=(s.y+f*s.speed)%1080;
      var tw=0.72+0.28*Math.sin(s.tw+f*0.035);
      ctx.beginPath();ctx.arc(s.x,y,s.r,0,Math.PI*2);
      ctx.fillStyle='rgba(255,248,215,'+s.op*tw+')';ctx.fill();
    });
    requestAnimationFrame(draw);
  }
  draw();
  setTimeout(function(){
    document.querySelectorAll('.credit-role').forEach(function(el,i){
      el.style.animationDelay=(i*0.26)+'s';});
  },50);
})();
</script>
</body>
</html>`,
};

// ─── 2. Neon Pulse ────────────────────────────────────────────────────────────
const NEON_PULSE: AISceneReference = {
  name: 'Neon Pulse',
  description: 'Electric blue-cyan neon glow on deep navy. CSS pulse animation on names, subtle grid background, vignette.',
  tags: ['neon', 'glow', 'blue', 'cyan', 'electric', 'pulse', 'dark', 'modern', 'futuristic', 'vibrant', 'light'],
  html: `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
*{margin:0;padding:0;box-sizing:border-box;}
body{width:1920px;height:1080px;overflow:hidden;background:#030610;}
.vignette{position:fixed;inset:0;pointer-events:none;z-index:15;
  background:radial-gradient(ellipse at 50% 50%,transparent 32%,rgba(0,2,14,0.92) 100%);}
canvas{position:absolute;inset:0;z-index:1;opacity:0.07;}
#manifest-root{position:relative;z-index:10;display:flex;flex-direction:column;
  align-items:center;justify-content:center;min-height:1080px;
  padding:120px 220px;gap:56px;}
.credit-role{text-align:center;opacity:0;animation:glowIn 1s ease-out forwards;}
@keyframes glowIn{from{opacity:0;filter:blur(10px);}to{opacity:1;filter:blur(0);}}
.credit-role-title{font-family:monospace;font-size:13px;font-weight:400;
  letter-spacing:0.42em;text-transform:uppercase;color:rgba(0,220,255,0.5);
  margin-bottom:14px;}
.credit-role-entries{display:flex;flex-direction:column;align-items:center;gap:6px;}
.credit-entry{font-family:'Arial',sans-serif;font-size:58px;font-weight:100;
  letter-spacing:0.07em;color:#e8f8ff;
  text-shadow:0 0 18px rgba(0,210,255,0.65),0 0 55px rgba(0,185,255,0.28);
  animation:pulse 3.2s ease-in-out infinite;}
@keyframes pulse{
  0%,100%{text-shadow:0 0 18px rgba(0,210,255,0.65),0 0 55px rgba(0,185,255,0.28);}
  50%{text-shadow:0 0 28px rgba(0,225,255,1),0 0 80px rgba(0,205,255,0.5);}}
.credit-character{font-family:monospace;font-size:22px;
  color:rgba(0,200,255,0.55);font-style:italic;margin-left:10px;}
.credit-text{font-family:monospace;font-size:17px;letter-spacing:0.18em;
  color:rgba(0,200,255,0.38);text-align:center;}
</style>
</head>
<body>
<canvas id="grid"></canvas>
<div class="vignette"></div>
<div id="manifest-root"></div>
<script>
(function(){
  var c=document.getElementById('grid'),ctx=c.getContext('2d');
  c.width=1920;c.height=1080;
  ctx.strokeStyle='rgba(0,180,255,1)';ctx.lineWidth=0.5;
  for(var x=0;x<1920;x+=64){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,1080);ctx.stroke();}
  for(var y=0;y<1080;y+=64){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1920,y);ctx.stroke();}
  setTimeout(function(){
    document.querySelectorAll('.credit-role').forEach(function(el,i){
      el.style.animationDelay=(i*0.28)+'s';
      var e=el.querySelector('.credit-entry');
      if(e)e.style.animationDelay=(Math.random()*2)+'s';
    });
  },50);
})();
</script>
</body>
</html>`,
};

// ─── 3. Film Noir Minimal ─────────────────────────────────────────────────────
const FILM_NOIR: AISceneReference = {
  name: 'Film Noir Minimal',
  description: 'Near-black background, cold white text with letter-spacing reveal animation, expanding rule lines flanking role titles, scanlines + vignette for film texture.',
  tags: ['noir', 'minimal', 'black', 'white', 'cold', 'scanlines', 'vignette', 'letter-spacing', 'classic', 'film', 'monochrome', 'mystery', 'thriller'],
  html: `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
*{margin:0;padding:0;box-sizing:border-box;}
body{width:1920px;height:1080px;overflow:hidden;background:#090909;}
.vignette{position:fixed;inset:0;pointer-events:none;z-index:20;
  background:radial-gradient(ellipse at 50% 50%,transparent 40%,rgba(0,0,0,0.9) 100%);}
.scanlines{position:fixed;inset:0;pointer-events:none;z-index:21;
  background:repeating-linear-gradient(transparent 50%,rgba(0,0,0,0.065) 50%);
  background-size:100% 3px;}
#manifest-root{position:relative;z-index:10;display:flex;flex-direction:column;
  align-items:center;justify-content:center;min-height:1080px;
  padding:140px 260px;gap:44px;}
.credit-role{text-align:center;animation:trackIn 1.5s cubic-bezier(0.16,1,0.3,1) both;}
@keyframes trackIn{from{opacity:0;letter-spacing:0.65em;}to{opacity:1;}}
.credit-role-title{font-family:monospace;font-size:11px;font-weight:400;
  letter-spacing:0.48em;text-transform:uppercase;color:rgba(190,190,190,0.4);
  margin-bottom:14px;display:flex;align-items:center;gap:13px;}
.credit-role-title::before,.credit-role-title::after{content:'';flex:1;height:1px;
  background:linear-gradient(to right,transparent,rgba(190,190,190,0.28),transparent);
  transform:scaleX(0);animation:lineGrow 1s ease-out forwards;}
@keyframes lineGrow{to{transform:scaleX(1);}}
.credit-role-entries{display:flex;flex-direction:column;align-items:center;gap:4px;}
.credit-entry{font-family:'Georgia',serif;font-size:50px;font-weight:300;
  letter-spacing:0.18em;color:#d5d5d5;}
.credit-character{font-family:monospace;font-size:19px;
  color:rgba(180,180,180,0.48);letter-spacing:0.1em;margin-left:12px;}
.credit-text{font-family:monospace;font-size:13px;letter-spacing:0.34em;
  color:rgba(190,190,190,0.38);text-transform:uppercase;text-align:center;}
</style>
</head>
<body>
<div class="vignette"></div>
<div class="scanlines"></div>
<div id="manifest-root"></div>
<script>
setTimeout(function(){
  document.querySelectorAll('.credit-role').forEach(function(el,i){
    var d=(i*0.24)+'s';
    el.style.animationDelay=d;
    el.querySelectorAll('.credit-role-title::before,.credit-role-title::after').forEach(function(l){
      l.style.animationDelay=d;});
  });
},50);
</script>
</body>
</html>`,
};

// ─── 4. Elegant Title Reveal ──────────────────────────────────────────────────
const ELEGANT_REVEAL: AISceneReference = {
  name: 'Elegant Title Reveal',
  description: 'Horizontal gold rule lines grow outward from the role title, serif names fade and rise. Clean black canvas, warm-gold accents, generous spacing.',
  tags: ['elegant', 'reveal', 'serif', 'gold', 'rule', 'line', 'fade', 'classic', 'prestige', 'warm', 'sophisticated', 'title-card'],
  html: `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
*{margin:0;padding:0;box-sizing:border-box;}
body{width:1920px;height:1080px;overflow:hidden;background:#080807;}
#manifest-root{display:flex;flex-direction:column;align-items:center;
  justify-content:center;min-height:1080px;padding:130px 250px;gap:60px;}
.credit-role{text-align:center;opacity:0;animation:appear 1.2s ease-out forwards;}
@keyframes appear{from{opacity:0;transform:translateY(18px);}to{opacity:1;transform:translateY(0);}}
.credit-role-title{font-family:'Georgia',serif;font-size:13px;font-weight:400;
  letter-spacing:0.36em;text-transform:uppercase;color:rgba(200,168,95,0.62);
  display:flex;align-items:center;gap:16px;margin-bottom:16px;}
.credit-role-title::before,.credit-role-title::after{
  content:'';flex:1;height:1px;
  background:linear-gradient(to right,transparent,rgba(200,168,95,0.45),transparent);
  transform:scaleX(0);transform-origin:center;
  animation:ruleGrow 1s 0.15s ease-out forwards;}
@keyframes ruleGrow{to{transform:scaleX(1);}}
.credit-role-entries{display:flex;flex-direction:column;align-items:center;gap:6px;}
.credit-entry{font-family:'Georgia',serif;font-size:60px;font-weight:300;
  letter-spacing:0.055em;color:#f2ece0;}
.credit-character{font-family:'Georgia',serif;font-size:27px;font-style:italic;
  font-weight:300;color:rgba(200,168,95,0.68);margin-left:14px;}
.credit-text{font-family:'Georgia',serif;font-size:21px;font-weight:300;
  color:rgba(242,236,224,0.48);letter-spacing:0.14em;text-align:center;}
</style>
</head>
<body>
<div id="manifest-root"></div>
<script>
setTimeout(function(){
  document.querySelectorAll('.credit-role').forEach(function(el,i){
    el.style.animationDelay=(i*0.28)+'s';
  });
},50);
</script>
</body>
</html>`,
};

// ─── 5. Sci-Fi Monospace ──────────────────────────────────────────────────────
const SCIFI_MONO: AISceneReference = {
  name: 'Sci-Fi Monospace',
  description: 'Dark navy with green monospace terminal text, CSS glitch clip-path effect on names, scanlines overlay, frame-driven subtle flicker.',
  tags: ['sci-fi', 'scifi', 'monospace', 'green', 'terminal', 'glitch', 'navy', 'tech', 'futuristic', 'hacker', 'matrix', 'digital'],
  html: `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
*{margin:0;padding:0;box-sizing:border-box;}
body{width:1920px;height:1080px;overflow:hidden;background:#030d1a;}
.scanlines{position:fixed;inset:0;pointer-events:none;z-index:20;
  background:repeating-linear-gradient(transparent 50%,rgba(0,0,0,0.075) 50%);
  background-size:100% 3px;}
.vignette{position:fixed;inset:0;pointer-events:none;z-index:19;
  background:radial-gradient(ellipse at 50% 50%,transparent 40%,rgba(0,5,20,0.85) 100%);}
#manifest-root{position:relative;z-index:10;display:flex;flex-direction:column;
  align-items:center;justify-content:center;min-height:1080px;
  padding:120px 210px;gap:46px;}
.credit-role{text-align:center;animation:fadeIn 0.7s ease-out both;}
@keyframes fadeIn{from{opacity:0;}to{opacity:1;}}
.credit-role-title{font-family:monospace;font-size:12px;font-weight:400;
  letter-spacing:0.5em;text-transform:uppercase;color:rgba(0,255,128,0.38);
  margin-bottom:10px;}
.credit-role-entries{display:flex;flex-direction:column;align-items:center;gap:5px;}
.credit-entry{font-family:monospace;font-size:50px;font-weight:400;
  letter-spacing:0.05em;color:rgba(0,255,128,0.88);
  text-shadow:0 0 10px rgba(0,255,128,0.28);
  animation:glitch 9s infinite;}
@keyframes glitch{
  0%,95%,100%{clip-path:none;transform:none;}
  96%{clip-path:inset(18% 0 58% 0);transform:translate(-4px,0);}
  97%{clip-path:inset(55% 0 28% 0);transform:translate(4px,0);}
  98%{clip-path:none;transform:none;}}
.credit-character{font-family:monospace;font-size:22px;
  color:rgba(0,200,100,0.5);margin-left:10px;}
.credit-text{font-family:monospace;font-size:16px;letter-spacing:0.22em;
  color:rgba(0,255,128,0.3);text-align:center;}
</style>
</head>
<body>
<div class="scanlines"></div>
<div class="vignette"></div>
<div id="manifest-root"></div>
<script>
(function(){
  setTimeout(function(){
    document.querySelectorAll('.credit-role').forEach(function(el,i){
      el.style.animationDelay=(i*0.18)+'s';
      var e=el.querySelector('.credit-entry');
      if(e)e.style.animationDelay=(Math.random()*6)+'s';
    });
  },50);
  function flicker(){
    var f=window.currentVideoFrame||0;
    var fps=window.videoFps||30;
    var t=f/fps;
    if(Math.random()<0.008){
      document.body.style.opacity=(0.88+Math.random()*0.12).toString();
      setTimeout(function(){document.body.style.opacity='1';},40);
    }
    requestAnimationFrame(flicker);
  }
  flicker();
})();
</script>
</body>
</html>`,
};

// ─── 6. Warm Cinema Drama ─────────────────────────────────────────────────────
const WARM_DRAMA: AISceneReference = {
  name: 'Warm Cinema Drama',
  description: 'Amber-sepia warm tones on deep burgundy-black. Bokeh circle canvas background, serif names with warm glow, slow fade-in stagger.',
  tags: ['warm', 'drama', 'amber', 'sepia', 'romantic', 'burgundy', 'bokeh', 'soft', 'glow', 'serif', 'cinematic', 'emotional', 'film'],
  html: `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
*{margin:0;padding:0;box-sizing:border-box;}
body{width:1920px;height:1080px;overflow:hidden;background:#0e0805;}
canvas{position:absolute;inset:0;z-index:1;}
.vignette{position:fixed;inset:0;pointer-events:none;z-index:8;
  background:radial-gradient(ellipse at 50% 50%,transparent 35%,rgba(8,4,2,0.92) 100%);}
#manifest-root{position:relative;z-index:10;display:flex;flex-direction:column;
  align-items:center;justify-content:center;min-height:1080px;
  padding:130px 240px;gap:54px;}
.credit-role{text-align:center;opacity:0;animation:warmFade 1.4s ease-out forwards;}
@keyframes warmFade{from{opacity:0;transform:translateY(14px);}to{opacity:1;transform:translateY(0);}}
.credit-role-title{font-family:'Georgia',serif;font-size:13px;font-weight:400;
  letter-spacing:0.3em;text-transform:uppercase;color:rgba(210,160,80,0.55);
  margin-bottom:13px;}
.credit-role-entries{display:flex;flex-direction:column;align-items:center;gap:5px;}
.credit-entry{font-family:'Georgia',serif;font-size:56px;font-weight:300;
  letter-spacing:0.06em;color:#f2e0c8;
  text-shadow:0 0 28px rgba(200,140,60,0.22);}
.credit-character{font-family:'Georgia',serif;font-size:26px;font-style:italic;
  font-weight:300;color:rgba(210,160,80,0.65);margin-left:12px;}
.credit-text{font-family:'Georgia',serif;font-size:20px;font-weight:300;
  color:rgba(242,224,200,0.45);letter-spacing:0.12em;text-align:center;}
</style>
</head>
<body>
<canvas id="bokeh"></canvas>
<div class="vignette"></div>
<div id="manifest-root"></div>
<script>
(function(){
  var c=document.getElementById('bokeh'),ctx=c.getContext('2d');
  c.width=1920;c.height=1080;
  var circles=[];
  for(var i=0;i<28;i++){
    circles.push({x:Math.random()*1920,y:Math.random()*1080,
      r:Math.random()*80+30,op:Math.random()*0.06+0.02,
      dx:(Math.random()-0.5)*0.08,dy:(Math.random()-0.5)*0.05,
      color:'rgba('+(200+Math.floor(Math.random()*55))+','+(120+Math.floor(Math.random()*60))+','+(30+Math.floor(Math.random()*40))+','});
  }
  function draw(){
    ctx.clearRect(0,0,1920,1080);
    var f=window.currentVideoFrame||0;
    circles.forEach(function(ci){
      ci.x=(ci.x+ci.dx*f*0.02)%1920;
      ci.y=(ci.y+ci.dy)%1080;
      var grad=ctx.createRadialGradient(ci.x,ci.y,0,ci.x,ci.y,ci.r);
      grad.addColorStop(0,ci.color+ci.op+')');
      grad.addColorStop(1,ci.color+'0)');
      ctx.beginPath();ctx.arc(ci.x,ci.y,ci.r,0,Math.PI*2);
      ctx.fillStyle=grad;ctx.fill();
    });
    requestAnimationFrame(draw);
  }
  draw();
  setTimeout(function(){
    document.querySelectorAll('.credit-role').forEach(function(el,i){
      el.style.animationDelay=(i*0.3)+'s';
    });
  },50);
})();
</script>
</body>
</html>`,
};

// ─────────────────────────────────────────────────────────────────────────────

export const AI_SCENE_REFERENCES: AISceneReference[] = [
  GOLD_STARFIELD,
  NEON_PULSE,
  FILM_NOIR,
  ELEGANT_REVEAL,
  SCIFI_MONO,
  WARM_DRAMA,
];

/**
 * Select the top N references by keyword overlap with the user prompt.
 * Used as a fallback when vector search (Atlas) is unavailable.
 */
export function selectReferences(prompt: string, n = 2): AISceneReference[] {
  const words = prompt.toLowerCase().split(/\W+/).filter(Boolean);
  const scored = AI_SCENE_REFERENCES.map((ref) => {
    const score = words.reduce((sum, w) => {
      return sum + ref.tags.filter((t) => t.includes(w) || w.includes(t)).length;
    }, 0);
    return { ref, score };
  });
  scored.sort((a, b) => b.score - a.score);
  // Always return at least 1 reference even if no keyword overlap
  return scored.slice(0, n).map((s) => s.ref);
}
