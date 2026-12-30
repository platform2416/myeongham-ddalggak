/* 명함딸깍 PWA 서비스 워커
   - HTML·JS·CSS·JSON : 네트워크 우선(실패 시 캐시)
   - 아이콘·이미지 등 정적 자산 : 캐시 우선(없으면 네트워크 후 캐시 저장)
   - /admin/ 와 content.json : 절대 캐시하지 않고 항상 네트워크 최신본
   - 범위: sw.js 가 있는 폴더(./) 하위 전체 (sample/ 포함) */
'use strict';

var VERSION = 'myeongham-ddalggak-v4-2026-12-30';
var CACHE = 'myeongham-ddalggak-cache-' + VERSION;

var PRECACHE = [
  './',
  './index.html',
  './assets/shop.css',
  './assets/shop.js',
  './products/card/',
  './products/card/index.html',
  './products/banner/',
  './products/banner/index.html',
  './products/xbanner/',
  './products/xbanner/index.html',
  './products/flyer/',
  './products/flyer/index.html',
  './products/sticker/',
  './products/sticker/index.html',
  './price/',
  './price/index.html',
  './order/',
  './order/index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './sample/',
  './sample/index.html',
  './assets/shop/hero-cards.jpg',
  './assets/shop/cat-card.jpg',
  './assets/shop/cat-banner.jpg',
  './assets/shop/cat-xbanner.jpg',
  './assets/shop/cat-flyer.jpg',
  './assets/shop/cat-sticker.jpg',
  './assets/shop/paper-closeup.jpg'
];

var SCOPE = new URL('./', self.location.href).href;

function url(href) { return new URL(href, self.location.href).href; }

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      // 하나가 실패해도 설치는 계속되도록 개별 처리
      return Promise.all(PRECACHE.map(function (p) {
        return cache.add(new Request(url(p), { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k.indexOf('myeongham-ddalggak-cache-') === 0 && k !== CACHE) {
          return caches.delete(k);
        }
        return null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isNoCachePath(pathname) {
  // 관리자 화면·content.json·버전 쿼리(?v= 등)가 붙은 요청은 항상 네트워크 최신본
  return /\/admin(\/|$)/.test(pathname) || /\/content\.json$/.test(pathname);
}

function isStaticAsset(pathname) {
  return /\.(?:png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf)$/i.test(pathname);
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var u;
  try { u = new URL(req.url); } catch (e) { return; }
  // 같은 출처·서비스 워커 범위 안만 다룬다 (GitHub API 등 외부 요청은 그대로 통과)
  if (u.origin !== self.location.origin) return;
  if (u.href.indexOf(SCOPE) !== 0) return;

  // 관리자·content.json : 캐시를 건드리지 않고 네트워크로만
  if (isNoCachePath(u.pathname)) {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  // 정적 자산(이미지·아이콘·폰트) : 캐시 우선
  if (isStaticAsset(u.pathname)) {
    event.respondWith(
      caches.open(CACHE).then(function (cache) {
        return cache.match(req, { ignoreSearch: true }).then(function (hit) {
          if (hit) return hit;
          return fetch(req).then(function (res) {
            if (res && res.ok && res.type === 'basic') {
              cache.put(req, res.clone()).catch(function () {});
            }
            return res;
          }).catch(function () { return hit || Response.error(); });
        });
      })
    );
    return;
  }

  // HTML·JS·CSS·JSON : 네트워크 우선, 실패 시 캐시
  event.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && res.type === 'basic' && !req.url.match(/[?&]t=\d+/)) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy).catch(function () {}); });
      }
      return res;
    }).catch(function () {
      return caches.open(CACHE).then(function (cache) {
        return cache.match(req, { ignoreSearch: true }).then(function (hit) {
          if (hit) return hit;
          if (req.mode === 'navigate') {
            // 어떤 페이지든 오프라인이면 홈이라도 보여 흰 화면을 막는다
            return cache.match(url('./')).then(function (home) {
              return home || Response.error();
            });
          }
          return Response.error();
        });
      });
    })
  );
});
