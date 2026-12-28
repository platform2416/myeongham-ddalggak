(function(){
  'use strict';

  var OWNER = 'platform2416';
  var REPO  = 'myeongham-ddalggak';
  var FILE  = 'content.json';
  var BRANCH = 'main';
  var API = 'https://api.github.com/repos/' + OWNER + '/' + REPO + '/contents/' + FILE;

  var K = {
    pass:  'mhddalkak.admin.pass',
    token: 'mhddalkak.admin.token',
    sess:  'mhddalkak.admin.session'
  };

  var DEFAULT = {
    hero: {
      eyebrow: '명함·현수막·배너·전단지·스티커 제작 대행',
      hookBefore: '명함, ',
      hookAccent: '딸깍.',
      hookAfter: '주문 1분이면 끝.',
      sub: '전화 한 통, 또는 샘플에서 고르고 딸깍. 명함부터 현수막·배너·전단지·스티커까지 시안 확인 후 인쇄해 보내 드립니다.'
    },
    items: [
      { name: '명함', spec: '1,000매 · 양면·컬러 기준', desc: '양면·컬러 기준 1,000매. 업태에 맞는 캐릭터 일러스트 디자인까지 맡길 수 있어요.', price: '15,000원' },
      { name: '현수막', spec: '3m × 0.7m ~ 0.9m', desc: '3m×0.7m~0.9m. 가게 앞, 행사장, 공사 현장에 크게 붙이는 한 장.', price: '25,000원' },
      { name: '배너', spec: '실내용 X배너 세트', desc: '실내용 X배너 세트. 매장 입구와 행사 부스에서 눈에 띄는 세로 배너.', price: '35,000원' },
      { name: '전단지', spec: 'A5 · 4,000장', desc: 'A5 크기 4,000장. 오픈 소식과 이벤트를 알리는 한 장.', price: '79,000원' },
      { name: '스티커', spec: '5×5cm 원형 · 1,000매', desc: '5×5cm 원형 1,000매. 포장·컵·간판에 딸깍 붙이는 포인트.', price: '19,000원' }
    ],
    steps: [
      { title: '전화·문자·샘플로 주문', desc: '전화나 문자로 품목·수량·용도를 알려 주세요. 명함 샘플에서 고른 디자인을 함께 말씀해 주셔도 됩니다.' },
      { title: '시안 확인', desc: '인쇄 전에 시안을 보여 드리고 확인을 받아요. 디자인까지 맡기면 업태에 맞는 캐릭터 일러스트와 로고까지 포함입니다.' },
      { title: '인쇄·배송', desc: '확정된 시안 그대로 인쇄해서 보내 드립니다. 받으실 주소만 알려 주시면 됩니다.' }
    ],
    contact: { phone: '010-5041-2416', email: 'best_2416@naver.com' },
    notices: {
      priceNote: '표기 가격은 시작가이며 수량·재질·후가공에 따라 달라집니다. 정확한 견적은 전화·문자로 안내해 드립니다.',
      sampleNote: '설치 없이 바로 열려요. 처음엔 1회 체험, 이름·주소·연락처만 가입하면 총 3회까지 체험할 수 있어요.'
    }
  };

  function $(id){ return document.getElementById(id); }
  function lsGet(k){ try{ return localStorage.getItem(k) || ''; }catch(e){ return ''; } }
  function lsSet(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }
  function lsDel(k){ try{ localStorage.removeItem(k); }catch(e){} }

  function fnv(s){
    var h = 0x811c9dc5;
    for(var i=0;i<s.length;i++){
      h ^= s.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return ('00000000' + h.toString(16)).slice(-8);
  }
  function hashPw(s){
    var raw = 'mhddalkak:' + s;
    if(window.crypto && crypto.subtle && window.TextEncoder){
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)).then(function(buf){
        var b = new Uint8Array(buf), out = '';
        for(var i=0;i<b.length;i++) out += ('0' + b[i].toString(16)).slice(-2);
        return 'sha256:' + out;
      }).catch(function(){ return 'fnv:' + fnv(raw); });
    }
    return Promise.resolve('fnv:' + fnv(raw));
  }
  function b64utf8(str){
    var bytes = new TextEncoder().encode(str), bin = '';
    for(var i=0;i<bytes.length;i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  /* ── 로그인 ── */
  function showApp(){
    $('loginView').classList.add('off');
    $('appView').classList.add('on');
    $('saveBar').hidden = false;
    $('logoutBtn').hidden = false;
    buildForms();
    fill(DEFAULT);
    refreshTokenState();
    loadFromServer(true);
  }
  function showLogin(){
    $('loginView').classList.remove('off');
    $('appView').classList.remove('on');
    $('saveBar').hidden = true;
    $('logoutBtn').hidden = true;
  }

  $('loginForm').addEventListener('submit', function(e){
    e.preventDefault();
    var id = $('lgId').value.trim();
    var pw = $('lgPw').value;
    var m = $('lgMsg');
    if(!id || !pw){ m.className = 'msg err'; m.textContent = '아이디와 비밀번호를 모두 넣어 주세요.'; return; }
    if(id !== 'admin'){ m.className = 'msg err'; m.textContent = '아이디 또는 비밀번호가 맞지 않아요.'; return; }
    var stored = lsGet(K.pass);
    var ref = stored ? Promise.resolve(stored) : hashPw('admin');
    ref.then(function(refHash){
      return hashPw(pw).then(function(tryHash){
        var ok = (tryHash === refHash) || (stored && tryHash.split(':')[1] === stored.split(':')[1]);
        if(ok){
          try{ sessionStorage.setItem(K.sess, '1'); }catch(err){}
          m.className = 'msg'; m.textContent = '';
          $('lgPw').value = '';
          showApp();
        } else {
          m.className = 'msg err'; m.textContent = '아이디 또는 비밀번호가 맞지 않아요.';
        }
      });
    });
  });

  $('logoutBtn').addEventListener('click', function(){
    try{ sessionStorage.removeItem(K.sess); }catch(e){}
    showLogin();
  });

  /* ── 폼 ── */
  function buildForms(){
    if($('itemsForm').getAttribute('data-built') === '1') return;
    var it = '', st = '';
    for(var i=0;i<5;i++){
      it += '<div class="grp"><p class="gh">품목 ' + (i+1) + '</p>'
        + '<div class="row2 c2">'
        + '<label class="field"><span class="lb">이름</span><input class="inp" id="it' + i + '-name" type="text" maxlength="20"></label>'
        + '<label class="field"><span class="lb">가격 (예: 15,000원)</span><input class="inp" id="it' + i + '-price" type="text" maxlength="20"></label>'
        + '</div>'
        + '<label class="field"><span class="lb">규격 · 기준</span><input class="inp" id="it' + i + '-spec" type="text" maxlength="40"></label>'
        + '<label class="field"><span class="lb">한 줄 설명</span><textarea class="inp" id="it' + i + '-desc" maxlength="140"></textarea></label>'
        + '</div>';
    }
    for(var s=0;s<3;s++){
      st += '<div class="grp"><p class="gh">' + (s+1) + '단계</p>'
        + '<label class="field"><span class="lb">제목</span><input class="inp" id="st' + s + '-title" type="text" maxlength="40"></label>'
        + '<label class="field"><span class="lb">설명</span><textarea class="inp" id="st' + s + '-desc" maxlength="220"></textarea></label>'
        + '</div>';
    }
    $('itemsForm').innerHTML = it;
    $('stepsForm').innerHTML = st;
    $('itemsForm').setAttribute('data-built', '1');
  }

  function fill(c){
    c = c || {};
    var h = c.hero || {};
    $('hero-eyebrow').value = h.eyebrow || '';
    $('hero-hookBefore').value = h.hookBefore || '';
    $('hero-hookAccent').value = h.hookAccent || '';
    $('hero-hookAfter').value = h.hookAfter || '';
    $('hero-sub').value = h.sub || '';
    var items = c.items || [];
    for(var i=0;i<5;i++){
      var it = items[i] || {};
      $('it' + i + '-name').value = it.name || '';
      $('it' + i + '-price').value = it.price || '';
      $('it' + i + '-spec').value = it.spec || '';
      $('it' + i + '-desc').value = it.desc || '';
    }
    var steps = c.steps || [];
    for(var s=0;s<3;s++){
      var st = steps[s] || {};
      $('st' + s + '-title').value = st.title || '';
      $('st' + s + '-desc').value = st.desc || '';
    }
    var ct = c.contact || {};
    $('contact-phone').value = ct.phone || '';
    $('contact-email').value = ct.email || '';
    var nt = c.notices || {};
    $('notices-priceNote').value = nt.priceNote || '';
    $('notices-sampleNote').value = nt.sampleNote || '';
  }

  function collect(){
    var c = {
      hero: {
        eyebrow: $('hero-eyebrow').value.trim(),
        hookBefore: $('hero-hookBefore').value,
        hookAccent: $('hero-hookAccent').value.trim(),
        hookAfter: $('hero-hookAfter').value.trim(),
        sub: $('hero-sub').value.trim()
      },
      items: [],
      steps: [],
      contact: {
        phone: $('contact-phone').value.trim(),
        email: $('contact-email').value.trim()
      },
      notices: {
        priceNote: $('notices-priceNote').value.trim(),
        sampleNote: $('notices-sampleNote').value.trim()
      }
    };
    for(var i=0;i<5;i++){
      c.items.push({
        name: $('it' + i + '-name').value.trim(),
        spec: $('it' + i + '-spec').value.trim(),
        desc: $('it' + i + '-desc').value.trim(),
        price: $('it' + i + '-price').value.trim()
      });
    }
    for(var s=0;s<3;s++){
      c.steps.push({
        title: $('st' + s + '-title').value.trim(),
        desc: $('st' + s + '-desc').value.trim()
      });
    }
    return c;
  }

  function setStat(text, cls){
    var el = $('saveStat');
    el.textContent = text;
    el.className = 'stat' + (cls ? ' ' + cls : '');
  }
  function setStatHTML(html, cls){
    var el = $('saveStat');
    el.innerHTML = html;
    el.className = 'stat' + (cls ? ' ' + cls : '');
  }

  function loadFromServer(silent){
    return fetch('../' + FILE + '?t=' + Date.now(), {cache: 'no-store'})
      .then(function(r){ if(!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function(c){
        fill(c);
        setStat('GitHub에 저장된 content.json 내용을 불러왔어요.', '');
      })
      .catch(function(){
        if(!silent){
          fill(DEFAULT);
          setStat('content.json을 불러오지 못해 기본값을 채웠어요.', 'err');
        }
      });
  }

  /* ── 토큰 ── */
  function refreshTokenState(){
    var t = lsGet(K.token);
    $('tokenState').textContent = t
      ? ('토큰이 저장되어 있어요. (끝 4자리 · ' + t.slice(-4) + ')')
      : '토큰이 저장되어 있지 않아요.';
  }
  $('clearTokenBtn').addEventListener('click', function(){
    lsDel(K.token);
    $('ghToken').value = '';
    refreshTokenState();
    setStat('저장된 토큰을 지웠어요.', '');
  });

  /* ── 비밀번호 변경 ── */
  $('pwBtn').addEventListener('click', function(){
    var a = $('pwNew').value, b = $('pwNew2').value, m = $('pwMsg');
    if(a.length < 4){ m.className = 'msg err'; m.textContent = '새 비밀번호는 4자 이상으로 넣어 주세요.'; return; }
    if(a !== b){ m.className = 'msg err'; m.textContent = '두 칸에 같은 비밀번호를 넣어 주세요.'; return; }
    hashPw(a).then(function(h){
      lsSet(K.pass, h);
      $('pwNew').value = ''; $('pwNew2').value = '';
      m.className = 'msg ok';
      m.textContent = '비밀번호를 바꿨어요. 다음 로그인부터 새 비밀번호를 쓰세요.';
    });
  });

  /* ── GitHub 저장 ── */
  function ghErr(status, text){
    var m = '';
    try{ m = (JSON.parse(text) || {}).message || ''; }catch(e){}
    if(status === 401) return '토큰이 올바르지 않아요 (401). 토큰을 다시 확인해 주세요.';
    if(status === 403) return '권한이 없어요 (403). 토큰에 Contents: Read and write 권한이 있는지 확인해 주세요.';
    if(status === 404) return '저장소나 파일을 찾을 수 없어요 (404). 토큰이 ' + OWNER + '/' + REPO + ' 저장소에 접근할 수 있는지 확인해 주세요.';
    return '오류 ' + status + (m ? ' · ' + m : '');
  }

  function validate(c){
    if(!c.hero.hookAccent) return '히어로 강조 단어를 넣어 주세요.';
    for(var i=0;i<c.items.length;i++){
      if(!c.items[i].name) return '품목 ' + (i+1) + ' 이름을 넣어 주세요.';
      if(!c.items[i].price) return '품목 ' + (i+1) + ' 가격을 넣어 주세요.';
    }
    for(var s=0;s<c.steps.length;s++){
      if(!c.steps[s].title) return (s+1) + '단계 제목을 넣어 주세요.';
    }
    if(!c.contact.phone) return '문의 전화번호를 넣어 주세요.';
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.contact.email)) return '문의 이메일을 확인해 주세요.';
    return '';
  }

  $('saveBtn').addEventListener('click', function(){
    var token = $('ghToken').value.trim() || lsGet(K.token);
    if(!token){
      setStat('깃허브 저장 토큰을 먼저 넣어 주세요. (6번 칸)', 'err');
      $('ghToken').focus();
      return;
    }
    var data = collect();
    var bad = validate(data);
    if(bad){ setStat(bad, 'err'); return; }

    var json = JSON.stringify(data, null, 2) + '\n';
    var headers = {
      'Authorization': 'Bearer ' + token,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json'
    };
    var btn = $('saveBtn');
    btn.disabled = true;
    setStat('저장 중…', '');

    (async function(){
      try{
        var res = await fetch(API + '?ref=' + BRANCH + '&t=' + Date.now(), {headers: headers, cache: 'no-store'});
        var sha = '';
        if(res.status === 200){
          var j = await res.json();
          sha = j.sha || '';
        } else if(res.status !== 404){
          throw new Error(ghErr(res.status, await res.text()));
        }
        var body = {message: '관리자 페이지에서 홈페이지 내용 수정', content: b64utf8(json), branch: BRANCH};
        if(sha) body.sha = sha;
        var put = await fetch(API, {method: 'PUT', headers: headers, body: JSON.stringify(body)});
        if(put.status === 409){
          var again = await fetch(API + '?ref=' + BRANCH + '&t=' + Date.now(), {headers: headers, cache: 'no-store'});
          if(again.status === 200){
            body.sha = (await again.json()).sha || '';
            put = await fetch(API, {method: 'PUT', headers: headers, body: JSON.stringify(body)});
          }
        }
        if(!put.ok) throw new Error(ghErr(put.status, await put.text()));
        var pj = await put.json();
        lsSet(K.token, token);
        $('ghToken').value = '';
        refreshTokenState();
        var url = pj.commit && pj.commit.html_url;
        var link = url ? ' <a class="commit" href="' + url + '" target="_blank" rel="noopener">커밋 보기 ↗</a>' : '';
        setStatHTML('저장 완료! 1~2분 뒤 홈페이지에 반영돼요.' + link, 'ok');
      }catch(err){
        setStat('저장 실패: ' + ((err && err.message) || '알 수 없는 오류'), 'err');
      }finally{
        btn.disabled = false;
      }
    })();
  });

  /* ── 시작 ── */
  if(sessionStorage && sessionStorage.getItem(K.sess) === '1'){
    showApp();
  } else {
    showLogin();
  }
  try{
    var savedId = sessionStorage && sessionStorage.getItem('mhddalkak.admin.id');
    if(savedId) $('lgId').value = savedId;
  }catch(e){}
  $('lgId').addEventListener('change', function(){
    try{ sessionStorage.setItem('mhddalkak.admin.id', $('lgId').value.trim()); }catch(e){}
  });
})();
