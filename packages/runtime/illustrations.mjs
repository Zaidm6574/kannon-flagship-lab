// Fixed, local media sets for the two optional experiences. Paths never come from HTML.
export function plateAssets(plate) {
  if (plate === 'landscape') return ['assets/house.svg','assets/room.svg','assets/dawn.svg'];
  if (plate === 'maritime') return ['assets/edition.svg','assets/ink.svg','assets/paper.svg'];
  return [];
}
function picture(name, alt, cls='') {
  const [w,h]=['room','house','paper','dawn'].includes(name)?[1672,941]:[1536,1024];
  return `<img class="${cls}" width="${w}" height="${h}" src="./assets/${name}.svg" alt="${alt}">`;
}
export function mark(plate){
  return plate==='maritime'
    ? `<svg viewBox="0 0 54 38" width="50" aria-hidden="true"><path d="M1 32h52M1 24h52M3 16h48M11 9h32M19 3h16" stroke="currentColor" stroke-width="5"/></svg>`
    : `<svg viewBox="0 0 42 44" width="42" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 36 21 4l17 32M5 26 21 13l16 13M3 39l18-16 18 16M21 4v38"/></svg>`;
}
export function illustration(plate){
  if(plate==='landscape')return picture('house','Glowing windows at the edge of a pine forest','exterior')+picture('room','Inside the glass-walled living room','interior');
  if(plate==='maritime')return picture('edition','A relief print of a cresting wave and a vermilion sun','stack');
  return '';
}
export function controls(plate, firstChapter, lastChapter){
  if(plate==='landscape')return `<a class="enter-room" href="#${firstChapter}" aria-label="Inspect the living room"><span>+</span><b>Living room · 73°F</b></a>
    <div class="scene-selector">
      <a href="#${firstChapter}" class="down">Explore the home ↓</a>
      <fieldset aria-label="House view"><label><input type="radio" name="look" checked>01 &nbsp; Exterior</label><label><input type="radio" name="look">02 &nbsp; Interior</label></fieldset>
    </div>`;
  if(plate==='maritime')return `<a class="inspect-print" href="#${lastChapter}" aria-label="Inspect print detail"><span>↗</span>Detail</a><div class="press-meta"><span>01 / 01 &nbsp; — &nbsp; Artist’s proof</span><span>24 × 16 IN &nbsp; + &nbsp; 300 GSM</span></div>`;
  return '';
}
const observations=[
  ['Window wall','76°F','The glass holds the last of the afternoon heat. Compare this spot with the center of the room.'],
  ['Ceiling supply','60°F','Cool air reaches the grille. Check how far the air travels before it drops.'],
  ['Reading chair','73°F','At seat height the air is three degrees cooler than it is beside the glass.']
];
function houseStudy(){
  return `<div class="room-study">
    ${picture('room','A lounge chair beside tall windows under a timber ceiling')}
    <fieldset><legend>Inspect the room</legend>${observations.map(([area,temp,copy],i)=>`<label class="spot"><input type="radio" name="spot" ${i?'':'checked'} aria-label="${area}, ${temp}" aria-describedby="finding-${i}"><span>0${i+1}</span></label><div class="finding" id="finding-${i}"><strong>${temp}</strong><b>${area}</b><p>${copy}</p></div>`).join('')}</fieldset>
  </div>`;
}
function readings(){
  return `<fieldset class="readings"><legend>Sample readings · Target 72°F</legend>${dial()}${[['Living room',73],['Bedroom',78],['Kitchen',75]].map(([room,value],i)=>`<label><input type="radio" name="room" aria-label="${room}, ${value} degrees Fahrenheit, ${value-72} above target" ${i?'':'checked'}>${room}</label><div class="temperature"><span>${value}°</span><small>+ ${value-72}°F above target</small></div>`).join('')}</fieldset>`;
}
// Demonstrate two ink passes by separating the red and black components of the proof.
function press(){
  const sheet=(plate,values)=>`<svg class="separation ${plate}" viewBox="0 0 1536 1024" aria-hidden="true"><defs><filter id="${plate}" color-interpolation-filters="sRGB"><feColorMatrix values="${values} 0 0 0 1 0"/></filter></defs><image width="1536" height="1024" href="./assets/edition.svg" filter="url(#${plate})"/></svg>`;
  return `<div class="print-table">
    <div class="proof-sheet" role="img" aria-label="Two-color registration study of the wave print">
      <div class="artwork">
      ${sheet('red-ink','0 0 0 0 1 -1.6 1.6 0 0 1.25 -1.6 1.6 0 0 1.2')}
      ${sheet('carbon','1.4 0 0 0 -.15 1.4 0 0 0 -.15 1.4 0 0 0 -.15')}
      </div>
    </div>
    <div class="register"><noscript>Enable JavaScript to move the red plate. You can still lift the black plate below.</noscript><label for="offset">Red plate · horizontal offset</label>
      <input type="range" disabled min="-60" max="60" value="-38" step="1" id="offset">
      <div class="ink-buttons"><label><input type="checkbox" checked id="black">Black plate</label><button type="button" disabled id="align">Align plates +</button></div>
      <p id="status" aria-live="polite"><span>Out of register</span><b>In register ✓</b></p>
    </div>
  </div>`;
}
export function feature(plate,index){
  if(plate==='landscape')return index===0 ? houseStudy() : index===1 ? currents() : index===2 ? readings() : sunrise();
  if(plate!=='maritime') return '';
  switch(index){
    case 0:return press();
    case 1:return picture('ink','A black rubber brayer loaded with vermilion ink','brayer');
    case 2:return pulls();
    case 3:return `<div class="edge">${picture('paper','A close look at the deckle of the cotton stock')}</div>`;
    case 4:return `<div class="magnify"><label><input type="checkbox">Magnify × 2</label><div>${picture('edition','Detail of the wave breaking across the paper')}</div></div>`;
    default:return '';
  }
}

// A field of streamlines starts at the ceiling supply and fans into the room.
function currents(){
  const paths = Array.from({length:44},(_,i)=>{
    const t=i/43;
    const d=`M${556+t*72} 65 C${580+t*140} ${140+130*t} ${70+350*t} ${180+250*t} ${128+355*t} ${415+42*t} S${700+310*t} ${380+80*t} ${960+100*t} ${300-250*t}`;
    return `<path d="${d}" opacity="${.32+.6*Math.sin(t*Math.PI)}"/>`;
  }).join('');
  return `<div class="flow-window" aria-hidden="true">${picture('room','Interior airflow study')}<svg viewBox="0 0 1000 562" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width=".85"><g>${paths}</g></svg></div>`;
}
function dial(){
  const ticks=Array.from({length:121},(_,i)=>`<path transform="rotate(${-135+i*2.25} 200 200)" d="M200 8v${i%5===0?22:10}" stroke-width="${i%5===0?2:1}"/>`).join('');
  return `<svg class="scale" viewBox="0 0 400 400" aria-hidden="true" stroke="currentColor" fill="none">${ticks}<circle cx="200" cy="200" r="156" stroke-opacity=".25"/><g class="pointer"><circle cx="200" cy="41" r="6" fill="currentColor"/><path d="M200 35V0" stroke-width="3"/></g></svg>`;
}
function sunrise(){
  return `<div class="daybreak" aria-hidden="true">${picture('house','Forest at dusk')}${picture('dawn','Morning light through the trees')}</div>`;
}
function pulls(){
  const layer=(id,matrix)=>`<svg class="impression ${id}" viewBox="0 0 1536 1024" aria-hidden="true"><defs><filter id="${id}" color-interpolation-filters="sRGB"><feColorMatrix values="${matrix} 0 0 0 1 0"/></filter></defs><image width="1536" height="1024" href="./assets/edition.svg" filter="url(#${id})"/></svg>`;
  return `<div class="pulls"><div class="transfer">${layer('sun-pass','0 0 0 0 1 -1.6 1.6 0 0 1.25 -1.6 1.6 0 0 1.2')}${layer('wave-pass','1.4 0 0 0 -.15 1.4 0 0 0 -.15 1.4 0 0 0 -.15')}</div></div>`;
}
