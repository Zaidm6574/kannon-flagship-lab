(() => {
  const $ = selector => document.querySelector(selector);
  const readout = $('#readout');
  const next = $('#next');
  let stage = 0, project = 0, highlighted = 0;
  let redraw = () => {};
  const builds = [
    {file:'morrow-pine-air',steps:[
      ['A quieter home','The brief pairs a heating and cooling service with a forest home at dusk. Visitors can inspect three room readings and plan a visit.'],
      ['Search for stillness','Query q-20 looks for a motionless marketing direction among 18 authored entries. It asks for two results.'],
      ['Keep the hero still','Before ranking, the motion limit excludes directions that need animation. The two matches cover the opening scene and reduced motion.'],
      ['Seven scenes','The renderer combines four service chapters with the opening, build notes and visit checklist. Three architectural images and a diagram bring the manifest to eight tracked files.'],
      ['Eight files to check','The build records byte counts and SHA-256 digests for HTML, styles, script, icon and four image assets. Repeat builds must match.']
    ]},
    {file:'harbor-line-press',steps:[
      ['A coastal edition','The studio brief pairs black type with a vermilion wave print. Visitors can shift the red plate and align it with the black impression.'],
      ['Search for a palette','Query q-08 asks for a warm neutral ramp with one accent. The search returns two recorded references.'],
      ['Filter by surface','Only marketing-site directions qualify. The palette reference is a citation. The brief supplies the six colors.'],
      ['Eight scenes','Five chapters follow the print from block to proof. The seven tracked files include the print, a roller study and a close-up of the paper.'],
      ['Seven files to check','The second build records byte counts and SHA-256 digests for HTML, styles, script, icon and three image assets. Each file must match on rebuild.']
    ]}
  ];
  const record=$('.record'), firstRecord=record.innerHTML;
  const selectors=[...document.querySelectorAll('.switch button')];
  const buttons = [...document.querySelectorAll('.pipeline-list li')].map((item,i)=>{
    const button=document.createElement('button');
    const label=document.createElement('span');
    label.textContent=item.querySelector('h3').textContent;
    button.append(item.querySelector('.step-number'),label);
    item.replaceChildren(button);
    button.onpointerenter=e=>{ if(e.pointerType!=='touch') highlight(i); };
    button.onpointerleave=()=>highlight(stage);
    button.onpointercancel=()=>highlight(stage);
    button.onfocus=()=>{ if(button.matches(':focus-visible')) highlight(i); };
    button.onblur=()=>highlight(stage);
    button.onclick=()=>stepTo(i);
    button.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
      e.preventDefault();
      const j=e.key==='Home'?0:e.key==='End'?4:(i+(['ArrowRight','ArrowDown'].includes(e.key)?1:4))%5;
      buttons[j].focus({preventScroll:true});
      stepTo(j);
    };
    return button;
  });
  function highlight(i){
    highlighted=i;
    buttons.forEach((button,index)=>button.classList.toggle('lit',index===i));
    $('#plate').textContent='Layer 0'+(i+1)+' / '+buttons[i].lastChild.textContent;
    redraw();
  }
  function select(i){
    stage=i;
    $('.track i').style.transform='scaleX('+((i+1)/5)+')';
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    const name=j=>buttons[j].lastChild.textContent;
    const {file,steps}=builds[project];
    const [heading,body]=steps[i];
    const url='./examples/'+file+'/';
    readout.innerHTML=`<small>0${i+1} / 05 &nbsp; ${name(i)}</small><h3>${heading}</h3><p>${body}</p>`+
      (i===0?`<a href="./source/${project===0?'evidence/demo-brief.json':'examples/harbor-line-press/brief.json'}">Read brief ↗</a>`:i===3?`<a href="${url}">Open site ↗</a>`:i===4?`<a href="${url}demo.manifest.json">Check file hashes ↗</a>`:'');
    next.textContent=i===4?'Start again ↺':'Next · '+name(i+1)+' →';
    highlight(i);
  }
  function choose(i,index){
    project=i;
    selectors.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    record.innerHTML=i===0?firstRecord:`<small>Recorded query · q-08</small><p>“warm neutral color ramp with one accent”</p>
      <p>18 directions considered · Marketing sites only</p>
      <ol><li><code>dd-008</code> The palette is a nine-step warm neutral ramp with a single saturated accent reserved for the primary action.</li><li><code>dd-001</code> Settled marketing hero with no ambient motion</li></ol>
      <a href="./examples/harbor-line-press/demo.manifest.json">Inspect build record ↗</a>`;
    select(index);
  }
  $('.switch').hidden=$('.copy').hidden=false;
  selectors.forEach((b,i)=>b.onclick=()=>choose(i,stage));
  document.querySelectorAll('.trace').forEach((a,i)=>a.onclick=()=>choose(i,0));
  next.onclick=()=>stepTo((stage+1)%5);
  document.body.classList.add('interactive');
  choose(0,0);
  const nav=()=>document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash===(['','#main','#examples'].includes(location.hash)?'#examples-title':location.hash))a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  });
  nav();
  window.addEventListener('hashchange',nav);
  const sectionObserver=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting) continue;
      document.querySelectorAll('nav a').forEach(a=>{
        if (a.hash===(entry.target.id==='examples'?'#examples-title':'#'+entry.target.id)) a.setAttribute('aria-current','location');
        else a.removeAttribute('aria-current');
      });
    }
  },{rootMargin:'-15% 0px -65% 0px'});
  document.querySelectorAll('main>section').forEach(section=>sectionObserver.observe(section));
  // Keep a desktop composition in each cover even on a narrow screen.
  document.querySelectorAll('.frame').forEach(frame=>{
    const iframe=frame.querySelector('iframe');
    const update=()=>{
      const doc=iframe.contentDocument;
      const hero=doc?.querySelector('.fl-hero');
      if(!hero)return;
      const top=doc.querySelector('.fl-hud').offsetTop;
      const height=hero.offsetTop+hero.offsetHeight-top;
      const scale=Math.max(frame.clientWidth/1280,frame.clientHeight/height);
      iframe.style.transform='translate(-50%,'+(-top*scale)+'px) scale('+scale+')';
    };
    iframe.addEventListener('load',update);
    new ResizeObserver(update).observe(frame);
    update();
  });
  // Load a full-size document on demand, leaving both gallery covers in place.
  const viewer = $('#viewer');
  const covers = [...document.querySelectorAll('.cover')];
  const projects = [...viewer.querySelectorAll('[data-view]')];
  const outlet = viewer.querySelector('.screen');
  const openSite = viewer.querySelector('.standalone');
  const scenes = viewer.querySelector('select');
  function showProject(index) {
    const title = covers[index].querySelector('strong').textContent;
    projects.forEach((button,i)=>button.setAttribute('aria-pressed',i===index));
    choose(index,0);
    history.replaceState(history.state,'','#tour/'+builds[index].file);
    openSite.href = covers[index].href;
    scenes.replaceChildren();
    const page = document.createElement('iframe');
    page.title = title;
    page.onload = () => {
      const doc=page.contentDocument;
      if(!doc || !doc.querySelector('.fl-hero')) return;
      const sections = [...doc.querySelectorAll('.fl-scene:not(.fl-proof-scene)')];
      sections.forEach((section,i)=>{
        const label = i ? section.querySelector('h2').textContent : 'Opening';
        scenes.add(new Option(label,String(i)));
      });
      scenes.onchange = () => sections[Number(scenes.value)].scrollIntoView();
      doc.addEventListener('scroll',()=>{
        const cut=page.clientHeight*.42;
        scenes.selectedIndex=Math.max(0,sections.findLastIndex(s=>s.getBoundingClientRect().top<=cut));
      },{passive:true});
      doc.addEventListener('keydown',e=>{if(e.key==='Escape')viewer.close()});
    };
    page.src=openSite.href;
    outlet.replaceChildren(page);
  }
  if (viewer.showModal) {
    document.querySelectorAll('.tour').forEach((button,i)=>{
      button.hidden=false;
      button.onclick=()=>{viewer.showModal();showProject(i)};
    });
    projects.forEach((button,i)=>button.onclick=()=>{
      if(button.getAttribute('aria-pressed')!=='true')showProject(i);
    });
    viewer.querySelector('.close-view').onclick=()=>viewer.close();
    viewer.onclose=()=>{
      if(viewer.open)return;
      outlet.replaceChildren();
      scenes.onchange=null;
      if(location.hash.startsWith('#tour/')) history.replaceState(history.state,'','#examples');
    };
    function followTour(){
      const index=builds.findIndex(build=>location.hash==='#tour/'+build.file);
      if(index<0){if(viewer.open)viewer.close();return}
      if(!viewer.open){
        $('#examples').scrollIntoView();
        viewer.showModal();
      }
      showProject(index);
    }
    window.addEventListener('hashchange',followTour);
    followTour();
  }

  // Sweep a beveled metal profile around a rounded square, one die per stage.
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const journey=$('.journey'),pin=$('.pin');
  let position=0, lastIndex=-1;
  function measure(){
    journey.classList.toggle('guided',!reduced.matches &&
      pin.offsetHeight<=innerHeight-$('.masthead').offsetHeight+2);
    advance();
  }
  function advance(){
    if(!journey.classList.contains('guided'))return;
    const span=journey.offsetHeight-pin.offsetHeight;
    position=Math.min(1,Math.max(0,($('.masthead').offsetHeight-journey.getBoundingClientRect().top)/span));
    const index=Math.round(position*4);
    if(index!==lastIndex){
      lastIndex=index;
      select(index);
    }
  }
  function stepTo(index){
    select(index);
    if(journey.classList.contains('guided')){
      const target=journey.getBoundingClientRect().top-$('.masthead').offsetHeight;
      scrollBy(0,target+(journey.offsetHeight-pin.offsetHeight)*index/4);
    }
  }
  window.addEventListener('scroll',advance,{passive:true});
  new ResizeObserver(measure).observe(pin);
  reduced.addEventListener('change',measure);
  measure();
  for(let i=0;i<32;i++){
    const blade=document.createElement('i');
    blade.style.setProperty('--i',i);
    $('.fan').append(blade);
  }
  const scores=[["0.985","0.963"],["0.879","0.852"],["0.970","0.922"]];
  const methods=[...document.querySelectorAll('.comparison button')];
  const descriptions=[
    'Semantic search compares meaning using 256-dimensional vectors.',
    'Keyword search compares the words in a query with the words in each direction.',
    'Hybrid search combines keyword and semantic rankings.'
  ];
  document.querySelectorAll('.metric dd').forEach(dd=>{
    const meter=document.createElement('div');
    meter.className='ticks';
    meter.setAttribute('aria-hidden','true');
    meter.innerHTML='<i></i><svg viewBox="0 0 500 50" preserveAspectRatio="none"><path d="M0 25H500" stroke="currentColor" stroke-width="50" stroke-dasharray="1 4"/></svg>';
    dd.after(meter);
  });
  function compare(index){
    methods.forEach((button,i)=>button.setAttribute('aria-pressed',i===index));
    const name=methods[index].textContent;
    document.querySelectorAll('.metric').forEach((metric,i)=>{
      metric.querySelector('dt').textContent=name+(i?' nDCG@5':' recall@5');
      metric.querySelector('dd').textContent=scores[index][i];
      metric.style.setProperty('--score',scores[index][i]);
    });
    $('.method').textContent=descriptions[index]+' Recall '+scores[index][0]+' · nDCG '+scores[index][1];
  }
  methods.forEach((button,i)=>button.onclick=()=>compare(i));
  if(scores.length){$('.comparison').hidden=false;compare(0)}

  function sculpture(container,hero){
  const canvas=container.querySelector('canvas');
  const layers=hero?28:5;
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true});
  if(!gl) return;
  const program=gl.createProgram();
  function attach(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
  }
  attach(gl.VERTEX_SHADER,`
    attribute vec3 point, normal;
    uniform vec2 scale;
    uniform float angle, height, tilt;
    varying vec3 N,P;
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    void main(){
      P=point; N=normal;
      P.xz=rot(angle)*P.xz; N.xz=rot(angle)*N.xz;
      P.y+=height;
      P.yz=rot(tilt)*P.yz; N.yz=rot(tilt)*N.yz;
      P.xy=rot(${hero?'-.68':'-.14'})*P.xy; N.xy=rot(${hero?'-.68':'-.14'})*N.xy;
      gl_Position=vec4(P.xy*scale+vec2(0.,.048),-P.z*.28,1.-P.z*.056);
    }`);
  attach(gl.FRAGMENT_SHADER,`
    precision highp float;
    varying vec3 N,P;
    uniform float active, height;
    float panel(float x,float edge,float width){
      return 1.-smoothstep(width,width+.045,abs(x-edge));
    }
    void main(){
      vec3 n=normalize(N);
      vec3 r=reflect(normalize(P-vec3(0,0,9)),n);
      float x=r.x+.23*P.x+.14*r.z;
      float y=r.y+.24*r.x+.16*P.y;
      float v=.14+.59*smoothstep(-.55,.36,y);
      v+=.46*panel(x,-.48,.26)+.36*panel(x,.69,.14);
      v*=1.-.92*panel(y,-.17,.13);
      v*=1.-.91*panel(x,.32,.12);
      v+=.75*panel(y,-.48,.035)+.43*panel(x,-.8,.016);
      v+=.35*smoothstep(.54,.98,-r.y);
      float top=smoothstep(.65,.96,n.y);
      float occlusion=1.-.48*top*(1.-step(.7,height));
      vec3 metal=mix(vec3(.036,.032,.025),vec3(.98,.965,.92),v)*occlusion;
      metal+=vec3(.0,.014,.037)*(1.-v);
      vec3 enamel=vec3(.38,.026,.012)+vec3(.52,.105,.055)*v+vec3(.37,.24,.19)*pow(max(0.,v-.63),2.);
      gl_FragColor=vec4(mix(metal,enamel,active),1.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const verts=[], indices=[];
  const count=hero?120:208, profile=hero?24:48;
  for(let i=0;i<=count;i++){
    const t=i*2*Math.PI/count;
    const x=Math.cos(t),z=Math.sin(t);
    const radius=.85/Math.pow(x**6+z**6,1/6);
    const length=Math.hypot(x**5,z**5);
    const nx=x**5/length,nz=z**5/length;
    for(let j=0;j<=profile;j++){
      const a=j*2*Math.PI/profile;
      const c=Math.cos(a),s=Math.sin(a);
      const k=1/Math.pow(c**4+s**4,.25);
      const u=(hero?.158:.244)*c*k;
      const normalLength=Math.hypot(c**3,2.12*s**3);
      const side=c**3/normalLength;
      verts.push(radius*x+u*nx,(hero?.024:.115)*s*k,radius*z+u*nz,nx*side,2.12*s**3/normalLength,nz*side);
      const p=i*(profile+1)+j,q=p+profile+1;
      if(i<count && j<profile) indices.push(p,q,q+1,p,q+1,p+1);
    }
  }
  function buffer(target,data){
    gl.bindBuffer(target,gl.createBuffer());
    gl.bufferData(target,data,gl.STATIC_DRAW);
  }
  buffer(gl.ARRAY_BUFFER,new Float32Array(verts));
  buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices));
  ['point','normal'].forEach((name,i)=>{
    const id=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(id);
    gl.vertexAttribPointer(id,3,gl.FLOAT,false,24,i*12);
  });
  const uniform=name=>gl.getUniformLocation(program,name);
  const angle=uniform('angle'),height=uniform('height'),active=uniform('active'),tilt=uniform('tilt');
  let time=0,last=0,frame=0,visible=true;

  const weights=Array(layers).fill(0);
  function draw(now){
    frame=0;
    const elapsed=last?Math.min(now-last,80):16;
    if(!reduced.matches) time+=elapsed*.001;
    last=now;
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const progress=reduced.matches?0:hero?Math.min(1,Math.max(0,scrollY/innerHeight)):position;
    gl.uniform1f(tilt,hero?.58+.15*Math.sin(time*.44)+progress*.7:.43+.045*Math.sin(.42*time)+progress*.09);
    for(let i=0;i<layers;i++){
      gl.uniform1f(height,hero?(13.5-i)*.061:(2-i)*(.39+.025*Math.sin(.62*time)));
      gl.uniform1f(angle,hero?time*.19+i*(.072+.032*Math.sin(time*.55))+progress*1.4:
        .54+time*.15+i*(.13+.08*Math.sin(time*.56))+progress*1.6);
      const target=hero?Number(i>=12&&i<=14):Number(i===highlighted);
      weights[i]=reduced.matches?target:target+(weights[i]-target)*Math.exp(-elapsed/44);
      gl.uniform1f(active,weights[i]);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    }
    if(!reduced.matches && visible) requestDraw();
  }
  const requestDraw=()=>{ if(!frame) frame=requestAnimationFrame(draw); };
  if(!hero)redraw=requestDraw;
  reduced.addEventListener('change',requestDraw);
  container.querySelector('img').hidden=true;
  canvas.hidden=false;
  requestDraw();
  new ResizeObserver(()=>{
    const ratio=Math.min(Math.max(devicePixelRatio,1.5),2);
    const w=canvas.width=Math.round(canvas.clientWidth*ratio);
    const h=canvas.height=Math.round(canvas.clientHeight*ratio);
    const size=hero?Math.min(w*.69,h*.62):Math.min(w*.65,h*.565);
    gl.viewport(0,0,w,h);
    gl.uniform2f(uniform('scale'),size/w,size/h);
    requestDraw();
  }).observe(canvas);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible) requestDraw();
  }).observe(canvas);
  }
  sculpture($('.press'),false);
  sculpture($('.sculpture'),true);
})();
