const $ = selector => document.querySelector(selector);
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const icon = name => '<i class="i-' + name + '" aria-hidden="true"></i>';
const panel = $('#panel');
const land = $('#land');
const player = $('#player');
const sprite = $('#sprite');
const canvas = $('#fx');
const ctx = canvas.getContext('2d');
const keys = new Set();
const stick = {x:0, y:0, pointer:null};
const pos = {x:.49, y:.93};
const storageKey = 'an-binh-v1';
const state = {
  money:250000, inventory:{}, memories:[], visited:[], holding:false, minutes:1200,
  sound:true, snow:true, wish:'', key:false, score:0, gift:false
};
try {
  Object.assign(state, JSON.parse(localStorage.getItem(storageKey)));
} catch { /* File viewers may disable local storage. Keep this session in memory. */ }

function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* Session only. */ }
}

function spot(label, symbol, action, x, y, ground) {
  return {label, symbol, action, x, y, ground};
}

const places = {
  village: {
    title:'Làng An Bình', horizon:.62, center:.39,
    pins:[
      spot('Chợ đêm','storefront','market',.165,.466,.78),
      spot('Nhà thờ','church','church',.375,.36,.625),
      spot('Khách sạn','bed','hotel',.875,.47,.79)
    ],
    lights:[[.668,.124],[.72,.43],[.62,.48],[.666,.56],[.683,.315],[.587,.62],[.786,.208],[.38,.42],[.169,.61]]
  },
  church: {
    title:'Nhà thờ', back:'village', indoors:true, horizon:.635, center:.5,
    pins:[
      spot('Thắp nến','flame','candle',.21,.44,.835),
      spot('Điều ước','hands-praying','wish',.5,.32,.64),
      spot('Thánh ca','music-notes','carol',.793,.45,.83)
    ],
    lights:[[.498,.304],[.317,.51],[.73,.495],[.017,.487]]
  },
  market: {
    title:'Chợ đêm', back:'village', horizon:.51, center:.51, person:['hoa',.312,.745,.287],
    pins:[
      spot('Cô Hoa','chat-circle-dots','seller',.275,.35,.76),
      spot('Cầu ngói','bridge','bridge',.533,.35,.57),
      spot('Quà Noel','gift','gifts',.83,.46,.8)
    ]
  },
  bridge: {
    title:'Cầu ngói', back:'market', horizon:.625, center:.57,
    pins:[
      spot('Nhà bác Bình','house','yard',.185,.46,.88),
      spot('Đồi tuyết','mountains','hill',.55,.395,.645),
      spot('Ngắm hồ','eye','view',.855,.47,.89)
    ]
  },
  hill: {
    title:'Đồi tuyết', back:'bridge', horizon:.725, center:.51,
    pins:[
      spot('Ghế gỗ','heart','bench',.17,.48,.82),
      spot('Ngắm tuyết','snowflake','view',.52,.38,.75),
      spot('Ném trúng đích','target','challenge',.803,.52,.79)
    ]
  },
  yard: {
    title:'Sân nhà bác Bình', back:'village', horizon:.68, center:.51, person:['binh',.636,.83,.335],
    pins:[
      spot('Vào nhà','door-open','home',.235,.42,.69),
      spot('Bác Bình','chat-circle-dots','neighbor',.626,.395,.81),
      spot('Bếp lửa','campfire','fire',.862,.503,.81)
    ],
    lights:[[.845,.66],[.87,.678],[.38,.415]]
  },
  home: {
    title:'Nhà ba gian', back:'yard', indoors:true, horizon:.647, center:.565,
    pins:[
      spot('Uống trà','coffee','tea',.175,.49,.807),
      spot('Ra sân','door-open','yard',.54,.36,.66),
      spot('Mở quà','gift','openGift',.88,.46,.817)
    ]
  },
  hotel: {
    title:'Khách sạn An Bình', back:'village', horizon:.73, center:.467,
    pins:[
      spot('Bảng giá','book-open','rates',.2,.45,.82),
      spot('Phòng đôi','key','desk',.455,.405,.738),
      spot('Cầu ngói','bridge','bridge',.855,.495,.773)
    ]
  },
  room: {
    title:'Phòng đôi', back:'hotel', indoors:true, horizon:.635, center:.41,
    pins:[
      spot('Hẹn hò','wine','dateNight',.158,.416,.78),
      spot('Ban công','eye','balcony',.438,.33,.66),
      spot('Riêng tư','lock-key','privateRoom',.824,.444,.844)
    ],
    lights:[[.15,.62],[.17,.59],[.7,.37]]
  }
};

let area = 'village';
let width, height, worldWidth, camera, groundLimit, playerHeight;
let target, activePin, quiet = false, moving = false, evening = false, kissing = false;
let stride = 0, lastFrame = 0, lastStep = -1, currentPose = '', currentArt = '';
let pins = [], noticeTimeout, sceneChange = false;
const footprints = [];
const flakes = Array.from({length:260}, () => ({
  x:Math.random(), y:Math.random(), size:Math.random() ** 2, phase:Math.random()*6.28
}));

function notify(message) {
  const el = $('#notice');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(noticeTimeout);
  noticeTimeout = setTimeout(() => el.classList.remove('show'), 2800);
}

function resize() {
  width = $('#game').clientWidth;
  height = $('#game').clientHeight;
  worldWidth = Math.max(width * 1.04, height * 1.51);
  land.style.width = worldWidth + 'px';
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';
  ctx.setTransform(ratio,0,0,ratio,0,0);
  groundLimit = width / height < .92 ? .81 : .935;
  camera = undefined;
  drawLand(1);
}

// The walkable lane narrows towards the vanishing point. Interior walls and
// the bridge have a narrower floor than the square.
function limits(depth) {
  const scene = places[area];
  const t = clamp((depth - scene.horizon) / (.94 - scene.horizon),0,1);
  let half = .085 + .37 * t;
  if (area === 'church') half = .065 + .19 * t;
  if (area === 'bridge') half = .063 + .314 * t;
  if (['hill','hotel','yard'].includes(area)) half = .334 + .116*t;
  const middle = scene.center + (.5 - scene.center) * t;
  return [middle - half, middle + half];
}

function walkPoint(x,y) {
  const depth = clamp(y, places[area].horizon, .948);
  const [left,right] = limits(depth);
  return {x:clamp(x,left,right), y:depth};
}

function screenY(depth) {
  const top = places[area].horizon;
  return top + (depth - top) * (groundLimit - top) / (.935 - top);
}

function beginWalk(point, pin) {
  if (sceneChange || panel.open) return;
  target = {...point,pin};
  if (!pin) {
    $('#destination').style.cssText = 'display:block;left:' + point.x*100 + '%;top:' + screenY(point.y)*100 + '%';
  }
}

function stopWalking() {
  target = null;
  moving = false;
  $('#destination').style.display = '';
}

function stopInput() {
  keys.clear();
  releaseStick();
  stopWalking();
}

function go(next) {
  if (sceneChange) return;
  if (next === 'room' && !state.key) return desk();
  closePanel();
  stopInput();
  endChallenge();
  if (next === area) return;
  sceneChange = true;
  $('#fade').classList.add('on');
  setTimeout(() => {
    enter(next);
    $('#fade').classList.remove('on');
    sceneChange = false;
  },250);
}

function enter(next) {
  area = next;
  evening = kissing = false;
  const scene = places[area];
  pos.x = area === 'village' ? .49 : .5;
  pos.y = .93;
  activePin = null;
  camera = undefined;
  footprints.length = 0;
  $('#scene').style.backgroundImage = 'url(' + picture(area) + ')';
  $('#title').textContent = scene.title;
  $('#temp').textContent = scene.indoors ? '20°C' : area === 'hill' ? '-5°C' : '-2°C';
  $('.weather i:last-of-type').className = scene.indoors ? 'i-flame' : 'i-snowflake';
  $('#back').hidden = !scene.back;
  if (scene.back) $('#back span').textContent = places[scene.back].title;
  $('#throw').classList.toggle('indoor',!!scene.indoors);
  $('#throw em').textContent = scene.indoors ? 'Ngắm cảnh' : 'Ném tuyết';
  $('#throw').title = scene.indoors ? 'Ngắm cảnh' : 'Ném tuyết (Phím cách)';
  $('#lights').replaceChildren();
  for (const [x,y] of scene.lights || []) {
    const light = document.createElement('b');
    light.style.cssText = 'left:' + x*100 + '%;top:' + y*100 + '%;animation-delay:-' + Math.random()*4 + 's';
    $('#lights').append(light);
  }
  const neighbor = $('#neighbor');
  neighbor.hidden = !scene.person;
  if (scene.person) {
    const [name,x,y,h] = scene.person;
    neighbor.classList.toggle('man',name === 'binh');
    neighbor.style.cssText = 'left:' + x*100 + '%;top:' + y*100 + '%;width:' + h*height/3 + 'px';
    neighbor.onclick = () => perform(name === 'binh' ? 'neighbor' : 'seller');
  }
  $('#pins').replaceChildren();
  pins = scene.pins.map(p => {
    const element = document.createElement('button');
    element.className = 'pin';
    element.innerHTML = icon(p.symbol) + p.label;
    const point = walkPoint(p.x, p.ground);
    element.onclick = () => beginWalk(point, p);
    $('#pins').append(element);
    return {...p,point,element};
  });
  if (!state.visited.includes(area)) state.visited.push(area);
  save();
  drawLand(1);
}

function pose(dx,dy) {
  let art = 'couple', frame = 0, columns = 1, rows = 1, ratio = 2/3, flip = false;
  const phase = Math.floor(stride*4)%4;
  if (evening) {
    art = 'date';
    columns = 3;
    frame = kissing ? 2 : moving && dy>0 ? 1 : 0;
  } else if (moving || state.holding) {
    art = 'walk';
    columns = 3;
    rows = 2;
    ratio = 1;
    if (!moving) frame = 0;
    else if (Math.abs(dx) > Math.abs(dy)*1.5) {
      frame = phase%2 ? 4 : 5;
      flip = dx < 0;
    } else if (dy > 0) frame = 3;
    else frame = [0,1,2,1][phase];
  }
  const key = [art,frame,flip].join();
  if (key !== currentPose) {
    currentPose = key;
    if (currentArt !== art) {
      sprite.style.backgroundImage = 'url(' + picture(art) + ')';
      currentArt = art;
    }
    sprite.style.backgroundSize = columns*100 + '% ' + rows*100 + '%';
    sprite.style.backgroundPosition = (frame%columns)*50 + '% ' + Math.floor(frame/columns)*100 + '%';
    sprite.style.scale = flip ? '-1 1' : '1';
    player.style.aspectRatio = ratio;
  }
  sprite.style.translate = moving ? '0 ' + (-Math.abs(Math.sin(stride*6.28))*1.3) + '%' : '0 0';
}

function drawLand(dt) {
  const scene = places[area];
  const depth = (pos.y - scene.horizon) / (.94 - scene.horizon);
  const zoom = 1 + (1-depth)*.12;
  const world = worldWidth * zoom;
  const focus = clamp(width/2 + (pos.x-.49)*width*.2 - pos.x*world, width-world, 0);
  camera = camera === undefined ? focus : camera + (focus-camera)*Math.min(1,dt*9);
  land.style.transformOrigin = '0 60%';
  land.style.transform = 'translateX(' + camera + 'px) scale(' + zoom + ')';
  playerHeight = Math.min(height*(.147 + .258*depth), width*.67);
  player.style.height = playerHeight + 'px';
  player.style.left = pos.x*100 + '%';
  player.style.top = screenY(pos.y)*100 + '%';
  player.style.zIndex = scene.person && pos.y < scene.person[2] ? 0 : 1;
  for (const [index,pin] of pins.entries()) {
    const margin = pin.element.offsetWidth / 2 + 10;
    const realX = pin.x*world + camera;
    let y = (.6+(pin.y-.6)*zoom)*height;
    let x = clamp(realX,margin,width-margin);
    if (width < 670) {
      // Keep the three travel controls reachable when the camera crops the panorama.
      x = clamp((index+.5)*width/3,margin,width-margin);
      y = height * (index === 1 ? .33 : .474);
    }
    pin.element.style.left = x + 'px';
    pin.element.style.top = y + 'px';
  }
}

function move(dt) {
  const speed = target ? .43 : .25;
  let dx = stick.x + Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'));
  let dy = stick.y + Number(keys.has('s') || keys.has('arrowdown')) - Number(keys.has('w') || keys.has('arrowup'));
  let arrival;
  if (dx || dy) stopWalking();
  if (target) {
    dx = target.x - pos.x;
    dy = target.y - pos.y;
    const distance = Math.hypot(dx,dy);
    if (distance <= speed*dt) {
      pos.x = target.x;
      pos.y = target.y;
      arrival = target.pin;
      stopWalking();
      dx = dy = 0;
    } else {
      dx /= distance;
      dy /= distance;
    }
  }
  const factor = speed*dt / Math.max(1,Math.hypot(dx,dy));
  const next = walkPoint(pos.x + dx*factor, pos.y + dy*factor);
  moving = Math.hypot(next.x-pos.x,next.y-pos.y) > .00001;
  if (moving) {
    pos.x = next.x;
    pos.y = next.y;
    kissing = false;
    stride += dt*1.85;
    const step = Math.floor(stride*2);
    if (step !== lastStep) {
      lastStep = step;
      footstep();
      if (!places[area].indoors) footprints.push({x:pos.x,y:screenY(pos.y),life:3,side:step%2});
    }
  }
  pose(dx,dy);
  const near = pins.find(p => Math.hypot(p.point.x-pos.x,p.point.y-pos.y) < .064);
  if (near !== activePin) {
    activePin = near;
    $('#prompt').hidden = !near;
    if (near) $('#prompt button').textContent = 'E · ' + near.label;
  }
  if (arrival) perform(arrival.action);
}

function animate(time) {
  const dt = Math.min(.05, (time-lastFrame)/1000);
  lastFrame = time;
  if (!panel.open && !sceneChange) {
    if (!quiet && !round) move(dt);
    drawLand(dt);
  }
  ctx.clearRect(0,0,width,height);
  drawWeather(time,dt);
  drawSnowballs(time,dt);
  requestAnimationFrame(animate);
}

function drawWeather(time,dt) {
  if (places[area].indoors) return;
  const zoom = 1 + (1 - (pos.y-places[area].horizon)/(.94-places[area].horizon))*.12;
  for (const mark of footprints) {
    mark.life -= dt;
    for (const side of [-1,1]) {
      ctx.beginPath();
      const x = camera + mark.x*worldWidth*zoom + (side*.13+(mark.side-.5)*.055)*playerHeight;
      const y = height*(.6+(mark.y-.6)*zoom);
      ctx.ellipse(x,y,playerHeight*.018,playerHeight*.009,.2*side,0,2*Math.PI);
      ctx.fillStyle = 'rgba(20,44,85,' + Math.max(0,mark.life*.09) + ')';
      ctx.fill();
    }
  }
  while (footprints.length && footprints[0].life<=0) footprints.shift();
  if (!state.snow) return;
  const count = Math.min(flakes.length, Math.ceil(width*height/4900));
  for (let i=0;i<count;i++) {
    const f = flakes[i];
    f.y = (f.y + dt*(.026 + .096*f.size))%1;
    f.x = (f.x + 1 + dt*(Math.sin(time*.0006 + f.phase)*.018 - .009))%1;
    ctx.fillStyle = 'rgba(247,252,255,' + (.38 + .42*Math.sin(f.phase+time*.001)**2) + ')';
    ctx.beginPath();
    ctx.arc(f.x*width,f.y*height,.65+f.size*2.2,0,Math.PI*2);
    ctx.fill();
  }
}

function updateStick(event) {
  const rect = $('#stick').getBoundingClientRect();
  const radius = rect.width/2;
  const dx = event.clientX - rect.x - radius;
  const dy = event.clientY - rect.y - radius;
  const scale = Math.max(radius*.56,Math.hypot(dx,dy));
  stick.x = dx/scale;
  stick.y = dy/scale;
  $('#knob').style.transform = 'translate(' + stick.x*59 + '%,' + stick.y*59 + '%)';
}

function releaseStick() {
  stick.pointer = null;
  stick.x = stick.y = 0;
  $('#knob').style.transform = '';
}

$('#stick').onpointerdown = event => {
  stick.pointer = event.pointerId;
  $('#stick').setPointerCapture(stick.pointer);
  updateStick(event);
};
$('#stick').onpointermove = event => {
  if (stick.pointer === event.pointerId) updateStick(event);
};
$('#stick').onlostpointercapture = releaseStick;
$('#prompt button').onclick = () => activePin && perform(activePin.action);
$('#back').onclick = () => go(places[area].back);
land.onclick = event => {
  if (round) return shoot(event.clientX,event.clientY);
  if (quiet || sceneChange || event.target === $('#neighbor')) return;
  const rect = land.getBoundingClientRect();
  const x = (event.clientX-rect.left)/rect.width;
  const y = (event.clientY-rect.top)/rect.height;
  const scene = places[area];
  if (area === 'village' && x>.57 && x<.766 && y>.12 && y<.7) return perform('tree');
  if (y<scene.horizon+.07) {
    const pin = pins.find(p => Math.abs(x-p.x)<.105 && y>p.y-.17);
    if (pin) return beginWalk(pin.point,pin);
  }
  const depth = scene.horizon + (y-scene.horizon)*(.935-scene.horizon)/(groundLimit-scene.horizon);
  beginWalk(walkPoint(x,depth));
};
window.addEventListener('resize',resize);
window.addEventListener('blur',stopInput);
window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
window.addEventListener('keydown', event => {
  if (panel.open || sceneChange || event.ctrlKey || event.altKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  if (round) {
    if (key === 'escape') endChallenge();
    return;
  }
  if (quiet) {
    if (key === 'escape') setQuiet(false);
    return;
  }
  if (['w','s','a','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)) {
    event.preventDefault();
    keys.add(key);
    return;
  }
  if (event.repeat) return;
  const shortcuts = {m:'map',b:'bag',h:'hold',l:'heart',t:'talk',' ':'throw',escape:'settings'};
  if (shortcuts[key]) {
    event.preventDefault();
    $('#' + shortcuts[key]).click();
  }
  if (key === 'e' && activePin) perform(activePin.action);
});
