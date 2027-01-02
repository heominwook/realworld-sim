/* engine-storage-adapter.js — [B234] 💾 대용량 저장 어댑터 (IndexedDB 대용량 금고 · gzip 압축 백업/복원)
 * ────────────────────────────────────────────────────────────────────────────
 *  · 기존 세이브(localStorage 8개 저장 키 계열 · RWLZ134 / RWLZ1 / JSON)는 읽기 전용으로만 호환하며
 *    기존 저장 키를 새 형식으로 바꾸지 않는다. (저장 키 쓰기·삭제 호출 0 — 복원은 기존 SIM.importSaveJson 경로)
 *  · exportBackup(): 현재 세이브 → 봉투(JSON) → gzip(.rwsave) / JSON 폴백. 체크섬(SHA-256 + CRC32) · 메타 포함.
 *  · importBackup(): gunzip → 봉투 형식/앱/버전 → 체크섬 → SIM.validateSaveJson → 메타 일치 검증(미리보기).
 *    opts.apply===true 일 때만 SIM.importSaveJson 으로 복원(UI는 반드시 confirm 확인창을 거친다).
 *  · idbMirror: IndexedDB DB 'rw_big_storage_v1' / store 'snapshots' — 대용량 스냅샷 저장·조회·삭제(수백 MB 대응).
 *  · capacityReport(): 세이브 원본(비압축) 바이트 · gzip 바이트 · 압축률 · 저장 바이트 · navigator.storage.estimate().
 *  · UI: 세이브 슬롯 모달의 컴팩트 카드 '💾 대용량 저장 · 백업' (360px 넘침 0)
 */
(function (root) {
  'use strict';
  if (root.RW_STORAGE_B234 && root.RW_STORAGE_B234.__b234) return;

  var VERSION = 'B234-1';
  var ENV_FORMAT = 'rwsim-big-backup';
  var ENV_VERSION = 1;
  var APP_ID = 'realworld-sim';
  var DB_NAME = 'rw_big_storage_v1';
  var DB_VER = 1;
  var STORE = 'snapshots';
  var GUIDE = 'Google Drive(100GB) 등에 파일을 보관하면 기기 변경·장기 플레이에도 안전합니다.';
  /* 기존 세이브 저장 키 8개 계열 — 새 모듈은 이 키들을 절대 쓰거나 지우지 않는다(읽기 전용 호환). */
  var SAVE_KEY_FAMILIES = [
    'rwsim.save.slot.N',
    'rwsim.save.slot.N.meta',
    'rwsim.save.slot.N.memo',
    'rwsim.save.activeSlot',
    'rwsim.save.autoBackup',
    'rwsim.save.autoBackup.meta',
    'rwsim.save.v1',
    'rwsim.season.v1.ID'
  ];
  var MAX_FILE_BYTES = 200 * 1024 * 1024;

  function doc() { return root.document || null; }
  function ls() { try { return root.localStorage || null; } catch (e) { return null; } }
  function errText(e) { return String((e && e.name ? e.name + ': ' : '') + ((e && e.message) || e || 'unknown')); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function toast(msg) { var A = root.RW_APP; if (A && typeof A.toast === 'function') { try { A.toast(msg); return; } catch (e) { } } }
  function rerender() {
    var A = root.RW_APP;
    try { if (A && A.UI && A.UI.modal && A.UI.modal.type === 'slots' && typeof A.renderModal === 'function') A.renderModal(A.UI.modal); } catch (e) { }
  }

  /* ── 바이트/텍스트 ── */
  function utf8Encode(str) {
    if (typeof TextEncoder !== 'undefined') { try { return new TextEncoder().encode(String(str)); } catch (e0) { } }
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) { var c2 = str.charCodeAt(i + 1); if (c2 >= 0xDC00 && c2 <= 0xDFFF) { c = 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00); i++; } }
      if (c < 0x80) out.push(c); else if (c < 0x800) out.push(0xC0 | (c >> 6), 0x80 | (c & 63)); else if (c < 0x10000) out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); else out.push(0xF0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return Uint8Array.from(out);
  }
  function utf8Decode(u8) {
    if (typeof TextDecoder !== 'undefined') { try { return new TextDecoder('utf-8').decode(u8); } catch (e0) { } }
    var s = '', i = 0, n = u8.length;
    while (i < n) {
      var b = u8[i++], c;
      if (b < 0x80) c = b; else if (b >= 0xF0) c = ((b & 7) << 18) | ((u8[i++] & 63) << 12) | ((u8[i++] & 63) << 6) | (u8[i++] & 63); else if (b >= 0xE0) c = ((b & 15) << 12) | ((u8[i++] & 63) << 6) | (u8[i++] & 63); else if (b >= 0xC0) c = ((b & 31) << 6) | (u8[i++] & 63); else c = 0xFFFD;
      if (c > 0xFFFF) { c -= 0x10000; s += String.fromCharCode(0xD800 + (c >> 10), 0xDC00 + (c & 1023)); } else s += String.fromCharCode(c);
    }
    return s;
  }
  function utf8Len(str) { return utf8Encode(str).length; }

  /* ── 체크섬 (SHA-256 가능 시 + 항상 CRC32) ── */
  var CRC_TABLE = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; } return t; })();
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function crc32Hex(u8) { return ('00000000' + crc32(u8).toString(16)).slice(-8); }
  function hexU8(u8) { var s = ''; for (var i = 0; i < u8.length; i++) s += ('0' + u8[i].toString(16)).slice(-2); return s; }
  function checksumSync(u8) { var c = crc32Hex(u8); return { alg: 'CRC32', hex: c, crc32: c, sha256: null }; }
  async function checksumOf(u8) {
    var c = crc32Hex(u8), sha = null;
    try {
      if (root.crypto && root.crypto.subtle && typeof root.crypto.subtle.digest === 'function') {
        var ab = await root.crypto.subtle.digest('SHA-256', u8);
        sha = hexU8(new Uint8Array(ab));
      }
    } catch (e) { sha = null; }
    return { alg: sha ? 'SHA-256' : 'CRC32', hex: sha || c, crc32: c, sha256: sha };
  }

  /* ── gzip (CompressionStream 우선 · 미지원 시 stored-block gzip 폴백 · 최후 JSON 평문) ── */
  function gzipStored(u8) {
    var n = u8.length, blocks = Math.max(1, Math.ceil(n / 65535));
    var out = new Uint8Array(10 + blocks * 5 + n + 8), p = 0;
    out[p++] = 0x1f; out[p++] = 0x8b; out[p++] = 8; out[p++] = 0; out[p++] = 0; out[p++] = 0; out[p++] = 0; out[p++] = 0; out[p++] = 0; out[p++] = 0xff;
    var off = 0;
    for (var i = 0; i < blocks; i++) {
      var len = Math.min(65535, n - off), finalBlock = (i === blocks - 1) ? 1 : 0;
      out[p++] = finalBlock; out[p++] = len & 255; out[p++] = (len >> 8) & 255;
      var nl = (~len) & 0xffff; out[p++] = nl & 255; out[p++] = (nl >> 8) & 255;
      if (len > 0) { out.set(u8.subarray(off, off + len), p); p += len; off += len; }
    }
    var crc = crc32(u8) >>> 0;
    out[p++] = crc & 255; out[p++] = (crc >> 8) & 255; out[p++] = (crc >> 16) & 255; out[p++] = (crc >>> 24) & 255;
    var isz = n >>> 0; out[p++] = isz & 255; out[p++] = (isz >> 8) & 255; out[p++] = (isz >> 16) & 255; out[p++] = (isz >>> 24) & 255;
    return out.subarray(0, p);
  }
  function gunzipStored(u8) {
    function bad(r) { var e = new Error('bad_gzip:' + r); e.code = 'bad_gzip'; throw e; }
    if (u8.length < 18 || u8[0] !== 0x1f || u8[1] !== 0x8b || (u8[2] & 0x0f) !== 8) bad('header');
    if (u8[3] & 0x1f) bad('flags');
    var p = 10, chunks = [], total = 0;
    for (var guard = 0; guard < 100000; guard++) {
      if (p + 5 > u8.length) bad('block_head');
      var h = u8[p++], finalBlock = h & 1, btype = (h >> 1) & 3;
      if (btype !== 0) bad('block_type');
      var len = u8[p] | (u8[p + 1] << 8), nlen = u8[p + 2] | (u8[p + 3] << 8); p += 4;
      if ((len ^ 0xffff) !== nlen) bad('block_len');
      if (p + len > u8.length) bad('block_data');
      if (len > 0) { chunks.push(u8.subarray(p, p + len)); total += len; p += len; }
      if (finalBlock) break;
    }
    if (p + 8 > u8.length) bad('trailer');
    var crc = (u8[p] | (u8[p + 1] << 8) | (u8[p + 2] << 16) | (u8[p + 3] << 24)) >>> 0;
    var isz = (u8[p + 4] | (u8[p + 5] << 8) | (u8[p + 6] << 16) | (u8[p + 7] << 24)) >>> 0;
    var out = new Uint8Array(total), o = 0;
    for (var i = 0; i < chunks.length; i++) { out.set(chunks[i], o); o += chunks[i].length; }
    if ((crc32(out) >>> 0) !== crc) bad('crc');
    if ((out.length >>> 0) !== isz) bad('size');
    return out;
  }
  async function streamPipe(Ctor, u8) {
    var s = new Ctor('gzip');
    var outP = new Response(s.readable).arrayBuffer();
    outP.catch(function () { /* 손상 스트림 시 unhandled rejection 방지 — 아래 await 에서 다시 던진다 */ });
    var w = s.writable.getWriter();
    try { await w.write(u8); await w.close(); } catch (eW) { try { await w.abort(); } catch (eA) { } try { await outP; } catch (eO) { } throw eW; }
    var ab = await outP;
    return new Uint8Array(ab);
  }
  async function gzipBytes(u8) {
    var CS = root.CompressionStream || (typeof CompressionStream !== 'undefined' ? CompressionStream : null);
    if (typeof CS === 'function') {
      try { var out = await streamPipe(CS, u8); if (out && out.length > 18 && out[0] === 0x1f && out[1] === 0x8b) return out; } catch (e) { }
    }
    return gzipStored(u8);
  }
  async function gunzipBytes(u8) {
    if (!(u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b)) return u8; /* JSON 평문 폴백 파일 */
    var DS = root.DecompressionStream || (typeof DecompressionStream !== 'undefined' ? DecompressionStream : null);
    if (typeof DS === 'function') {
      try { return await streamPipe(DS, u8); } catch (e) { /* stored-block 폴백 시도 */ }
    }
    return gunzipStored(u8);
  }

  /* ── 포맷/표시 ── */
  function fmtOf(raw) {
    if (!raw) return 'empty';
    if (raw.indexOf('RWLZ134:') === 0) return 'RWLZ134';
    if (raw.indexOf('RWLZ1:~') === 0) return 'RWLZ1-LZ2';
    if (raw.indexOf('RWLZ1:') === 0) return 'RWLZ1-LZ1';
    if (raw.charAt(0) === '{') return 'JSON';
    return 'unknown';
  }
  function fmtBytes(n) {
    n = +n || 0;
    if (n >= 1073741824) return (Math.round(n / 1073741824 * 10) / 10) + 'GB';
    if (n >= 1048576) return (Math.round(n / 1048576 * 10) / 10) + 'MB';
    if (n >= 1024) return Math.round(n / 1024) + 'KB';
    return n + 'B';
  }
  function fmtDate(ts) {
    if (!ts) return '-';
    try { var d = new Date(ts); var p = function (n) { return n < 10 ? '0' + n : '' + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); } catch (e) { return '-'; }
  }
  function wonBigE135(a) { var g = Math.round(a / 1e16); if (g >= 1e4) { var h = Math.floor(g / 1e4), r = g % 1e4; return h.toLocaleString('ko-KR') + '해' + (r ? ' ' + r.toLocaleString('ko-KR') + '경' : '') + '원'; } var v = a / 1e16; return (v >= 100 ? g : Math.round(v * 10) / 10).toLocaleString('ko-KR') + '경원'; }
  function fmtWon(n) {
    if (n === null || n === undefined || isNaN(n)) return '-';
    n = n / ((root.RW_SIM && root.RW_SIM.currencyScaleNow) ? root.RW_SIM.currencyScaleNow() : 1);
    var neg = n < 0, a = Math.abs(Math.round(n)), out;
    if (a < 10000) out = a.toLocaleString('ko-KR') + '원';
    else if (a < 1e8) { var m = a / 1e4; out = ((m >= 100 ? Math.round(m) : Math.round(m * 10) / 10).toLocaleString('ko-KR')) + '만원'; }
    else if (a < 1e12) { var e = a / 1e8; out = ((e >= 100 ? Math.round(e) : Math.round(e * 10) / 10).toLocaleString('ko-KR')) + '억원'; }
    else out = (a >= 1e16) ? wonBigE135(a) : ((Math.round(a / 1e11) / 10)).toLocaleString('ko-KR') + '조원';
    return (neg ? '-' : '') + out;
  }
  function shortHex(hex) { hex = String(hex || ''); return hex.length <= 18 ? hex : (hex.slice(0, 10) + '…' + hex.slice(-6)); }

  /* ── 세이브 읽기 전용 호환 (기존 8개 키 계열 · RWLZ/JSON 디코드 + 메타 검증) ── */
  function saveKeyKind(k) {
    if (/^rwsim\.save\.slot\.[1-9]\d*$/.test(k)) return 'slot-data';
    if (/^rwsim\.save\.slot\.[1-9]\d*\.meta$/.test(k)) return 'slot-meta';
    if (/^rwsim\.save\.slot\.[1-9]\d*\.memo$/.test(k)) return 'slot-memo';
    if (k === 'rwsim.save.activeSlot') return 'active-slot';
    if (k === 'rwsim.save.autoBackup') return 'auto-backup';
    if (k === 'rwsim.save.autoBackup.meta') return 'auto-backup-meta';
    if (k === 'rwsim.save.v1') return 'legacy-single';
    if (/^rwsim\.season\.v1\./.test(k)) return /\.meta$/.test(k) ? 'season-meta' : 'season-data';
    return null;
  }
  function listSaveKeys() {
    var out = [], seen = {};
    var S = ls(); if (!S) return out;
    function add(k) {
      if (!k || seen[k]) return; var kind = saveKeyKind(k); if (!kind) return;
      var v = null; try { v = S.getItem(k); } catch (e) { }
      if (v === null || v === undefined) return;
      seen[k] = 1; out.push({ key: k, kind: kind, bytes: utf8Len(String(v)), chars: String(v).length });
    }
    try { for (var i = 1; i <= 5; i++) { add('rwsim.save.slot.' + i); add('rwsim.save.slot.' + i + '.meta'); add('rwsim.save.slot.' + i + '.memo'); } add('rwsim.save.activeSlot'); add('rwsim.save.autoBackup'); add('rwsim.save.autoBackup.meta'); add('rwsim.save.v1'); } catch (e) { }
    try { for (var j = 0; j < S.length; j++) add(S.key(j)); } catch (e) { }
    try { var K = (root.RW_IDB && typeof root.RW_IDB.cachedKeys === 'function') ? root.RW_IDB.cachedKeys() : []; for (var q = 0; q < K.length; q++) add(K[q]); } catch (e) { }
    out.sort(function (a, b) { return a.key < b.key ? -1 : 1; });
    return out;
  }
  function ownedCount(st) { try { if (root.RW_SIM && typeof root.RW_SIM.ownedRegions === 'function') return root.RW_SIM.ownedRegions(st).length; } catch (e) { } return 0; }
  function inspectSlot(n) {
    n = parseInt(n, 10);
    var S = ls(), raw = null;
    try { raw = S ? S.getItem('rwsim.save.slot.' + n) : null; } catch (e) { }
    if (!raw) return { ok: false, empty: true, slot: n };
    var format = fmtOf(raw), storedBytes = utf8Len(raw);
    var SIM = root.RW_SIM, st = null, derr = null;
    try { st = SIM && typeof SIM._decodeSaveState === 'function' ? SIM._decodeSaveState(raw) : null; } catch (e) { derr = errText(e); }
    if (!st || !st.player || st.ver !== 1) return { ok: false, slot: n, format: format, storedBytes: storedBytes, error: derr || '세이브 디코드 실패' };
    /* RWLZ134 저장본은 지역(regions)·캔들이 압축 팩 상태 — b134Load 와 동일하게 읽기 전용으로 풀어서 검증한다 */
    try { if (st.regions && st.regions.__b134r === 1 && SIM.saveSlimB134 && typeof SIM.saveSlimB134.unpackRegions === 'function') st.regions = SIM.saveSlimB134.unpackRegions(st.regions); } catch (eU1) { }
    try { if (st.candles && st.candles.__b93c === 1 && SIM.candlesCompactB93 && typeof SIM.candlesCompactB93.unpackState === 'function') SIM.candlesCompactB93.unpackState(st); } catch (eU2) { }
    var metaNow = null; try { metaNow = SIM.slotMetaOf(st); } catch (e) { }
    var metaStored = null; try { metaStored = JSON.parse((S.getItem('rwsim.save.slot.' + n + '.meta')) || 'null'); } catch (e) { }
    var metaMatch = true, diffs = [];
    if (metaStored && metaNow) {
      if (metaStored.name !== metaNow.name) { metaMatch = false; diffs.push('name'); }
      if (metaStored.age !== metaNow.age) { metaMatch = false; diffs.push('age'); }
      if ((metaStored.generation || 1) !== (metaNow.generation || 1)) { metaMatch = false; diffs.push('generation'); }
      if (Math.abs((metaStored.clock || 0) - (metaNow.clock || 0)) > 1e-6) { metaMatch = false; diffs.push('clock'); }
    }
    var stJson = JSON.stringify(st);
    return { ok: true, slot: n, format: format, storedBytes: storedBytes, rawBytes: utf8Len(stJson), meta: metaNow, metaStored: metaStored, metaMatch: metaMatch, metaDiffs: diffs, checksum: checksumSync(utf8Encode(stJson)), owned: ownedCount(st) };
  }
  function verifyAllSlots() {
    var slots = []; for (var i = 1; i <= 5; i++) slots.push(inspectSlot(i));
    return { ok: true, slots: slots, keys: listSaveKeys(), families: SAVE_KEY_FAMILIES.slice(0), familyCount: SAVE_KEY_FAMILIES.length };
  }

  /* ── 백업 봉투/검증 ── */
  function buildPreview(v, env, cs, stateBytesLen, gzBytesLen, gzip) {
    var m = (v && v.meta) || {};
    var sm = {}; try { sm = (root.RW_SIM && root.RW_SIM.slotMetaOf) ? (root.RW_SIM.slotMetaOf(v.state) || {}) : {}; } catch (e) { }
    var savedAt = (v && v.state && v.state.savedAt) ? v.state.savedAt : 0;
    var meta = {
      version: ENV_VERSION, saveVer: (v && v.state && v.state.ver) || 1,
      name: m.name || sm.name || '이름없음',
      age: (m.age != null ? m.age : (sm.age || 0)),
      clock: m.clock || 0,
      generation: m.generation || sm.generation || 1,
      savedAt: savedAt,
      cash: (m.cash != null ? m.cash : 0),
      assets: (sm.assets != null ? sm.assets : 0),
      regions: ownedCount(v.state),
      regionsKeyed: m.regions || 0,
      stage: sm.stage || '', job: sm.job || '', faction: sm.faction || '',
      alive: sm.alive !== false
    };
    return { meta: meta, checksum: cs, rawBytes: stateBytesLen, gzBytes: gzBytesLen, gzip: !!gzip };
  }
  function bad(error) { return { ok: false, error: error, msg: error }; }

  async function parseBackup(input) {
    try {
      var u8 = null;
      if (input instanceof Uint8Array) u8 = input;
      else if (typeof ArrayBuffer !== 'undefined' && input instanceof ArrayBuffer) u8 = new Uint8Array(input);
      else if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView && ArrayBuffer.isView(input)) u8 = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
      else if (typeof input === 'string') { if (!input.length) return bad('파일이 비어 있습니다'); u8 = utf8Encode(input); }
      else return bad('백업 데이터가 없습니다');
      if (!u8 || !u8.length) return bad('파일이 비어 있습니다');
      if (u8.length > MAX_FILE_BYTES) return bad('파일이 너무 큽니다 (' + fmtBytes(u8.length) + ' > 200MB)');
      var gz = (u8[0] === 0x1f && u8[1] === 0x8b);
      var plain;
      try { plain = await gunzipBytes(u8); } catch (eG) { return bad('압축 해제 실패 — 손상된 파일입니다 (' + errText(eG) + ')'); }
      var text = utf8Decode(plain);
      var env = null; try { env = JSON.parse(text); } catch (eP) { return bad('JSON 형식이 아닙니다 — 손상되었거나 잘린 파일입니다'); }
      if (!env || typeof env !== 'object' || Array.isArray(env)) return bad('백업 형식이 올바르지 않습니다');
      if (env.format === 'rwsim-save-backup') return bad('기존 JSON 백업 형식입니다 — [세이브 백업 · 복원] 카드의 [가져오기]를 쓰거나 새 압축 백업(.rwsave)을 선택하세요');
      if (env.format !== ENV_FORMAT) return bad('리얼월드 압축 백업(.rwsave) 파일이 아닙니다 (형식 불일치)');
      if (env.app !== APP_ID) return bad('다른 앱의 백업 파일입니다');
      if (env.version !== ENV_VERSION) return bad('지원하지 않는 백업 버전입니다 (v' + env.version + ')');
      var stateJson = env.stateJson;
      if (typeof stateJson !== 'string' || !stateJson) return bad('세이브 데이터가 없습니다 — 손상된 백업');
      if (stateJson.length > 40000000) return bad('세이브 데이터가 너무 큽니다 (40MB 초과)');
      var stateBytes = utf8Encode(stateJson);
      var cs = await checksumOf(stateBytes);
      var c = env.checksum || {};
      if (!c.crc32 && !c.sha256 && !c.hex) return bad('체크섬이 없습니다 — 변조되었거나 지원하지 않는 백업');
      if (!c.crc32) return bad('체크섬이 불완전합니다 — 변조되었거나 지원하지 않는 백업');
      if (String(c.crc32).toLowerCase() !== cs.crc32) return bad('체크섬 불일치 — 파일이 변조되었거나 손상되었습니다');
      if (c.sha256) {
        if (!cs.sha256) return bad('체크섬 검증 불가 — 이 환경은 SHA-256을 지원하지 않습니다');
        if (String(c.sha256).toLowerCase() !== cs.sha256) return bad('체크섬 불일치 — 파일이 변조되었거나 손상되었습니다');
      }
      var SIM = root.RW_SIM;
      if (!SIM || typeof SIM.validateSaveJson !== 'function') return bad('세이브 검증기를 사용할 수 없습니다');
      var v = SIM.validateSaveJson(stateJson);
      if (!v || !v.ok) return bad('세이브 검증 실패 — ' + ((v && v.error) || '손상된 세이브'));
      var preview = buildPreview(v, env, cs, stateBytes.length, gz ? u8.length : 0, gz);
      if (env.meta && typeof env.meta === 'object') {
        var mm = env.meta, pm = preview.meta;
        var mismatch = (mm.name !== pm.name) || (mm.age !== pm.age) || ((mm.savedAt || 0) !== (pm.savedAt || 0)) || ((mm.generation || 1) !== (pm.generation || 1)) || ((mm.regions || 0) !== (pm.regions || 0)) || (Math.abs((mm.clock || 0) - (pm.clock || 0)) > 1e-6);
        if (!mismatch && mm.assets != null) { var a1 = +mm.assets || 0, a2 = +pm.assets || 0; if (Math.abs(a1 - a2) > Math.max(1, Math.abs(a2) * 1e-9)) mismatch = true; }
        if (mismatch) return bad('메타 불일치 — 백업 메타가 세이브 내용과 다릅니다 (변조 의심)');
      }
      var out = {
        ok: true, stateJson: stateJson, stateBytes: stateBytes.length, rawBytes: stateBytes.length, gzip: gz, gzBytes: gz ? u8.length : 0,
        checksum: { alg: cs.alg, hex: cs.hex, crc32: cs.crc32, sha256: cs.sha256 },
        preview: preview, meta: preview.meta, exact: true, applied: false
      };
      return out;
    } catch (e) { return bad('백업 검증 중 오류 — ' + errText(e)); }
  }

  function applyParsed(parsed, opts) {
    var SIM = root.RW_SIM;
    if (!parsed || !parsed.ok || !parsed.stateJson) return { ok: false, msg: '검증된 백업이 아닙니다' };
    if (!SIM || typeof SIM.importSaveJson !== 'function') return { ok: false, msg: '복원기를 사용할 수 없습니다' };
    var r = null;
    try { r = SIM.importSaveJson(parsed.stateJson, opts && opts.slot); } catch (e) { return { ok: false, msg: '복원 중 오류 — ' + errText(e) }; }
    if (!r || r.ok === false) return { ok: false, msg: (r && (r.msg || r.error)) || '복원하지 못했습니다' };
    return { ok: true, slot: r.slot, meta: r.meta, name: r.name };
  }

  async function importBackup(input, opts) {
    opts = opts || {};
    var parsed = await parseBackup(input);
    if (!parsed.ok) return parsed;
    if (opts.apply === true) {
      var ar = applyParsed(parsed, opts);
      if (!ar.ok) return { ok: false, error: ar.msg, msg: ar.msg, preview: parsed.preview };
      return Object.assign({}, parsed, { applied: true, slot: ar.slot, importMeta: ar.meta, name: ar.name });
    }
    return parsed;
  }

  async function exportBackup(opts) {
    opts = opts || {};
    var SIM = root.RW_SIM, s = SIM && SIM.state;
    if (!s || !s.player) return bad('내보낼 진행 중 게임이 없습니다');
    var stateJson = null; try { stateJson = SIM.exportSaveJson(); } catch (e) { }
    if (!stateJson) return bad('세이브를 만들지 못했습니다');
    var v = SIM.validateSaveJson(stateJson);
    if (!v || !v.ok) return bad('세이브 검증 실패 — ' + ((v && v.error) || '손상된 세이브'));
    var stateBytes = utf8Encode(stateJson);
    var cs = await checksumOf(stateBytes);
    var preview = buildPreview(v, null, cs, stateBytes.length, 0, false);
    var env = {
      format: ENV_FORMAT, version: ENV_VERSION, app: APP_ID, exportedAt: Date.now(),
      checksum: { alg: cs.alg, hex: cs.hex, crc32: cs.crc32, sha256: cs.sha256 },
      bytes: { state: stateBytes.length }, meta: preview.meta, stateJson: stateJson
    };
    var envBytes = utf8Encode(JSON.stringify(env));
    var outBytes = envBytes, gzip = false, gzipMode = 'json';
    try {
      var gz = await gzipBytes(envBytes);
      if (gz && gz.length > 18 && gz[0] === 0x1f && gz[1] === 0x8b) { outBytes = gz; gzip = true; gzipMode = (typeof (root.CompressionStream || (typeof CompressionStream !== 'undefined' ? CompressionStream : null)) === 'function') ? 'stream' : 'stored'; }
    } catch (eGz) { }
    var d = { y: 0 }; try { d = SIM.dt(s.clock) || d; } catch (e2) { }
    var safe = String(s.player.name || 'save').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 16) || 'save';
    var filename = 'rwsim-big-' + safe + '-' + (d.y || 0) + (gzip ? '.rwsave' : '.json');
    return {
      ok: true, bytes: outBytes, gzip: gzip, gzipMode: gzipMode, filename: filename, mime: gzip ? 'application/gzip' : 'application/json',
      size: outBytes.length, envBytes: envBytes.length, stateJson: stateJson, stateBytes: stateBytes.length, stateJsonBytes: stateBytes.length,
      checksum: { alg: cs.alg, hex: cs.hex, crc32: cs.crc32, sha256: cs.sha256 }, meta: preview.meta, preview: preview, exportedAt: env.exportedAt
    };
  }

  async function capacityReport() {
    var SIM = root.RW_SIM, s = SIM && SIM.state;
    if (!s || !s.player) return { ok: false, error: '진행 중인 게임이 없습니다' };
    var rawJson = JSON.stringify(SIM.serializeForSave(s));
    var rawBytes = utf8Len(rawJson);
    var slot = SIM.getActiveSlot ? SIM.getActiveSlot() : 0;
    var storedRaw = null; try { storedRaw = slot ? ls().getItem('rwsim.save.slot.' + slot) : null; } catch (e) { }
    var storedBytes = storedRaw ? utf8Len(storedRaw) : 0, storedFormat = fmtOf(storedRaw);
    var gzBytes = 0;
    try { var gz = await gzipBytes(utf8Encode(rawJson)); if (gz && gz.length > 0) gzBytes = gz.length; } catch (e) { gzBytes = 0; }
    var ratio = (rawBytes > 0 && gzBytes > 0) ? Math.max(0, 1 - gzBytes / rawBytes) : 0;
    var lzRatio = (rawBytes > 0 && storedBytes > 0) ? Math.max(0, 1 - storedBytes / rawBytes) : 0;
    var quota = null;
    try { if (root.navigator && root.navigator.storage && typeof root.navigator.storage.estimate === 'function') { var q = await root.navigator.storage.estimate(); quota = { usage: q.usage || 0, quota: q.quota || 0 }; } } catch (e) { }
    var keys = listSaveKeys(), totalKeyBytes = 0; for (var i = 0; i < keys.length; i++) totalKeyBytes += keys[i].bytes;
    var rep = {
      ok: true, slot: slot, rawBytes: rawBytes, stateJsonBytes: rawBytes, storedBytes: storedBytes, storedFormat: storedFormat,
      gzipBytes: gzBytes, ratio: Math.round(ratio * 10000) / 10000, ratioPct: Math.round(ratio * 1000) / 10,
      lzRatioPct: Math.round(lzRatio * 1000) / 10, quota: quota, saveKeyCount: keys.length, saveKeysBytes: totalKeyBytes,
      idb: { available: idbAvailable(), dbName: DB_NAME }, at: Date.now()
    };
    state.report = rep; state.reportAt = rep.at;
    return rep;
  }

  /* ── IndexedDB 대용량 금고 (rw_big_storage_v1) ── */
  var _db = null, _dbP = null;
  function idbAvailable() { try { return !!(root.indexedDB && typeof root.indexedDB.open === 'function'); } catch (e) { return false; } }
  function idbOpen() {
    if (_db) return Promise.resolve(_db);
    if (_dbP) return _dbP;
    _dbP = new Promise(function (resolve, reject) {
      if (!idbAvailable()) return reject(new Error('IndexedDB 미지원'));
      var req;
      try { req = root.indexedDB.open(DB_NAME, DB_VER); } catch (e) { return reject(e); }
      req.onupgradeneeded = function () {
        try { var db = req.result; if (!db.objectStoreNames.contains(STORE)) { var os = db.createObjectStore(STORE, { keyPath: 'id' }); try { os.createIndex('createdAt', 'createdAt', { unique: false }); } catch (eI) { } } } catch (e) { }
      };
      req.onsuccess = function () {
        var db = req.result;
        db.onversionchange = function () { try { db.close(); } catch (e) { } _db = null; _dbP = null; };
        _db = db; resolve(db);
      };
      req.onerror = function () { reject(req.error || new Error('IndexedDB 열기 실패')); };
      req.onblocked = function () { };
    });
    _dbP.catch(function () { _dbP = null; });
    return _dbP;
  }
  function idbGet(id) {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        var r; try { r = db.transaction(STORE, 'readonly').objectStore(STORE).get(id); } catch (e) { return reject(e); }
        r.onsuccess = function () { resolve(r.result || null); };
        r.onerror = function () { reject(r.error || new Error('스냅샷 조회 실패')); };
      });
    });
  }
  function idbPut(rec) {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t; try { t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(rec); } catch (e) { return reject(e); }
        t.oncomplete = function () { resolve(rec); };
        t.onerror = function () { reject(t.error || new Error('스냅샷 저장 실패')); };
        t.onabort = function () { reject(t.error || new Error('스냅샷 저장 중단')); };
      });
    });
  }
  function idbList() {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        var r; try { r = db.transaction(STORE, 'readonly').objectStore(STORE).getAll(); } catch (e) { return reject(e); }
        r.onsuccess = function () { var arr = r.result || []; arr.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); }); resolve(arr); };
        r.onerror = function () { reject(r.error || new Error('스냅샷 목록 실패')); };
      });
    });
  }
  function idbRemove(id) {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t; try { t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).delete(id); } catch (e) { return reject(e); }
        t.oncomplete = function () { resolve(true); };
        t.onerror = function () { reject(t.error || new Error('스냅샷 삭제 실패')); };
        t.onabort = function () { reject(t.error || new Error('스냅샷 삭제 중단')); };
      });
    });
  }
  function idbClear() {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t; try { t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).clear(); } catch (e) { return reject(e); }
        t.oncomplete = function () { resolve(true); };
        t.onerror = function () { reject(t.error || new Error('스냅샷 비우기 실패')); };
        t.onabort = function () { reject(t.error || new Error('스냅샷 비우기 중단')); };
      });
    });
  }
  var idbMirror = {
    dbName: DB_NAME, store: STORE, version: DB_VER,
    available: idbAvailable,
    open: idbOpen,
    close: function () { if (_db) { try { _db.close(); } catch (e) { } _db = null; _dbP = null; } return Promise.resolve(true); },
    put: function (rec) { return idbPut(rec); },
    get: idbGet,
    list: idbList,
    remove: idbRemove,
    clear: idbClear,
    saveCurrentSnapshot: async function (opts) {
      opts = opts || {};
      var ex = await exportBackup({ download: false });
      if (!ex.ok) return ex;
      var rec = {
        id: 'snap-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
        createdAt: Date.now(), savedAt: ex.meta.savedAt || 0, slot: (root.RW_SIM.getActiveSlot ? root.RW_SIM.getActiveSlot() : 0) || 0, label: opts.label || '',
        name: ex.meta.name, age: ex.meta.age, assets: ex.meta.assets, regions: ex.meta.regions, generation: ex.meta.generation, clock: ex.meta.clock,
        checksum: { alg: ex.checksum.alg, hex: ex.checksum.hex, crc32: ex.checksum.crc32, sha256: ex.checksum.sha256 },
        stateBytes: ex.stateBytes, gzBytes: ex.size, gzip: !!ex.gzip, envelope: ex.bytes
      };
      await idbPut(rec);
      var summary = { id: rec.id, createdAt: rec.createdAt, savedAt: rec.savedAt, slot: rec.slot, name: rec.name, age: rec.age, assets: rec.assets, regions: rec.regions, gzBytes: rec.gzBytes, stateBytes: rec.stateBytes, checksum: rec.checksum.hex };
      return { ok: true, id: rec.id, record: summary, checksum: rec.checksum, meta: { name: rec.name, age: rec.age, savedAt: rec.savedAt, assets: rec.assets, regions: rec.regions }, bytes: rec.gzBytes };
    },
    restoreSnapshot: async function (id, opts) {
      var rec = await idbGet(id);
      if (!rec) return bad('스냅샷을 찾을 수 없습니다');
      var r = await importBackup(rec.envelope, opts || {});
      if (r.ok) r.snapshotId = id;
      return r;
    },
    stats: async function () {
      var arr = await idbList(), bytes = 0; for (var i = 0; i < arr.length; i++) bytes += (arr[i].gzBytes || 0);
      return { count: arr.length, bytes: bytes, latest: arr[0] ? { id: arr[0].id, createdAt: arr[0].createdAt, savedAt: arr[0].savedAt, name: arr[0].name, age: arr[0].age, gzBytes: arr[0].gzBytes, checksum: arr[0].checksum && arr[0].checksum.hex } : null };
    }
  };

  /* ── UI 상태/카드 ── */
  var state = { busy: false, msg: '', msgOk: true, preview: null, fileName: '', report: null, reportAt: 0, idbCount: 0, idbLatest: '', _refreshing: false, fallback: null };
  function badgeHtml(rep) {
    if (!rep || !rep.ok) return '<span class="b234-b">⏳ 용량 계산 중…</span>';
    var h = '<span class="b234-b">원본 <b>' + fmtBytes(rep.rawBytes) + '</b></span>'
      + '<span class="b234-b">gzip <b>' + fmtBytes(rep.gzipBytes) + '</b></span>'
      + '<span class="b234-b">압축률 <b>' + rep.ratioPct + '%</b></span>'
      + '<span class="b234-b">저장 ' + fmtBytes(rep.storedBytes) + (rep.storedFormat && rep.storedFormat !== 'empty' ? ' (' + esc(rep.storedFormat) + ')' : '') + '</span>';
    if (state.idbCount > 0) h += '<span class="b234-b">금고 스냅샷 <b>' + state.idbCount + '</b>개</span>';
    return h;
  }
  function refreshIdbStats() {
    if (!idbAvailable()) return Promise.resolve(null);
    return idbMirror.stats().then(function (st) {
      state.idbCount = st.count || 0;
      state.idbLatest = st.latest ? fmtDate(st.latest.createdAt) : '';
      return st;
    }).catch(function () { return null; });
  }
  function scheduleBadgeRefresh(hasGame) {
    if (!hasGame) return;
    if (state.report && (Date.now() - state.reportAt) < 4000) return;
    if (state._refreshing) return;
    state._refreshing = true;
    setTimeout(function () {
      Promise.resolve().then(function () { return capacityReport(); }).then(function (rep) {
        return refreshIdbStats().then(function () { state._refreshing = false; if (rep && rep.ok) { var el = doc() && doc().getElementById('b234-cap-badge'); if (el) el.innerHTML = badgeHtml(rep); } });
      }).catch(function () { state._refreshing = false; });
    }, 40);
  }
  function previewHtml() {
    var p = state.preview; if (!p) return '';
    if (!p.ok) {
      return '<div class="b234-preview bad" id="b234-import-preview">'
        + '<div class="b234-pv-title">❌ 복원할 수 없음' + (state.fileName ? ' — ' + esc(state.fileName) : '') + '</div>'
        + '<div class="b234-row"><span class="k">사유</span><span class="v">' + esc(p.error || '유효하지 않은 백업입니다') + '</span></div>'
        + '<div class="btn-row" style="margin-top:6px"><button type="button" class="btn" data-b234="clear">선택 해제</button></div></div>';
    }
    var m = p.meta || {}, cs = p.checksum || {};
    return '<div class="b234-preview" id="b234-import-preview">'
      + '<div class="b234-pv-title">✅ 검증 통과 — 복원할 수 있습니다' + (state.fileName ? ' <span class="b234-fn">(' + esc(state.fileName) + ')</span>' : '') + '</div>'
      + '<div class="b234-row"><span class="k">버전</span><span class="v">백업 v' + (m.version || 1) + ' · 세이브 ver ' + (m.saveVer || 1) + '</span></div>'
      + '<div class="b234-row"><span class="k">저장 시각</span><span class="v">' + esc(m.savedAt ? fmtDate(m.savedAt) : '-') + '</span></div>'
      + '<div class="b234-row"><span class="k">캐릭터</span><span class="v">' + esc(m.name || '이름없음') + ' · ' + (m.age || 0) + '세 · ' + (m.generation || 1) + '세대</span></div>'
      + '<div class="b234-row"><span class="k">자산·영토</span><span class="v">' + esc(fmtWon(m.assets || 0)) + ' · 영토 ' + (m.regions || 0) + '구역</span></div>'
      + '<div class="b234-row"><span class="k">체크섬</span><span class="v b234-cs" title="' + esc((cs.alg || '') + ' ' + (cs.hex || '')) + '">' + esc((cs.alg || '') + ' ' + shortHex(cs.hex)) + '</span></div>'
      + '<div class="b234-row"><span class="k">파일 크기</span><span class="v">' + fmtBytes(p.gzBytes || p.rawBytes || 0) + ' → 원본 ' + fmtBytes(p.rawBytes || p.stateBytes || 0) + '</span></div>'
      + '<div class="btn-row" style="margin-top:6px"><button type="button" class="btn primary" data-b234="apply"' + (state.busy ? ' disabled' : '') + '>✅ 이 백업으로 복원</button><button type="button" class="btn" data-b234="clear">취소</button></div>'
      + '</div>';
  }
  /* [B304] 공유 실패 시 카드에 띄우는 인페이지 직접 저장 링크(새 user activation 확보) */
  function fallbackHtml() {
    var f = state.fallback; if (!f || !f.url) return '';
    return '<div class="b234-fallback" id="b234-export-fallback"><a class="btn primary b234-dl-link" id="b234-export-direct-link" href="' + esc(f.url) + '" download="' + esc(f.filename) + '" rel="noopener">⬇️ 압축 백업 직접 저장 — ' + esc(f.filename) + ' (' + esc(f.kb) + ')</a><div class="b234-fb-note">자동 다운로드가 시작되지 않았거나 저장 위치를 찾기 어렵다면 위 버튼을 직접 눌러 저장하세요. 파일을 다시 만들지 않고 준비된 백업을 그대로 저장합니다.</div></div>';
  }
  function cardHtml(s) {
    var hasGame = !!(s && s.player);
    var badge = hasGame ? (state.report ? badgeHtml(state.report) : '<span class="b234-b">⏳ 용량 계산 중…</span>') : '<span class="b234-b">진행 중인 게임 없음</span>';
    if (!hasGame && state.idbCount > 0) badge += '<span class="b234-b">금고 스냅샷 <b>' + state.idbCount + '</b>개</span>';
    var snapSub = state.idbCount > 0 ? ('보관 ' + state.idbCount + '개' + (state.idbLatest ? ' · 최근 ' + esc(state.idbLatest) : '')) : (DB_NAME + ' · 수백 MB 대응');
    var h = '<div class="card b234-card" id="b234-storage-card">'
      + '<h3>💾 대용량 저장 · 백업</h3>'
      + '<p class="sub">세이브를 gzip 압축 백업(.rwsave)으로 저장·복원하고, IndexedDB 대용량 금고(' + DB_NAME + ')에 스냅샷을 보관합니다.</p>'
      + '<div class="b234-badge" id="b234-cap-badge">' + badge + '</div>'
      + '<div class="btn-grid b234-btns">'
      + '<button type="button" class="btn primary b234-btn" data-b234="export"' + ((hasGame && !state.busy) ? '' : ' disabled') + '>📥 압축 백업 저장<small>.rwsave 파일 다운로드</small></button>'
      + '<button type="button" class="btn b234-btn" data-b234="pick"' + (state.busy ? ' disabled' : '') + '>📤 백업 불러오기<small>.rwsave / .json 선택</small></button>'
      + '<button type="button" class="btn b234-btn b234-wide" data-b234="snapshot"' + ((hasGame && !state.busy) ? '' : ' disabled') + '>🗄 대용량 금고(IDB)에 스냅샷<small>' + snapSub + '</small></button>'
      + '</div>'
      + '<input type="file" id="b234-import-file" class="b234-file" accept=".rwsave,.gz,.json,application/gzip,application/json" aria-label="압축 백업 파일 선택">'
      + (state.idbCount > 0 ? '<div class="b234-snaprow" id="b234-snaprow"><span class="b234-snapk">🗄 금고 최근 스냅샷</span><span class="b234-snapv">' + esc(state.idbLatest || '-') + ' <button type="button" class="btn sm b234-band" data-b234="restoreLatest"' + (state.busy ? ' disabled' : '') + '>복원</button></span></div>' : '')
      + previewHtml()
      + (state.msg ? '<div class="b234-msg ' + (state.msgOk ? 'good' : 'bad') + '" id="b234-msg">' + esc(state.msg) + '</div>' : '')
      + fallbackHtml()
      + '<div class="note b234-guide">' + GUIDE + '</div>'
      + '</div>';
    scheduleBadgeRefresh(hasGame);
    return h;
  }

  /* ── 동작 ── */
  function isShareCancel(err) { try { var nm = (err && err.name) || ''; var em = errText(err); return nm === 'AbortError' || /abort|cancel/i.test(em); } catch (e0) { return false; } }
  function revokeExportFallback() { try { if (state.fallback && state.fallback.url && root.URL && typeof root.URL.revokeObjectURL === 'function') root.URL.revokeObjectURL(state.fallback.url); } catch (e0) { } try { if (state.fallback && state.fallback.timer) clearTimeout(state.fallback.timer); } catch (e1) { } state.fallback = null; }
  function setExportFallback(url, filename, kb) { revokeExportFallback(); var fb = { url: url, filename: filename, kb: kb, at: Date.now(), timer: 0 }; state.fallback = fb; try { fb.timer = setTimeout(function () { try { if (state.fallback === fb) revokeExportFallback(); } catch (e0) { } }, 15 * 60 * 1000); } catch (e1) { } }
  /* [B304] Blob 자동 다운로드 + 인페이지 직접 저장 링크 — 공유(Web Share) 실패·미지원 시 최종 저장 경로 */
  function blobDownload(ex, kb, errName) {
    try {
      if (typeof Blob !== 'undefined' && root.URL && typeof root.URL.createObjectURL === 'function') {
        var blob = new Blob([ex.bytes], { type: ex.mime });
        var url = root.URL.createObjectURL(blob);
        var a = doc().createElement('a'); a.href = url; a.download = ex.filename; a.rel = 'noopener'; a.style.display = 'none';
        doc().body.appendChild(a);
        var clicked = false; try { a.click(); clicked = true; } catch (e1) { }
        try { if (a.parentNode) a.parentNode.removeChild(a); } catch (e2) { }
        setExportFallback(url, ex.filename, kb);
        var tail = errName ? (' · 공유 오류로 자동 다운로드로 전환(' + errName + ')') : '';
        if (clicked) return Promise.resolve({ ok: true, msg: '⬇️ 압축 백업 다운로드를 시작했습니다 — ' + ex.filename + ' (' + kb + ')' + tail });
      }
    } catch (e3) { }
    return Promise.resolve({ ok: false, msg: '⚠️ 자동 저장이 막혔습니다 — 아래 [⬇️ 압축 백업 직접 저장] 버튼을 눌러 저장하거나 [요약 복사]를 이용하세요.' });
  }
  function webDownload(ex, kb) {
    var nav = root.navigator || {};
    if (typeof nav.share === 'function' && typeof nav.canShare === 'function' && typeof root.File === 'function') {
      try {
        var file = new root.File([ex.bytes], ex.filename, { type: ex.mime });
        var can = false; try { can = !!nav.canShare({ files: [file] }); } catch (eCan) { can = false; }
        if (can) {
          return Promise.resolve().then(function () { return nav.share({ files: [file], title: '리얼월드 압축 세이브 백업' }); }).then(function () {
            return { ok: true, msg: '📥 압축 백업을 내보냈습니다 — ' + ex.filename + ' (' + kb + ')' };
          }, function (err) {
            /* [B304] 사용자 취소(AbortError)만 취소로 처리 — NotAllowedError·SecurityError·TypeError 등은 자동 Blob 다운로드 폴백 */
            if (isShareCancel(err)) return { ok: true, msg: '내보내기를 취소했습니다' };
            return blobDownload(ex, kb, (err && err.name) || 'share-error');
          });
        }
      } catch (e0) { }
    }
    return blobDownload(ex, kb, null);
  }
  function dispatchDownload(ex) {
    var Cap = root.Capacitor, P = (Cap && Cap.Plugins) || {}, FS = P.Filesystem, SH = P.Share;
    var kb = fmtBytes(ex.size);
    if (FS && SH && typeof FS.writeFile === 'function' && typeof SH.share === 'function') {
      return Promise.resolve().then(function () {
        var blob = (typeof Blob !== 'undefined') ? new Blob([ex.bytes], { type: ex.mime }) : ex.bytes;
        return FS.writeFile({ path: ex.filename, data: blob, directory: (FS.Directory && FS.Directory.Cache) || 'CACHE' });
      }).then(function (res) {
        var uri = res && (res.uri || res.path); if (!uri) throw new Error('writeFile 결과에 uri 가 없습니다');
        return SH.share({ title: '리얼월드 압축 세이브 백업', text: ex.filename, files: [uri], dialogTitle: '세이브 백업 저장·보내기' });
      }).then(function () { return { ok: true, msg: '📥 압축 백업을 내보냈습니다 — ' + ex.filename + ' (' + kb + ')' }; }).catch(function (err) {
        if (isShareCancel(err)) return { ok: true, msg: '내보내기를 취소했습니다' };
        /* [B304] 네이티브 공유의 비취소 오류(NotAllowedError·SecurityError·TypeError 등) → 즉시 Blob 다운로드 폴백 */
        return blobDownload(ex, kb, (err && err.name) || 'capacitor-share');
      });
    }
    return webDownload(ex, kb);
  }

  function doExport() {
    if (state.busy) return;
    revokeExportFallback();
    state.busy = true; state.msg = '⏳ 압축 백업을 만드는 중…'; state.msgOk = true; rerender();
    setTimeout(function () {
      exportBackup().then(function (ex) {
        if (!ex.ok) { state.busy = false; state.msg = '❌ ' + (ex.error || '내보내기 실패'); state.msgOk = false; rerender(); toast(state.msg); return; }
        return dispatchDownload(ex).then(function (r) { state.busy = false; state.msgOk = !!r.ok; state.msg = r.msg; rerender(); toast(r.msg); });
      }).catch(function (e) { state.busy = false; state.msg = '❌ 내보내기 실패 — ' + errText(e); state.msgOk = false; rerender(); toast(state.msg); });
    }, 30);
  }

  function onPickFile(file) {
    if (!file) return;
    state.fileName = file.name || 'backup'; state.msg = ''; state.msgOk = true; state.preview = null; state.busy = true; rerender();
    setTimeout(function () {
      var fr; try { fr = new root.FileReader(); } catch (e) { state.busy = false; state.preview = { ok: false, error: '이 환경은 파일 읽기를 지원하지 않습니다' }; rerender(); return; }
      fr.onerror = function () { state.busy = false; state.preview = { ok: false, error: '파일을 읽을 수 없습니다' }; rerender(); };
      fr.onload = function () {
        Promise.resolve().then(function () { return importBackup(fr.result); }).then(function (p) {
          state.busy = false;
          if (p && p.ok) { state.preview = p; state.msg = ''; } else { state.preview = { ok: false, error: (p && (p.error || p.msg)) || '유효하지 않은 백업입니다' }; }
          rerender();
        }).catch(function (e) { state.busy = false; state.preview = { ok: false, error: '검증 중 오류 — ' + errText(e) }; rerender(); });
      };
      try { fr.readAsArrayBuffer(file); } catch (eR) { fr.onload = null; fr.onerror = null; state.busy = false; state.preview = { ok: false, error: '파일 읽기 실패 — ' + errText(eR) }; rerender(); }
    }, 20);
  }

  function doApply() {
    var p = state.preview; if (!p || !p.ok || !p.stateJson) return;
    var A = root.RW_APP, SIM = root.RW_SIM, m = p.meta || {};
    var targetSlot = 0; try { targetSlot = (SIM.getActiveSlot() || SIM.firstEmptySlot() || 1); } catch (e) { targetSlot = 1; }
    var text = '압축 백업(' + (m.name || '이름없음') + ' · ' + (m.age || 0) + '세 · ' + (m.savedAt ? fmtDate(m.savedAt) : '-') + ' 저장 · 순자산 ' + fmtWon(m.assets || 0) + ' · 영토 ' + (m.regions || 0) + '구역 · 체크섬 ' + shortHex(p.checksum && p.checksum.hex) + ')을 활성 슬롯 ' + targetSlot + '에 복원할까요?\n현재 슬롯 저장은 이 백업으로 덮어써집니다.';
    function go() {
      state.busy = true; state.msg = '⏳ 백업을 복원하는 중…'; state.msgOk = true;
      setTimeout(function () {
        var r = applyParsed(p, { slot: targetSlot });
        state.busy = false;
        if (!r.ok) { state.msg = '❌ ' + (r.msg || '복원 실패'); state.msgOk = false; state.preview = null; try { if (A) A.openModal({ type: 'slots' }); } catch (e) { } toast(state.msg); return; }
        var mm = r.meta || {};
        state.preview = null; state.msg = '✅ 복원 완료 — ' + (mm.name || m.name) + ' · ' + ((mm.age != null ? mm.age : m.age) || 0) + '세 (슬롯 ' + r.slot + ')'; state.msgOk = true; state.report = null;
        try { if (A && A.UI) A.UI.modal = null; } catch (e) { }
        try { if (A && typeof A.startSession === 'function') A.startSession(); } catch (e) { }
        toast('📥 압축 백업을 복원했습니다 (슬롯 ' + r.slot + ')');
      }, 30);
    }
    try {
      if (A && typeof A.openModal === 'function') A.openModal({ type: 'confirm', title: '압축 백업 복원', okLabel: '복원', text: text, onOk: go });
      else if (typeof root.confirm === 'function') { if (root.confirm(text)) go(); }
      else { state.msg = '⚠️ 확인 창을 열 수 없어 복원하지 않았습니다'; state.msgOk = false; rerender(); }
    } catch (e) { toast('복원 창을 열 수 없습니다'); }
  }

  function doSnapshot() {
    if (state.busy) return;
    state.busy = true; state.msg = '⏳ 대용량 금고에 스냅샷을 저장하는 중…'; state.msgOk = true; rerender();
    setTimeout(function () {
      idbMirror.saveCurrentSnapshot().then(function (r) {
        state.busy = false;
        if (!r || !r.ok) { state.msg = '❌ ' + ((r && (r.error || r.msg)) || '스냅샷 저장 실패'); state.msgOk = false; rerender(); toast(state.msg); return; }
        state.msg = '🗄 대용량 금고에 스냅샷 저장 완료 — ' + (r.meta.name || '') + ' · ' + (r.meta.age || 0) + '세 · ' + fmtBytes(r.bytes || 0) + ' (DB ' + DB_NAME + ')'; state.msgOk = true; state.idbLatest = fmtDate(r.record.createdAt);
        return refreshIdbStats().then(function () { rerender(); toast(state.msg); });
      }).catch(function (e) { state.busy = false; state.msg = '❌ 금고 저장 실패 — ' + errText(e); state.msgOk = false; rerender(); toast(state.msg); });
    }, 30);
  }

  function doRestoreLatest() {
    if (state.busy) return;
    state.busy = true; state.msg = '⏳ 최근 스냅샷을 불러오는 중…'; state.msgOk = true; rerender();
    idbMirror.list().then(function (arr) {
      state.busy = false;
      if (!arr || !arr.length) { state.msg = '금고에 스냅샷이 없습니다'; state.msgOk = false; rerender(); return; }
      return idbMirror.restoreSnapshot(arr[0].id).then(function (p) {
        if (!p || !p.ok) { state.msg = '❌ ' + ((p && (p.error || p.msg)) || '스냅샷 검증 실패'); state.msgOk = false; rerender(); return; }
        state.fileName = 'IDB 스냅샷 · ' + fmtDate(arr[0].createdAt); state.preview = p; state.msg = ''; rerender();
      });
    }).catch(function (e) { state.busy = false; state.msg = '❌ 금고 읽기 실패 — ' + errText(e); state.msgOk = false; rerender(); });
  }

  function handleAction(act) {
    if (act === 'export') return doExport();
    if (act === 'pick') { var inp = doc() && doc().getElementById('b234-import-file'); if (inp && inp.click) inp.click(); return; }
    if (act === 'snapshot') return doSnapshot();
    if (act === 'restoreLatest') return doRestoreLatest();
    if (act === 'apply') return doApply();
    if (act === 'clear') { state.preview = null; state.msg = ''; state.fileName = ''; rerender(); return; }
  }

  /* ── CSS/이벤트 ── */
  function injectCss() {
    var d = doc(); if (!d || d.getElementById('rw-b234-css')) return;
    try {
      var st = d.createElement('style'); st.id = 'rw-b234-css';
      st.textContent = '.b234-card{overflow:hidden}'
        + '.b234-badge{display:flex;flex-wrap:wrap;gap:4px 6px;margin:4px 0 8px;min-width:0}'
        + '.b234-b{display:inline-flex;align-items:center;gap:3px;max-width:100%;padding:3px 8px;border-radius:99px;background:var(--fill);font-size:11px;line-height:1.3;color:var(--quiet);white-space:normal;word-break:keep-all;overflow-wrap:anywhere}'
        + '.b234-b b{color:var(--text);font-weight:800}'
        + '.b234-btns{margin-top:2px;gap:6px}'
        + '.b234-btn{min-width:0;white-space:normal;word-break:keep-all;overflow-wrap:anywhere;padding:6px 6px;height:auto;min-height:46px;flex-direction:column;gap:2px;font-size:12.5px;line-height:1.25;text-align:center;display:flex;align-items:center;justify-content:center}'
        + '.b234-btn small{display:block;font-size:10.5px;font-weight:600;line-height:1.25;white-space:normal;word-break:keep-all;overflow-wrap:anywhere}'
        + '.b234-wide{grid-column:1/-1}'
        + '.b234-snaprow{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:4px 8px;margin-top:6px;padding:6px 9px;border-radius:10px;background:var(--fill);font-size:11.5px;min-width:0}'
        + '.b234-snapk{color:var(--quiet);font-weight:700}'
        + '.b234-snapv{display:inline-flex;align-items:center;gap:6px;min-width:0;font-weight:600;overflow-wrap:anywhere}'
        + '.b234-band{min-height:32px;height:32px;padding:0 10px;font-size:11.5px;flex:0 0 auto}'
        + '.b234-file{position:absolute;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden}'
        + '.b234-preview{margin-top:8px;padding:9px 10px;border:1px solid var(--fill2);border-radius:12px;background:var(--fill);min-width:0}'
        + '.b234-preview.bad{border-color:rgba(248,113,113,.45)}'
        + '.b234-pv-title{font-weight:800;font-size:12px;margin-bottom:4px;line-height:1.35;word-break:keep-all;overflow-wrap:anywhere}'
        + '.b234-fn{font-weight:600;color:var(--quiet);word-break:break-all}'
        + '.b234-row{display:flex;justify-content:space-between;gap:8px;padding:2px 0;font-size:11.5px;min-width:0}'
        + '.b234-row .k{flex:0 0 auto;color:var(--quiet);min-width:56px}'
        + '.b234-row .v{min-width:0;text-align:right;font-weight:600;overflow-wrap:anywhere;word-break:break-word}'
        + '.b234-cs{font-variant-numeric:tabular-nums;word-break:break-all}'
        + '.b234-msg{margin-top:8px;font-size:12px;line-height:1.4;padding:7px 9px;border-radius:10px;background:var(--fill);overflow-wrap:anywhere}'
        + '.b234-msg.good{color:#6EE7B7}.b234-msg.bad{color:#FCA5A5}'
        + '.b234-guide{margin-top:6px;font-size:11.5px}'
        + '.b234-fallback{margin-top:8px;padding:8px 10px;border:1px solid var(--fill2);border-radius:12px;background:var(--fill);min-width:0}'
        + '.b234-dl-link{display:flex;width:100%;height:auto;min-height:46px;padding:7px 10px;margin:0;text-decoration:none;font-size:12.5px;line-height:1.3;white-space:normal;word-break:keep-all;overflow-wrap:anywhere;text-align:center}'
        + '.b234-fb-note{margin-top:5px;font-size:11.5px;line-height:1.4;color:var(--quiet);word-break:keep-all;overflow-wrap:anywhere}';
      d.head.appendChild(st);
    } catch (e) { }
  }
  function installListeners() {
    var d = doc(); if (!d || d.__b234Click) return; d.__b234Click = true;
    d.addEventListener('click', function (e) {
      var t = e.target; var el = null;
      try { el = t && t.closest ? t.closest('[data-b234]') : null; } catch (eC) { el = null; }
      if (!el) return;
      var act = el.getAttribute('data-b234');
      if (!act || el.disabled) return;
      try { e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); } catch (eS) { }
      handleAction(act, el);
    }, true);
    d.addEventListener('change', function (e) {
      var t = e.target;
      if (!t || t.id !== 'b234-import-file') return;
      var f = t.files && t.files[0];
      try { t.value = ''; } catch (eR) { }
      if (f) onPickFile(f);
    }, true);
  }
  function boot() { injectCss(); installListeners(); }
  if (doc()) { if (doc().readyState === 'loading') { doc().addEventListener('DOMContentLoaded', boot); } else boot(); }

  /* ── 공개 API ── */
  var API = {
    __b234: true, version: VERSION, ENV_FORMAT: ENV_FORMAT, ENV_VERSION: ENV_VERSION, DB_NAME: DB_NAME, STORE: STORE,
    SAVE_KEY_FAMILIES: SAVE_KEY_FAMILIES,
    exportBackup: exportBackup,
    parseBackup: parseBackup,
    importBackup: importBackup,
    applyParsed: applyParsed,
    capacityReport: capacityReport,
    inspectSlot: inspectSlot,
    verifyAllSlots: verifyAllSlots,
    listSaveKeys: listSaveKeys,
    idbMirror: idbMirror,
    cardHtml: cardHtml,
    handleAction: handleAction,
    dispatchDownload: dispatchDownload,
    revokeExportFallback: revokeExportFallback,
    get state() { return state; },
    _debug: { utf8Encode: utf8Encode, utf8Decode: utf8Decode, gzipBytes: gzipBytes, gunzipBytes: gunzipBytes, gzipStored: gzipStored, gunzipStored: gunzipStored, checksumOf: checksumOf, checksumSync: checksumSync, crc32Hex: crc32Hex, fmtOf: fmtOf, fmtBytes: fmtBytes, shortHex: shortHex }
  };
  root.RW_STORAGE_B234 = API;
})(typeof window !== 'undefined' ? window : globalThis);
