const body = $('#body');
const money = value => value.toLocaleString('vi-VN') + ' ₫';
const memories = {
  light:'Thắp một ngọn nến trong nhà thờ',
  wish:'Gửi điều ước đêm Noel',
  tea:'Uống trà ở nhà ba gian',
  warm:'Sưởi ấm bên bếp lửa',
  gift:'Tặng Lan một món quà',
  snow:'Ném trúng đích trên đồi tuyết',
  dance:'Khiêu vũ dưới ánh nến',
  kiss:'Nụ hôn Giáng sinh'
};
const goods = {
  corn:{title:'Ngô nướng', icon:'flame', price:10000, use:'Bẻ đôi bắp ngô còn nóng, Minh đưa Lan nửa nhiều hạt hơn.'},
  tea:{title:'Trà gừng',icon:'coffee',price:15000,use:'Lan ôm cốc trà trong lòng bàn tay. Mùi gừng cay thơm giữa đêm đông.'},
  cake:{title:'Bánh gừng',icon:'cookie',price:20000,use:'Hai đứa chia nhau chiếc bánh giòn thơm mùi quế.'},
  rose:{title:'Hoa hồng',icon:'flower-tulip',price:30000,use:'Lan cài bông hồng lên tóc. “Đẹp không anh?”'},
  star:{title:'Đèn ông sao',icon:'star-four',price:40000,use:'“Đèn giống hệt chiếc bố làm cho em hồi bé!” Lan nâng ngôi sao lên ngắm.'}
};

function refresh() {
  $('#balance').textContent = money(state.money);
  $('#hold').classList.toggle('active',state.holding);
  $('#hold em').textContent = state.holding ? 'Buông tay' : 'Nắm tay';
  $('#hold').setAttribute('aria-pressed',state.holding);
  $('#sound').innerHTML = icon(state.sound ? 'speaker-high' : 'speaker-slash');
  $('#sound').setAttribute('aria-pressed',state.sound);
  const t = Math.floor(state.minutes);
  $('time').textContent = String(Math.floor(t/60)%24).padStart(2,'0') + ':' + String(t%60).padStart(2,'0');
  save();
}

function remember(key) {
  if (!state.memories.includes(key)) state.memories.push(key);
  save();
}

function closePanel() {
  if (panel.open) panel.close();
}

function show(title, message='', portrait='') {
  stopInput();
  $('#notice').classList.remove('show');
  panel.className = '';
  body.replaceChildren();
  if (portrait) {
    const face = document.createElement('div');
    face.className = 'face ' + portrait;
    body.append(face);
  }
  const heading = document.createElement('h2');
  heading.id = 'heading';
  heading.textContent = title;
  body.append(heading);
  if (message) paragraph(message);
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}

function paragraph(text) {
  const p = document.createElement('p');
  p.textContent = text;
  body.append(p);
  return p;
}

function choice(label, symbol, action, hint='', primary=false) {
  const button = document.createElement('button');
  button.className = 'choice' + (primary ? ' primary' : '');
  button.innerHTML = icon(symbol) + label + '<small></small>';
  button.querySelector('small').textContent = hint;
  button.onclick = () => {
    tone(740,.1,.027);
    action(button);
  };
  body.append(button);
  return button;
}

function finish(message) {
  closePanel();
  refresh();
  notify(message);
}

$('#close').onclick = closePanel;
panel.addEventListener('click', event => {
  if (event.target !== panel) return;
  const r = panel.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closePanel();
});

function map() {
  show('Bản đồ An Bình');
  panel.className = 'wide';
  const grid = document.createElement('div');
  grid.className = 'grid';
  for (const [id,place] of Object.entries(places)) {
    const button = document.createElement('button');
    button.style.backgroundImage = 'url(' + picture(id) + ')';
    button.innerHTML = '<span>' + place.title + '</span>';
    if (id === area) button.className = 'here';
    button.onclick = () => go(id);
    grid.append(button);
  }
  body.append(grid);
}

function journal() {
  show('Nhật ký Giáng sinh','Minh, 28 tuổi  ·  Lan, 27 tuổi');
  paragraph(state.visited.length + '/9 nơi đã ghé  ·  ' + state.memories.length + '/8 kỷ niệm');
  for (const [key,text] of Object.entries(memories)) {
    const row = document.createElement('div');
    const done = state.memories.includes(key);
    row.className = done ? 'stamp done' : 'stamp';
    row.innerHTML = icon(done ? 'check-circle' : 'star-four') + text;
    body.append(row);
  }
  if (state.wish) paragraph('“' + state.wish + '”');
  if (state.score) paragraph('Kỷ lục ném tuyết · ' + state.score + ' điểm');
  choice('Mở bản đồ','map-trifold',map);
}

function settings() {
  show('Cài đặt');
  if (!packaged && location.protocol !== 'file:') choice('Tải bản offline','download-simple',downloadGame,'1 tệp HTML',true);
  choice('Cách chơi','question',help);
  choice('Nhật ký Giáng sinh','book-bookmark',journal,state.memories.length + ' / 8');
  choice('Âm thanh','music-notes',() => {toggleSound(); settings()},state.sound ? 'Bật' : 'Tắt');
  choice('Tuyết rơi','snowflake',() => {
    state.snow = !state.snow;
    save();
    settings();
  },state.snow ? 'Bật' : 'Tắt');
  choice('Ngắm cảnh','eye',() => setQuiet(true),'Ẩn điều khiển');
  if (document.fullscreenEnabled) {
    choice(document.fullscreenElement ? 'Thu nhỏ' : 'Toàn màn hình','arrows-out',async () => {
      closePanel();
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch { notify('Trình duyệt chưa hỗ trợ toàn màn hình'); }
    });
  }
}

function help() {
  show('Cách chơi');
  paragraph('Chạm mặt đường, kéo cần bên trái hoặc dùng WASD / phím mũi tên để đi. Chọn biển tên để đến gần và tương tác. Khi ở cạnh một địa điểm, nhấn E.');
  paragraph('M mở bản đồ đi nhanh, B mở túi. Chạm ảnh Minh để xem nhật ký. Trò chuyện (T), nắm tay (H), bày tỏ tình cảm (L) và ném tuyết (phím cách).');
  paragraph('Ghé chợ mua quà, bán lại đồ cho cô Hoa hoặc lên đồi thi ném tuyết để kiếm tiền. Chìa khóa phòng đôi dùng được suốt chuyến đi.');
  paragraph('Tiến độ được lưu trên trình duyệt nếu thiết bị cho phép. Bản tải về bắt đầu một chuyến đi mới.');
  choice('Quay lại','arrow-left',settings);
}

function setQuiet(enable) {
  closePanel();
  stopInput();
  quiet = enable;
  $('#game').classList.toggle('quiet',enable);
  $('#restore').hidden = !enable;
}

$('#restore').onclick = () => setQuiet(false);

function inventory(sell=false) {
  show(sell ? 'Bán cho cô Hoa' : 'Túi đồ',money(state.money));
  const owned = Object.keys(goods).filter(id => state.inventory[id] > 0);
  if (!owned.length) paragraph(sell ? 'Cháu chưa có món nào để bán.' : 'Hãy ghé chợ đêm chọn quà và món ngon cho hai người.');
  for (const id of owned) {
    const item = goods[id];
    const price = item.price*.8;
    choice(item.title + ' × ' + state.inventory[id],item.icon,() => {
      if (!sell) return useItem(id);
      state.inventory[id]--;
      state.money += price;
      refresh();
      inventory(true);
    },sell ? '+ ' + money(price) : 'Chọn');
  }
  if (!sell && state.key) choice('Chìa khóa phòng đôi','key',() => go('room'),'Vào phòng');
  if (sell) choice('Trở lại quầy','arrow-left',seller);
  else choice('Đến chợ đêm','storefront',() => area==='market' ? seller() : go('market'));
}

function useItem(id) {
  const item = goods[id];
  show(item.title);
  choice(['rose','star'].includes(id) ? 'Tặng Lan' : 'Dùng cùng Lan',item.icon,() => {
    state.inventory[id]--;
    remember('gift');
    refresh();
    show('Lan',item.use,'lan');
    choice('Tiếp tục dạo chơi','heart',closePanel);
  });
  choice('Cất vào túi','backpack',() => inventory());
}

function shop(gifts=false,feedback='') {
  show(gifts ? 'Quầy quà Noel' : 'Quán cô Hoa',feedback || '“Lạnh lắm, hai đứa chọn gì nào?”','hoa');
  const items = gifts ? ['rose','star','cake'] : ['corn','tea','cake'];
  for (const id of items) {
    const item = goods[id];
    choice(item.title,item.icon,() => {
      if (state.money < item.price) return shop(gifts,'Chưa đủ tiền. Thử thi ném tuyết trên đồi nhé!');
      state.money -= item.price;
      state.inventory[id] = (state.inventory[id] || 0)+1;
      refresh();
      shop(gifts,'Đã cất ' + item.title.toLowerCase() + ' vào túi. Còn ' + money(state.money));
    },money(item.price));
  }
  choice('Mở túi đồ','backpack',() => inventory());
  choice('Bán đồ','coins',() => inventory(true));
}

function seller() {
  show('Cô Hoa','“Hai đứa đi lễ về đấy à? Cô vừa quạt xong mẻ ngô nếp, ăn lúc còn nóng mới dẻo.”','hoa');
  choice('Xem món nóng','coffee',() => shop());
  choice('Chọn quà','gift',() => shop(true));
  choice('Bán đồ','coins',() => inventory(true));
  choice('Cô chỉ đường cho cháu với','chat-circle-dots',() => {
    show('Cô Hoa','“Qua cầu ngói là tới đồi. Nhớ qua sân bác Bình ngồi bếp lửa, bác ấy vẫn hay kể chuyện làng mình.”','hoa');
    choice('Đi tới cầu ngói','bridge',() => go('bridge'));
    choice('Ghé sân nhà bác Bình','house',() => go('yard'));
  });
}

function neighbor() {
  show('Bác Bình','“Lại sưởi cho ấm đã, hai đứa! Hôm nay các nhà trong xóm cùng chăng đèn từ gốc đa ra tận nhà thờ.”','binh');
  choice('Ngày trước đón Noel thế nào ạ?','chat-dots',() => {
    show('Bác Bình','“Hồi ấy bác chẻ tre vót nan, bọn trong xóm dán giấy bóng kính làm sao. Đợi chuông ngân là rủ nhau cầm đèn đi dọc bờ ao.”','binh');
    choice('Vào nhà uống trà','coffee',() => go('home'));
  });
  choice('Ngồi bên bếp lửa','campfire',fire);
  choice('Cháu xin phép vào nhà','house',() => go('home'));
}

function fire() {
  remember('warm');
  show('Bếp lửa đêm đông','“Khoai mật chín rồi đây. Hai đứa cầm lấy, nhớ đổi tay cho đỡ nóng!”','binh');
  choice('Chia khoai với Lan','heart',() => finish('Khoai nướng thơm lừng, tay hai đứa ấm dần lên.'));
  choice('Hỏi chuyện bác Bình','chat-circle-dots',neighbor);
}

function talk() {
  const words = {
    village:'Anh nhìn ngôi sao trên ngọn thông kìa! Ngày nhỏ em cứ tưởng cả làng gom hết đom đóm để thắp sáng nó đấy.',
    market:'Em nhận ra mùi ngô nướng của cô Hoa từ đầu chợ rồi. Mình mua một bắp ăn chung đi anh.',
    church:'Em thích nhất lúc mọi người hát cùng nhau. Anh có điều gì muốn ước không?',
    bridge:'Hồi nhỏ, cứ đến giữa cầu là em lại dừng đếm bóng đèn lồng dưới nước. Anh đếm cùng em nhé?',
    yard:'Mùi khói bếp đượm vào áo rồi. Lâu lắm em mới thấy nhớ căn bếp nhà mình đến thế.',
    home:'Hồi còn bé, cứ đến nhà bác Bình là em lại tìm hộp mứt gừng trên bàn. Vẫn cái hộp ấy, anh xem!',
    hill:'Trên này nhìn thấy cả thung lũng. Anh có muốn thi ném tuyết với em không?',
    hotel:'Có căn phòng nhìn ra tháp chuông kìa. Mình ở lại nghe chuông đêm nay nhé?',
    room:'Cuối cùng cũng có một tối chỉ hai đứa mình. Em muốn nhảy với anh một bản thật chậm.'
  };
  show('Lan','“' + words[area] + '”','lan');
  const localAction = {market:seller,church:wish,hill:challenge,yard:neighbor,room:dateNight,hotel:desk};
  if (localAction[area]) {
    const reply = {market:'Ghé quán cô Hoa',church:'Viết điều ước',hill:'Thi ném tuyết',yard:'Gặp bác Bình',room:'Mời Lan khiêu vũ',hotel:'Hỏi phòng đôi'};
    choice(reply[area],'chat-dots',localAction[area]);
  }
  choice('Em muốn đi đâu tiếp?','map-trifold',() => {
    const next = ['bridge','hill','yard','church','market','hotel'].find(id => !state.visited.includes(id)) || (area === 'hill' ? 'village' : 'hill');
    show('Lan','“Mình đến ' + places[next].title.toLowerCase() + ' nhé? Đi cùng anh thì xa một tí cũng được.”','lan');
    choice('Đi cùng nhau','person-simple-walk',() => go(next));
    choice('Ở đây thêm chút nữa','heart',closePanel);
  });
  choice('Anh thích được ở bên em','heart',() => {
    show('Lan','“Em cũng vậy. Năm sau, dù ở đâu, mình lại cùng đón Giáng sinh nhé!”','lan');
    choice('Anh hứa','hand-heart',() => moment(0));
    choice('Ôm Lan','heart',() => moment(1));
  });
  choice('Tặng quà cho Lan','gift',() => inventory());
}

function moment(index) {
  const titles = ['Tay trong tay','Một vòng ôm','Nụ hôn Giáng sinh','Điệu nhảy của hai ta'];
  const lines = ['“Tay anh ấm thật. Cứ nắm thế này nhé!”','Lan tựa đầu vào vai Minh. Cả hai mỉm cười, lặng nghe nhịp tim nhau.','Lan gật đầu, khẽ nghiêng mặt. Hai người trao nhau một nụ hôn.','Lan trong chiếc váy lụa đỏ, Minh dìu cô xoay nhẹ theo tiếng nhạc.'];
  if (index === 0) state.holding = true;
  if (index === 2) remember('kiss');
  if (index === 3) {
    remember('dance');
    evening = true;
    state.holding = true;
    playChime();
  }
  refresh();
  show(titles[index], lines[index]);
  const art = document.createElement('div');
  art.className = 'story';
  art.style.backgroundPosition = (index%2)*100 + '% ' + Math.floor(index/2)*100 + '%';
  body.prepend(art);
  choice(index === 3 ? 'Ở bên nhau' : 'Tiếp tục','heart',closePanel,'',true);
  if (index===1) choice('Hôn Lan','hand-heart',kiss);
}

function kiss() {
  if (!evening) return moment(2);
  kissing = true;
  remember('kiss');
  finish('Lan vòng tay qua vai Minh và trao anh một nụ hôn.');
}

function affection() {
  show('Minh & Lan','“Ở gần anh thêm chút nữa nhé.”','lan');
  choice(state.holding ? 'Buông tay' : 'Nắm tay','hand-heart',hold);
  choice('Ôm Lan','heart',() => moment(1));
  choice('Hôn Lan','heart',kiss);
  if (area === 'room') choice('Một tối riêng tư','lock-key',privateRoom,'18+');
  choice('Tặng quà','gift',() => inventory());
}

function hold() {
  if (!state.holding) return moment(0);
  state.holding = false;
  kissing = false;
  finish('Hai người buông tay, sóng bước bên nhau.');
}

function desk() {
  if (state.key) return go('room');
  show('Phòng đôi','Một giường lớn, lò sưởi và ban công nhìn về phía nhà thờ. Giá trọn đêm 150.000 ₫. Bạn có ' + money(state.money) + '.');
  if (state.money >= 150000) {
    choice('Nhận phòng','key',() => {
      if (!state.key) state.money -= 150000;
      state.key = true;
      refresh();
      go('room');
    },'150.000 ₫',true);
  } else {
    paragraph('Bạn có thể kiếm thêm tiền bằng cách thi ném tuyết trên đồi.');
    choice('Đến đồi tuyết','mountains',() => go('hill'));
  }
  choice('Để sau','arrow-left',closePanel);
}

function dateNight() {
  show('Hẹn hò bên lò sưởi','“Để em thay chiếc váy lụa đỏ nhé. Anh còn nhớ điệu nhảy đầu tiên của chúng mình không?”','lan');
  choice('Thay đồ và khiêu vũ','music-notes',() => moment(3));
  choice('Đến bên cửa sổ','moon-stars',balcony);
  if (evening) choice('Mặc lại áo khoác','backpack',() => {
    kissing = evening = false;
    closePanel();
  });
}

function privateRoom() {
  show('Khoảnh khắc riêng tư · 18+','Lan khép rèm, chạm nhẹ vào tay Minh. “Em muốn ở bên anh tối nay. Anh cũng muốn thế chứ?”','lan');
  choice('Tôi đủ 18 tuổi và muốn tiếp tục','heart',() => {
    evening = true;
    state.holding = true;
    show('Dưới ánh nến','Minh khóa cửa. Lan thay chiếc váy lụa đỏ rồi kéo anh lại gần. Tiếng chuông xa dần, căn phòng chỉ còn ánh lửa.');
    choice('Trao nhau một nụ hôn','heart',kiss);
    choice('Khiêu vũ cùng Lan','music-notes',() => moment(3));
    choice('Tắt đèn, ở bên nhau','moon-stars',() => {
      closePanel();
      kissing = true;
      state.minutes = (state.minutes + 60)%1440;
      remember('kiss');
      refresh();
      sceneChange = true;
      $('#fade').classList.add('on');
      setTimeout(() => {
        $('#fade').classList.remove('on');
        sceneChange = false;
        notify('Một giờ sau · Lan khẽ nói “Giáng sinh an lành, anh nhé.”');
      },2600);
    });
  });
  choice('Để lúc khác','arrow-left',closePanel);
}

function balcony() {
  show('Ngoài ban công','Từ cửa sổ, tháp chuông nhà thờ hiện lên sau màn tuyết. Lan kéo vạt áo quanh vai.');
  choice('Ngắm cảnh','eye',() => setQuiet(true));
  choice('Xuống sân khách sạn','door-open',() => go('hotel'));
}

function wish() {
  show('Điều ước đêm Noel','Viết một lời ước để giữ trong nhật ký của Minh.');
  const input = document.createElement('input');
  input.placeholder = 'Mong cho…';
  input.maxLength = 150;
  input.value = state.wish;
  body.append(input);
  const submit = choice('Lưu điều ước','hands-praying',() => {
    if (!input.value.trim()) return input.focus();
    state.wish = input.value.trim();
    remember('wish');
    playChime();
    finish('Điều ước đã được ghi vào nhật ký.');
  });
  input.onkeydown = event => { if (event.key === 'Enter' && !event.isComposing) submit.click(); };
  input.focus();
}

function perform(action) {
  if (Object.hasOwn(places,action)) return go(action);
  const interactions = {
    seller,desk,fire,neighbor,balcony,privateRoom,dateNight,wish,challenge,
    gifts:() => shop(true),
    rates:desk,
    view:() => setQuiet(true),
    bench:() => moment(1),
    candle:() => {
      remember('light');
      playChime();
      show('Ngọn nến bình an','Minh châm lửa, Lan che gió bằng hai bàn tay. Ngọn nến nhỏ bừng sáng giữa hàng trăm ánh nến.');
      choice('Viết điều ước','pencil-line',wish);
      choice('Lặng ngắm','eye',() => setQuiet(true));
    },
    carol:() => {
      state.sound = true;
      refresh();
      playChime();
      finish('Tiếng chuông hòa cùng giai điệu Đêm Thánh Vô Cùng.');
    },
    tea:() => {
      remember('tea');
      show('Ấm trà mạn','Bác Bình rót trà vào chén sứ, đẩy đĩa mứt gừng về phía hai đứa. “Nhấp một ngụm xem, trà Thái Nguyên đấy!”','binh');
      choice('Cảm ơn bác','coffee',() => finish('Vị chát đầu lưỡi nhường chỗ cho chút ngọt dịu.'));
    },
    openGift:() => {
      if (state.gift) return finish('Bạn đã mở gói quà của bác Bình.');
      state.gift = true;
      state.inventory.star = (state.inventory.star || 0)+1;
      finish('Quà bác Bình tặng · Đèn ông sao đã vào túi đồ.');
    },
    tree:() => {
      show('Dưới cây thông','“Từ đây nhìn rõ cả đèn trên tháp chuông. Mình đứng đây một lát nhé?”','lan');
      choice('Ngắm tuyết rơi','snowflake',() => setQuiet(true));
      choice('Nắm tay Lan','hand-heart',() => moment(0));
      choice('Đến nhà bác Bình','house',() => go('yard'));
    }
  };
  interactions[action]();
}

$('#settings').onclick = settings;
$('#map').onclick = map;
$('#profile').onclick = journal;
$('#bag').onclick = () => inventory();
$('#talk').onclick = talk;
$('#heart').onclick = affection;
$('#hold').onclick = hold;
$('#sound').onclick = toggleSound;


// Web Audio keeps the bell melody and footsteps available offline.
let audio, master, noteIndex = 0, nextNote = 0, nextClock = 0;
const tune = [67,69,67,64,0,67,69,67,64,0,74,74,71,0,72,72,67,0,69,69,72,71,69,67,69,67,64,0,0];

function startAudio() {
  if (!state.sound || !window.AudioContext) return;
  if (!audio) {
    audio = new AudioContext();
    master = audio.createGain();
    master.connect(audio.destination);
  }
  if (audio.state === 'suspended') audio.resume();
}

function tone(frequency,length,gain,delay=0) {
  if (!audio || !state.sound) return;
  const start = audio.currentTime + delay;
  const oscillator = audio.createOscillator();
  const env = audio.createGain();
  oscillator.frequency.value = frequency;
  env.gain.setValueAtTime(.0001,start);
  env.gain.exponentialRampToValueAtTime(gain,start + .017);
  env.gain.exponentialRampToValueAtTime(.0001,start + length);
  oscillator.connect(env);
  env.connect(master);
  oscillator.start(start);
  oscillator.stop(start+length);
}

function toggleSound() {
  state.sound = !state.sound;
  startAudio();
  if (master) master.gain.value = state.sound ? 1 : 0;
  if (state.sound) playChime();
  refresh();
}

function playChime() {
  startAudio();
  if (master) master.gain.value = 1;
  [523,659,784,1047].forEach((hz,i) => tone(hz,2,.07,i*.18));
  noteIndex = 0;
  nextNote = performance.now()+1800;
}

function footstep() {
  tone(100 + Math.random()*60,.116,.035);
}

document.addEventListener('pointerdown',startAudio);
document.addEventListener('keydown',startAudio);
setInterval(() => {
  if (document.hidden) return;
  const now = performance.now();
  if (now > nextClock && !panel.open) {
    if (nextClock) {
      state.minutes = (state.minutes+1)%1440;
      if (state.minutes === 0) {
        playChime();
        notify('Chuông ngân mừng Giáng sinh!');
      }
      refresh();
    }
    nextClock = now+18000;
  }
  if (!audio || !state.sound || now < nextNote) return;
  const note = tune[noteIndex];
  if (note) {
    const hz = 440 * 2**((note-69)/12);
    tone(hz,2.8,.036);
    tone(hz*2,1.5,.012);
    if (noteIndex%2===0) tone(hz/2,3.5,.023);
  }
  noteIndex = (noteIndex+1)%tune.length;
  nextNote = now + (noteIndex===0 ? 13000 : 650);
},100);

const snowballs = [], bursts = [];
let round;

function challenge() {
  show('Ném tuyết trúng đích','Chạm vào vòng tròn vàng khi nó di chuyển. Bạn có 20 giây. Mỗi lần trúng đích nhận 10.000 ₫.');
  if (state.score) paragraph('Kỷ lục · ' + state.score);
  choice('Bắt đầu','target',() => {
    closePanel();
    stopInput();
    setQuiet(true);
    round = {start:performance.now(),score:0,last:0,x:width/2,y:height*.4};
    $('#restore').hidden = true;
    $('#back').hidden = false;
    $('#game').classList.add('playing');
    $('#back span').textContent = 'Kết thúc';
    $('#back').onclick = endChallenge;
  });
}

function endChallenge() {
  if (!round) return;
  const score = round.score;
  round = null;
  $('#game').classList.remove('playing');
  setQuiet(false);
  $('#back span').textContent = places[places[area].back].title;
  $('#back').onclick = () => go(places[area].back);
  show('Kết quả',score + ' lần trúng đích · Nhận ' + money(score*10000) + '.');
  choice('Chơi lại','target',challenge);
  choice('Tiếp tục dạo chơi','person-simple-walk',closePanel);
}

function shoot(x,y) {
  const now = performance.now();
  if (round && now-round.last<350) return;
  const r = player.getBoundingClientRect();
  snowballs.push({start:now,sx:r.left+r.width*.33,sy:r.top+r.height*.45,x,y});
  tone(420,.13,.041);
  if (round) {
    round.last = now;
    if (Math.hypot(x-round.x,y-round.y) < 37) {
      round.score++;
      state.money += 10000;
      state.score = Math.max(state.score, round.score);
      remember('snow');
      refresh();
      tone(1050,.4,.05,.2);
    }
  }
}

function drawSnowballs(time,dt) {
  if (round) {
    const elapsed = (time-round.start)/1000;
    round.x = width*(.5+.32*Math.sin(elapsed*1.73));
    round.y = height*(.44+.132*Math.sin(elapsed*2.84));
    ctx.save();
    ctx.fillStyle = '#0b1a32cb';
    ctx.beginPath();
    ctx.arc(round.x,round.y,36,0,Math.PI*2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffe18b';
    for (const radius of [9,22,36]) {
      ctx.beginPath();
      ctx.arc(round.x,round.y,radius,0,Math.PI*2);
      ctx.stroke();
    }
    ctx.fillRect(width/2-94,18,188,43);
    ctx.fillStyle = '#fff';
    ctx.font = '16px Be';
    ctx.textAlign = 'center';
    ctx.fillText(Math.ceil(20-elapsed) + ' giây   ·   ' + round.score + ' điểm',width/2,46);
    ctx.restore();
    if (elapsed>=20) endChallenge();
  }
  for (let i=snowballs.length-1; i>=0; i--) {
    const b = snowballs[i];
    const t = clamp((time-b.start)/540,0,1);
    const x = b.sx + (b.x-b.sx)*t;
    const y = b.sy + (b.y-b.sy)*t - 4*t*(1-t)*height*.178;
    const radius = 18-11*t;
    const ball = ctx.createRadialGradient(x-3,y-4,1,x,y,radius);
    ball.addColorStop(0,'white');
    ball.addColorStop(1,'#a0cbf2');
    ctx.fillStyle = ball;
    ctx.beginPath();
    ctx.arc(x,y,radius,0,Math.PI*2);
    ctx.fill();
    if (t===1) {
      snowballs.splice(i,1);
      for (let n=0;n<32;n++) bursts.push({x,y,dx:Math.random()*240-120,dy:-Math.random()*202,life:.45});
    }
  }
  for (let i=bursts.length-1; i>=0; i--) {
    const fleck = bursts[i];
    fleck.x += fleck.dx*dt;
    fleck.y += fleck.dy*dt;
    fleck.dy += dt*600;
    fleck.life -= dt;
    ctx.fillStyle = '#effaff';
    ctx.beginPath();
    ctx.arc(fleck.x,fleck.y,Math.max(.1,fleck.life*9),0,Math.PI*2);
    ctx.fill();
    if (fleck.life<=0) bursts.splice(i,1);
  }
}

$('#throw').onclick = () => {
  if (places[area].indoors) return setQuiet(true);
  shoot(width*(.22+Math.random()*.56),height*(.46+Math.random()*.21));
};

resize();
enter('village');
refresh();
requestAnimationFrame(animate);
