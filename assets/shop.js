/* 명함딸깍 인쇄 쇼핑몰 공통 스크립트
   - content.json 불러와 품목·가격·규격·진행순서·연락처 바인딩
   - 모바일 메뉴 토글
   - 상품 상세 옵션 선택 → 주문·문의 링크 생성
   - 주문·문의 문안 생성 · 복사 · 문자/전화/메일 링크
   - 서비스 워커 등록 */
(function () {
  'use strict';

  var rootAttr = document.documentElement.getAttribute('data-root') || './';
  var root = rootAttr.replace(/\/?$/, '/');
  var state = { items: [], steps: [], phone: '1688-1825', email: 'best_2416@naver.com', notices: {} };
  var hooks = [];

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function setText(el, v) { if (el && v != null && String(v).trim() !== '') el.textContent = v; }

  /* ── 모바일 메뉴 ── */
  (function initMenu() {
    var menuBtn = document.getElementById('menuBtn');
    var mnav = document.getElementById('mnav');
    if (!menuBtn || !mnav) return;
    function setMenu(open) {
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuBtn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
      mnav.hidden = !open;
      document.documentElement.classList.toggle('menu-open', open);
    }
    menuBtn.addEventListener('click', function () { setMenu(mnav.hidden); });
    mnav.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a')) setMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !mnav.hidden) setMenu(false);
    });
    document.addEventListener('click', function (e) {
      if (mnav.hidden) return;
      var hdr = menuBtn.closest('.hdr');
      if (hdr && !hdr.contains(e.target)) setMenu(false);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1024 && !mnav.hidden) setMenu(false);
    });
  })();

  /* ── content.json 바인딩 ── */
  function applyContent(c) {
    if (!c) return;
    if (Array.isArray(c.items)) state.items = c.items;
    if (Array.isArray(c.steps)) state.steps = c.steps;

    state.items.forEach(function (it, i) {
      if (!it) return;
      $$('[data-item="' + i + '"] [data-field]').forEach(function (el) {
        var field = el.getAttribute('data-field');
        if (it[field] != null && String(it[field]).trim() !== '') el.textContent = it[field];
      });
    });

    state.steps.forEach(function (st, i) {
      if (!st) return;
      $$('[data-step="' + i + '"] [data-field]').forEach(function (el) {
        var field = el.getAttribute('data-field');
        if (st[field] != null && String(st[field]).trim() !== '') el.textContent = st[field];
      });
    });

    var ct = c.contact || {};
    if (ct.phone && String(ct.phone).trim()) {
      state.phone = String(ct.phone).trim();
      var digits = state.phone.replace(/[^0-9]/g, '');
      $$('[data-phone]').forEach(function (el) { el.textContent = state.phone; });
      $$('[data-tel]').forEach(function (el) { el.setAttribute('href', 'tel:' + digits); });
      $$('[data-sms]').forEach(function (el) { el.setAttribute('href', 'sms:' + digits); });
    }
    if (ct.email && String(ct.email).trim()) {
      state.email = String(ct.email).trim();
      $$('[data-mail]').forEach(function (el) {
        el.setAttribute('href', 'mailto:' + state.email);
        var inner = el.querySelector('[data-mail-text]');
        if (inner) inner.textContent = state.email;
        else if (!el.children.length) el.textContent = state.email;
      });
    }

    state.notices = c.notices || {};
    $$('[data-price-note]').forEach(function (el) { setText(el, state.notices.priceNote); });
    $$('[data-sample-note]').forEach(function (el) { setText(el, state.notices.sampleNote); });

    hooks.forEach(function (fn) { try { fn(); } catch (e) {} });
  }

  /* ── 상품 상세 옵션 선택 ── */
  (function initOptionForm() {
    $$('[data-option-form]').forEach(function (form) {
      var link = $('[data-order-link]', form);
      var picked = $('[data-opt-picked]', form);

      function update() {
        var parts = [];
        $$('.opt-group', form).forEach(function (g) {
          var legend = $('legend', g);
          var checked = $('input[type="radio"]:checked', g);
          if (checked && checked.value) {
            var label = legend ? legend.textContent.trim() : '';
            parts.push((label ? label + ' ' : '') + checked.value);
          }
        });
        var idx = form.getAttribute('data-item-index');
        var itemName = form.getAttribute('data-item-name') || '';
        if (idx != null && state.items[Number(idx)] && state.items[Number(idx)].name) {
          itemName = state.items[Number(idx)].name;
        }
        var summary = parts.join(' · ');
        if (link) {
          var base = link.getAttribute('data-order-base') || (root + 'order/');
          link.setAttribute('href', base + '?item=' + encodeURIComponent(itemName) + (summary ? '&opt=' + encodeURIComponent(summary) : ''));
        }
        if (picked) {
          picked.textContent = summary ? ('선택한 옵션 : ' + summary) : '';
        }
      }

      form.addEventListener('change', update);
      hooks.push(update);
      update();
    });
  })();

  /* ── 주문·문의 페이지 ── */
  (function initOrder() {
    var form = document.getElementById('orderForm');
    if (!form) return;

    var sel = document.getElementById('of-item');
    var qtyEl = document.getElementById('of-qty');
    var nameEl = document.getElementById('of-name');
    var contactEl = document.getElementById('of-contact');
    var noteEl = document.getElementById('of-note');
    var preview = document.getElementById('orderPreview');
    var priceHint = document.getElementById('of-price-hint');
    var copyBtn = document.getElementById('copyOrder');
    var copyStatus = document.getElementById('copyStatus');
    var smsBtn = document.getElementById('smsOrder');
    var telBtn = document.getElementById('telOrder');
    var mailBtn = document.getElementById('mailOrder');
    var params = new URLSearchParams(window.location.search);
    var qItem = (params.get('item') || '').trim();
    var qOpt = (params.get('opt') || '').trim();
    var qQty = (params.get('qty') || '').trim();

    function digits() { return state.phone.replace(/[^0-9]/g, ''); }

    function refreshOptionsFromContent() {
      if (!sel || !state.items.length) return;
      $$('option[data-item-index]', sel).forEach(function (op) {
        var it = state.items[Number(op.getAttribute('data-item-index'))];
        if (!it) return;
        if (it.name) {
          op.textContent = it.name;
          op.value = it.name;
        }
        op.setAttribute('data-price', it.price || '별도 문의');
      });
    }

    function selectItem(name) {
      if (!sel || !name) return;
      var matched = false;
      $$('option', sel).forEach(function (op) {
        var alias = op.getAttribute('data-default-name');
        if (op.value === name || op.textContent.trim() === name || (alias && alias === name)) {
          sel.value = op.value;
          matched = true;
        }
      });
      if (!matched) {
        var opt = document.createElement('option');
        opt.value = name;
        opt.textContent = name;
        opt.setAttribute('data-price', '별도 문의');
        sel.appendChild(opt);
        sel.value = name;
      }
    }

    function selectedPrice() {
      if (!sel) return '별도 문의';
      var op = sel.options[sel.selectedIndex];
      if (!op) return '별도 문의';
      var idx = op.getAttribute('data-item-index');
      if (idx != null && state.items[Number(idx)] && state.items[Number(idx)].price) {
        return state.items[Number(idx)].price;
      }
      return op.getAttribute('data-price') || '별도 문의';
    }

    function buildText() {
      var item = sel ? sel.value : '';
      var qty = (qtyEl && qtyEl.value || '').trim() || '(미입력)';
      var name = (nameEl && nameEl.value || '').trim() || '(미입력)';
      var contact = (contactEl && contactEl.value || '').trim() || '(미입력)';
      var note = (noteEl && noteEl.value || '').trim() || '(없음)';
      return [
        '[명함딸깍 주문 문의]',
        '',
        '상품: ' + (item || '(미선택)'),
        '희망 수량: ' + qty,
        '상호·이름: ' + name,
        '연락처: ' + contact,
        '',
        '요청사항:',
        note,
        '',
        '상품 시작가: ' + selectedPrice(),
        '최종 견적은 시안·수량 확인 후 안내합니다.'
      ].join('\n');
    }

    function update() {
      var text = buildText();
      if (preview) preview.textContent = text;
      if (priceHint) {
        priceHint.textContent = '';
        var b = document.createElement('b');
        b.textContent = selectedPrice();
        priceHint.appendChild(document.createTextNode('선택한 상품의 시작가 '));
        priceHint.appendChild(b);
        priceHint.appendChild(document.createTextNode(' · 최종 견적은 시안·수량 확인 후 안내합니다.'));
      }
      var d = digits();
      if (smsBtn) smsBtn.setAttribute('href', 'sms:' + d + '?body=' + encodeURIComponent(text));
      if (telBtn) telBtn.setAttribute('href', 'tel:' + d);
      if (mailBtn) {
        var subject = '[명함딸깍] 주문 문의 - ' + (sel ? sel.value : '');
        mailBtn.setAttribute('href', 'mailto:' + state.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text));
      }
    }

    /* URL 쿼리 반영 */
    if (qItem) selectItem(qItem);
    if (qOpt && noteEl && !noteEl.value.trim()) noteEl.value = qOpt;
    if (qQty && qtyEl && !qtyEl.value.trim()) qtyEl.value = qQty;

    form.addEventListener('input', update);
    form.addEventListener('change', function () {
      if (sel) refreshOptionsFromContent();
      update();
    });
    if (sel) sel.addEventListener('change', update);
    if (preview) {
      preview.addEventListener('click', function () {
        try {
          var range = document.createRange();
          range.selectNodeContents(preview);
          var s = window.getSelection();
          s.removeAllRanges();
          s.addRange(range);
        } catch (e) {}
      });
      preview.title = '누르면 문안 전체가 선택됩니다';
    }

    function fallbackCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.left = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    }
    function copyText(text) {
      if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
      }
      return Promise.resolve(fallbackCopy(text));
    }
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var text = buildText();
        copyText(text).then(function (ok) {
          if (copyStatus) {
            copyStatus.textContent = ok
              ? '문안을 복사했습니다. 문자·메일에 붙여 넣어 보내 주세요.'
              : '자동 복사가 되지 않았습니다. 위 문안을 길게 눌러 직접 복사해 주세요.';
          }
        });
      });
    }

    hooks.push(function () {
      refreshOptionsFromContent();
      /* content.json의 품목 이름이 바뀌었을 수 있어 현재 선택값을 이름으로 다시 맞춘다 */
      if (sel && qItem) selectItem(qItem);
      update();
    });
    update();
  })();

  /* ── content.json 불러오기 ── */
  fetch(root + 'content.json', { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
    .then(applyContent)
    .catch(function () {
      /* 기본값 유지 */
      hooks.forEach(function (fn) { try { fn(); } catch (e) {} });
    });

  /* ── 서비스 워커 등록 (페이지 깊이에 맞춘 상대 경로) ── */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register(root + 'sw.js').catch(function () {});
    });
  }
})();
