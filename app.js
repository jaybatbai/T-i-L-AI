// ==========================================
// CẤU HÌNH TRUYỀN THÔNG THỜI GIAN THỰC (REALTIME ENGINE)
// ==========================================
// Lưu ý về ntfy.sh (tài khoản ẩn danh):
//  - Tối đa 250 tin nhắn / ngày cho MỖI ĐỊA CHỈ IP (mọi máy dùng chung Wi-Fi tính chung).
//  - Mỗi tin tối đa 4096 byte; lớn hơn sẽ bị chuyển thành file đính kèm.
// Vì vậy: trạng thái được nén, chỉ gửi vài dòng log gần nhất, gom nhiều thay đổi
// thành một lần gửi, và không dùng heartbeat định kỳ.
const REALTIME_ENDPOINT = 'https://ntfy.sh';
const REALTIME_WS_ENDPOINT = 'wss://ntfy.sh';
const TOPIC_PREFIX = 'whoami_v8_room_';

const MAX_MESSAGE_BYTES = 3900;
const STATE_LOG_TAILS = [12, 8, 4, 2, 0];
const BROADCAST_DEBOUNCE_MS = 250;
const AWAY_GRACE_MS = 20000;
const WS_IDLE_TIMEOUT_MS = 110000; // ntfy gửi keepalive mỗi 45 giây
const BEACON_REFRESH_MS = 30000;
const REACTION_COOLDOWN_MS = 1500;
const CLIENT_JOIN_TIMEOUT_MS = 12000;

const ALLOWED_REACTIONS = ['😂', '🔥', '🤡', '👏', '😱', '💩'];
const QUESTION_ANSWERS = ['YES', 'NO', 'UNKNOWN'];
const GUESS_ANSWERS = ['CORRECT', 'WRONG'];
const MAX_NAME_LEN = 18;
const MAX_QUESTION_LEN = 160;
const MAX_GUESS_LEN = 60;

let roomWs = null;
let wsIntentionalClose = false;
let wsReconnectAttempts = 0;
let wsReconnectTimer = null;
let wsIdleTimer = null;
let wsHandlers = null;
let wsMessageQueue = Promise.resolve();
let lastNtfyMessageId = null;
let leavingIntentionally = false;

function getRoomTopic(code) {
  return `${TOPIC_PREFIX}${code.trim().toLowerCase()}`;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanText(value, maxLen) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function randomId(prefix) {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return prefix + '_' + Array.from(bytes, b => (b % 36).toString(36)).join('');
}

function isValidId(id) {
  return typeof id === 'string' && /^(host|user)_[a-z0-9]{6,16}$/.test(id);
}

function byteLength(str) {
  return new TextEncoder().encode(str).length;
}

// ------------------------------------------
// MÃ HOÁ (WebCrypto): ECDH để trao khoá, AES-GCM để mã hoá, ECDSA để ký
// ------------------------------------------
const textEnc = new TextEncoder();
const textDec = new TextDecoder();
const ECDH_ALG = { name: 'ECDH', namedCurve: 'P-256' };
const ECDSA_ALG = { name: 'ECDSA', namedCurve: 'P-256' };
const ECDSA_SIGN = { name: 'ECDSA', hash: 'SHA-256' };

const b64 = {
  enc(buf) {
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(s);
  },
  dec(str) {
    const s = atob(str);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
};

function isCryptoSupported() {
  return !!(window.crypto && window.crypto.subtle && window.isSecureContext !== false);
}

async function generateIdentity(withSigning) {
  const ecdh = await crypto.subtle.generateKey(ECDH_ALG, true, ['deriveKey']);
  const identity = {
    ecdhPriv: ecdh.privateKey,
    ecdhPub: b64.enc(await crypto.subtle.exportKey('raw', ecdh.publicKey))
  };
  if (withSigning) {
    const sign = await crypto.subtle.generateKey(ECDSA_ALG, true, ['sign', 'verify']);
    identity.signPriv = sign.privateKey;
    identity.signPub = b64.enc(await crypto.subtle.exportKey('raw', sign.publicKey));
  }
  return identity;
}

async function exportIdentity(identity) {
  const out = {
    ecdhPriv: await crypto.subtle.exportKey('jwk', identity.ecdhPriv),
    ecdhPub: identity.ecdhPub
  };
  if (identity.signPriv) {
    out.signPriv = await crypto.subtle.exportKey('jwk', identity.signPriv);
    out.signPub = identity.signPub;
  }
  return out;
}

async function importIdentity(data) {
  const identity = {
    ecdhPriv: await crypto.subtle.importKey('jwk', data.ecdhPriv, ECDH_ALG, true, ['deriveKey']),
    ecdhPub: data.ecdhPub
  };
  if (data.signPriv) {
    identity.signPriv = await crypto.subtle.importKey('jwk', data.signPriv, ECDSA_ALG, true, ['sign']);
    identity.signPub = data.signPub;
  }
  return identity;
}

async function deriveSharedKey(myPriv, theirPubB64) {
  const pub = await crypto.subtle.importKey('raw', b64.dec(theirPubB64), ECDH_ALG, false, []);
  return crypto.subtle.deriveKey(
    { name: 'ECDH', public: pub },
    myPriv,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

// Dữ liệu bổ sung (AAD) gắn ciphertext với phòng, chiều gửi và người chơi,
// để không thể lấy tin của chiều này phát lại thành tin của chiều kia.
function cipherContext(direction, playerId) {
  return textEnc.encode(`${currentRoomCode}|${direction}|${playerId}`);
}

async function encryptJson(key, obj, aad) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad },
    key,
    textEnc.encode(JSON.stringify(obj))
  );
  return { iv: b64.enc(iv), ct: b64.enc(ct) };
}

async function decryptJson(key, { iv, ct }, aad) {
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64.dec(iv), additionalData: aad },
    key,
    b64.dec(ct)
  );
  return JSON.parse(textDec.decode(plain));
}

async function importVerifyKey(pubB64) {
  return crypto.subtle.importKey('raw', b64.dec(pubB64), ECDSA_ALG, false, ['verify']);
}

async function signString(priv, str) {
  return b64.enc(await crypto.subtle.sign(ECDSA_SIGN, priv, textEnc.encode(str)));
}

async function verifyString(verifyKey, sigB64, str) {
  try {
    if (typeof sigB64 !== 'string') return false;
    return await crypto.subtle.verify(ECDSA_SIGN, verifyKey, b64.dec(sigB64), textEnc.encode(str));
  } catch (e) {
    return false;
  }
}

async function keyFingerprint(pubB64) {
  const digest = await crypto.subtle.digest('SHA-256', b64.dec(pubB64));
  return b64.enc(digest).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 16);
}

// ------------------------------------------
// NÉN DỮ LIỆU (để trạng thái luôn dưới giới hạn 4096 byte của ntfy)
// ------------------------------------------
const canDecompress = typeof DecompressionStream !== 'undefined';
const canCompress = typeof CompressionStream !== 'undefined';

async function deflateToB64(str) {
  const stream = new Blob([str]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return b64.enc(await new Response(stream).arrayBuffer());
}

async function inflateFromB64(data) {
  const stream = new Blob([b64.dec(data)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

// ------------------------------------------
// GỬI TIN (có kiểm tra kết quả và thử lại)
// ------------------------------------------
let lastPublishWarningAt = 0;

function warnPublishProblem(message) {
  const now = Date.now();
  if (now - lastPublishWarningAt < 8000) return;
  lastPublishWarningAt = now;
  showToast(message);
}

async function publishRaw(body, { retries = 2 } = {}) {
  if (!currentRoomCode) return false;
  if (byteLength(body) > 4000) {
    console.error('Tin nhắn quá lớn, không gửi:', byteLength(body), 'byte');
    return false;
  }

  const url = `${REALTIME_ENDPOINT}/${getRoomTopic(currentRoomCode)}`;
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { method: 'POST', body });
      if (res.ok) return true;

      let code = 0;
      try { code = (await res.json()).code || 0; } catch (e) {}
      console.error('Publish failed:', res.status, code);

      if (res.status === 429 && code === 42908) {
        warnPublishProblem('ntfy.sh đã hết hạn mức 250 tin/ngày cho mạng này. Hãy thử mạng khác hoặc chờ sang ngày mới.');
        return false;
      }
      if (res.status !== 429 && res.status < 500) {
        warnPublishProblem(`Máy chủ từ chối tin nhắn (lỗi ${res.status}).`);
        return false;
      }
    } catch (e) {
      console.error('Publish error:', e);
    }

    if (attempt >= retries) {
      warnPublishProblem('Không gửi được dữ liệu tới máy chủ, hãy kiểm tra mạng!');
      return false;
    }
    await sleep(1000 * Math.pow(2, attempt));
  }
}

function withTimeout(promise, ms) {
  return Promise.race([promise, sleep(ms).then(() => false)]);
}

// Gửi khi trang đang đóng: phải đồng bộ nên dùng sendBeacon với nội dung đã chuẩn bị sẵn.
function publishBeacon(body) {
  if (!body || !currentRoomCode) return;
  const url = `${REALTIME_ENDPOINT}/${getRoomTopic(currentRoomCode)}`;
  try {
    if (navigator.sendBeacon && navigator.sendBeacon(url, body)) return;
  } catch (e) {}
  try {
    fetch(url, { method: 'POST', body, keepalive: true });
  } catch (e) {}
}

// ------------------------------------------
// NHẬN TIN (WebSocket, tự kết nối lại, không mất tin nhờ tham số since)
// ------------------------------------------
function connectRoomSocket({ since = null, onOpen, onMessage }) {
  closeRoomSocket();
  wsIntentionalClose = false;
  wsReconnectAttempts = 0;
  wsHandlers = { onOpen, onMessage };
  openRoomSocket(since, false);
}

function openRoomSocket(since, isReconnect) {
  const topic = getRoomTopic(currentRoomCode);
  const query = since ? `?since=${encodeURIComponent(since)}` : '';
  const ws = new WebSocket(`${REALTIME_WS_ENDPOINT}/${topic}/ws${query}`);
  roomWs = ws;

  ws.onopen = () => {
    if (ws !== roomWs) return;
    wsReconnectAttempts = 0;
    setStatusBanner('connection', null);
    resetSocketIdleTimer();
    if (wsHandlers && wsHandlers.onOpen) wsHandlers.onOpen(isReconnect);
  };

  ws.onmessage = (event) => {
    if (ws !== roomWs) return;
    resetSocketIdleTimer();

    let data;
    try {
      data = JSON.parse(event.data);
    } catch (e) {
      console.warn('Không đọc được gói tin ntfy:', e);
      return;
    }
    if (data.event !== 'message') return;
    if (data.id) lastNtfyMessageId = data.id;

    wsMessageQueue = wsMessageQueue
      .then(async () => {
        let text = data.message;
        if (data.attachment && data.attachment.url) {
          // ntfy biến tin > 4096 byte thành file đính kèm: tải nội dung về
          if ((data.attachment.size || 0) > 65536) return;
          const res = await fetch(data.attachment.url);
          if (!res.ok) throw new Error('Không tải được tin đính kèm: ' + res.status);
          text = await res.text();
        }
        let msg;
        try {
          msg = JSON.parse(text);
        } catch (e) {
          console.warn('Bỏ qua tin không hợp lệ:', e);
          return;
        }
        if (!msg || typeof msg !== 'object') return;
        if (wsHandlers && wsHandlers.onMessage) {
          await wsHandlers.onMessage(msg, { time: data.time || 0 });
        }
      })
      .catch(e => console.error('Lỗi xử lý tin nhắn:', e))
      .then(() => persistCurrentSession());
  };

  ws.onerror = () => {
    // onclose sẽ được gọi ngay sau đó và lo việc kết nối lại
  };

  ws.onclose = () => {
    if (ws !== roomWs) return;
    clearTimeout(wsIdleTimer);
    if (wsIntentionalClose) return;
    scheduleSocketReconnect();
  };
}

function scheduleSocketReconnect() {
  if (wsIntentionalClose || wsReconnectTimer) return;
  const delay = Math.min(15000, 1000 * Math.pow(2, wsReconnectAttempts));
  wsReconnectAttempts++;
  setStatusBanner('connection', 'Mất kết nối máy chủ, đang kết nối lại...');
  wsReconnectTimer = setTimeout(() => {
    wsReconnectTimer = null;
    if (!wsIntentionalClose) openRoomSocket(lastNtfyMessageId, true);
  }, delay);
}

function resetSocketIdleTimer() {
  clearTimeout(wsIdleTimer);
  wsIdleTimer = setTimeout(() => {
    // Không nhận được gì (kể cả keepalive) quá lâu: coi như kết nối đã chết
    const dead = roomWs;
    roomWs = null;
    try { if (dead) dead.close(); } catch (e) {}
    scheduleSocketReconnect();
  }, WS_IDLE_TIMEOUT_MS);
}

function reconnectSocketNowIfNeeded() {
  if (wsIntentionalClose || !wsHandlers) return;
  if (roomWs && (roomWs.readyState === WebSocket.OPEN || roomWs.readyState === WebSocket.CONNECTING)) return;
  clearTimeout(wsReconnectTimer);
  wsReconnectTimer = null;
  wsReconnectAttempts = 0;
  openRoomSocket(lastNtfyMessageId, true);
}

function closeRoomSocket() {
  wsIntentionalClose = true;
  clearTimeout(wsReconnectTimer);
  wsReconnectTimer = null;
  clearTimeout(wsIdleTimer);
  if (roomWs) {
    const ws = roomWs;
    roomWs = null;
    try { ws.close(); } catch (e) {}
  }
  wsHandlers = null;
}

// ------------------------------------------
// THANH THÔNG BÁO TRẠNG THÁI KẾT NỐI
// ------------------------------------------
const statusBannerMessages = {};
const STATUS_BANNER_ORDER = ['connection', 'host'];

function setStatusBanner(key, text) {
  if (text) statusBannerMessages[key] = text;
  else delete statusBannerMessages[key];

  let banner = document.getElementById('status-banner');
  const activeKey = STATUS_BANNER_ORDER.find(k => statusBannerMessages[k]);

  if (!activeKey) {
    if (banner) banner.classList.add('hidden');
    return;
  }

  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'status-banner';
    banner.className = 'fixed top-14 left-1/2 -translate-x-1/2 z-[60] max-w-[92vw] px-3 py-2 rounded-2xl bg-rose-600/95 text-white text-xs font-bold shadow-2xl border border-rose-400/50 flex items-center gap-2';
    banner.innerHTML = '<span id="status-banner-text"></span><button onclick="leaveRoom()" class="px-2 py-0.5 rounded-lg bg-slate-950/40 hover:bg-slate-950/60 text-[11px] font-bold flex-shrink-0">Rời phòng</button>';
    document.body.appendChild(banner);
  }
  banner.classList.remove('hidden');
  const textEl = document.getElementById('status-banner-text');
  if (textEl) textEl.textContent = statusBannerMessages[activeKey];
}

// ==========================================
// HỆ THỐNG ÂM THANH & RUNG PHẢN HỒI (SOUND & HAPTIC)
// ==========================================
class FeedbackEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) this.ctx = new AudioContextClass();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  vibrate(pattern) {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch (e) {}
    }
  }

  playTone(freq, type, duration, gainVal = 0.1, delay = 0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    try {
      setTimeout(() => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

        gain.gain.setValueAtTime(gainVal, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + duration);
      }, delay);
    } catch (e) {
      console.warn('Audio play error', e);
    }
  }

  tick() {
    this.playTone(800, 'sine', 0.08, 0.05);
    this.vibrate(40);
  }

  yourTurn() {
    this.init();
    if (!this.muted && this.ctx) {
      this.playTone(523.25, 'triangle', 0.1, 0.15);
      this.playTone(659.25, 'triangle', 0.15, 0.15, 100);
    }
    this.vibrate([120, 80, 120]);
  }

  success() {
    this.init();
    if (!this.muted && this.ctx) {
      this.playTone(587.33, 'triangle', 0.12, 0.15);
      this.playTone(880, 'triangle', 0.25, 0.2, 100);
    }
    this.vibrate([80, 60, 160]);
  }

  fail() {
    this.init();
    if (!this.muted && this.ctx) {
      this.playTone(220, 'sawtooth', 0.2, 0.15);
      this.playTone(174.61, 'sawtooth', 0.35, 0.15, 150);
    }
    this.vibrate(250);
  }

  pop() {
    this.playTone(400, 'sine', 0.05, 0.08);
  }

  victory(characterName = '') {
    this.init();
    this.vibrate([100, 50, 100, 50, 200]);
    if (this.muted || !this.ctx) return;

    const themeKey = getThemeKeyByCharacter(characterName);

    if (themeKey === 'ANIME' || themeKey === 'GAME') {
      const notes = [440, 554.37, 659.25, 880, 1108.73, 1318.51];
      notes.forEach((freq, idx) => {
        this.playTone(freq, 'square', 0.12, 0.1, idx * 80);
      });
    } else if (themeKey === 'HEROES' || themeKey === 'SPORTS') {
      const notes = [392, 523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        this.playTone(freq, 'sawtooth', 0.25, 0.12, idx * 110);
      });
    } else if (themeKey === 'MEME' || themeKey === 'STREAMER') {
      const notes = [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        this.playTone(freq, 'sine', 0.1, 0.12, idx * 70);
      });
    } else if (themeKey === 'CARTOON') {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      notes.forEach((freq, idx) => {
        this.playTone(freq, 'triangle', 0.22, 0.14, idx * 100);
      });
    } else {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        this.playTone(freq, 'triangle', 0.3, 0.15, idx * 120);
      });
    }
  }
}

const sound = new FeedbackEngine();

function getThemeKeyByCharacter(characterName) {
  if (!characterName) return 'SHOWBIZ';
  if (window.PRESET_THEMES) {
    for (const key of Object.keys(window.PRESET_THEMES)) {
      const list = window.PRESET_THEMES[key].list;
      if (list && list.some(name => name.toLowerCase() === characterName.toLowerCase())) {
        return key;
      }
    }
  }
  return 'SHOWBIZ';
}

// ==========================================
// ẢNH NHÂN VẬT
// Ảnh của một nhân vật lấy theo thứ tự ưu tiên:
// 1. Link ảnh chủ phòng tự gắn (Kho nhân vật): đi kèm nhân vật theo đúng đường của nhân vật
//    (mã hoá riêng từng người), chỉ có trong phòng của chủ phòng đó.
// 2. Kho ảnh chung: Google Sheet do chủ game quản lý (link đặt trong config.js), mọi máy đều đọc.
// 3. images.js (tự sinh bởi scripts/build-images.js): ảnh có giấy phép tự do trên Wikimedia Commons,
//    kèm tác giả và giấy phép.
// Không có ảnh nào thì hiện chữ cái đầu của tên.
// Chỉ hiện ảnh cho nhân vật mà người xem được phép thấy: '???' là nhân vật của chính mình.
// ==========================================
const IMAGE_ORIGINAL_BASE = 'https://upload.wikimedia.org/wikipedia/';
const IMAGE_THUMB_BASE = 'https://thumb.wikimedia.org/wikipedia/';
const CUSTOM_IMAGE_MAX_LENGTH = 300; // link dài làm tin nhắn ntfy (tối đa ~4 KB) vượt giới hạn
const SHARED_IMAGE_MAX_LENGTH = 1000; // link trong kho ảnh chung không đi qua ntfy nên được dài hơn
const failedImageUrls = new Set();
let characterImageIndex = null;
let shownImageEntries = [];

function normalizeCharKey(name) {
  return String(name || '').normalize('NFC').trim().toLowerCase();
}

// Link trang xem ảnh trên Google Drive -> link ảnh thu nhỏ hiện được trong thẻ <img>
// (ảnh phải bật chia sẻ "Bất kỳ ai có đường liên kết")
function driveImageLink(url) {
  if (url.hostname !== 'drive.google.com') return null;
  const m = /^\/file\/d\/([\w-]+)/.exec(url.pathname);
  const id = m ? m[1] : (/^\/(open|uc)$/.test(url.pathname) ? url.searchParams.get('id') : null);
  return id && /^[\w-]{10,}$/.test(id) ? `https://drive.google.com/thumbnail?id=${id}&sz=w600` : null;
}

// Link ảnh tự thêm: chỉ nhận https, không khoảng trắng hay ký tự lạ, không quá dài.
// Dùng khi chủ phòng nhập, khi người chơi nhận link từ chủ phòng, và khi đọc kho ảnh chung.
function sanitizeImageUrl(value, maxLength = CUSTOM_IMAGE_MAX_LENGTH) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text || text.length > maxLength || /[\s"'<>\\`]/.test(text)) return null;
  let url;
  try {
    url = new URL(text);
  } catch (e) {
    return null;
  }
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return null;
  const href = driveImageLink(url) || url.href;
  return href.length <= maxLength ? href : null;
}

// "Tên | link ảnh" -> { name, url }; url = null nếu không có link hoặc link không hợp lệ
function parseNameWithImage(text) {
  const raw = String(text || '');
  const bar = raw.indexOf('|');
  if (bar < 0) return { name: raw.trim(), url: null, hasLink: false };
  const link = raw.slice(bar + 1).trim();
  return { name: raw.slice(0, bar).trim(), url: sanitizeImageUrl(link), hasLink: link !== '' };
}

function imageHostName(url) {
  try {
    return new URL(url).hostname;
  } catch (e) {
    return '';
  }
}

function imageFilePage(path) {
  const parts = path.split('/');
  const file = parts[1] === 'thumb' ? parts[4] : parts[3];
  const host = parts[0] === 'commons' ? 'commons.wikimedia.org' : `${parts[0]}.wikipedia.org`;
  return `https://${host}/wiki/File:${file}`;
}

// Tâm khung khi cắt ảnh thành ô vuông: mặc định lấy phần trên (mặt người), images.js có thể ghi riêng "X% Y%"
const DEFAULT_IMAGE_POS = '50% 25%';
const IMAGE_POS_RE = /^(100|\d{1,2})% (100|\d{1,2})%$/;

// customUrl: link ảnh chủ phòng gắn cho nhân vật (nếu có), ưu tiên nhất; sau đó đến kho ảnh chung,
// cuối cùng là ảnh có sẵn trong images.js
function getCharacterImage(name, customUrl) {
  if (!isRevealedCharacter(name)) return null;
  const custom = sanitizeImageUrl(customUrl);
  if (custom && !failedImageUrls.has(custom)) {
    return { src: custom, custom: true, host: imageHostName(custom), pos: DEFAULT_IMAGE_POS };
  }
  const builtin = builtinCharacterImage(name);
  const key = normalizeCharKey(name);
  if (sharedImages.has(key)) {
    const link = sharedImages.get(key);
    if (!link) return null; // kho chung cố ý để trống: không hiện ảnh
    // Vẫn là ảnh có sẵn: giữ tác giả, giấy phép và tâm khung
    if (builtin && builtin.src === link) return builtin;
    if (!failedImageUrls.has(link)) return { src: link, shared: true, host: imageHostName(link), pos: DEFAULT_IMAGE_POS };
    // Link trong kho chung không mở được: dùng ảnh có sẵn
  }
  return builtin;
}

// Ảnh có sẵn trong images.js (Wikimedia Commons, kèm tác giả và giấy phép)
function builtinCharacterImage(name) {
  if (!characterImageIndex) {
    characterImageIndex = new Map();
    const table = window.CHARACTER_IMAGES || {};
    Object.keys(table).forEach(key => {
      const entry = table[key];
      if (Array.isArray(entry) && typeof entry[0] === 'string' && /^(commons|vi|en)\/[^\s"'<>\\]+$/.test(entry[0])) {
        characterImageIndex.set(normalizeCharKey(key), entry);
      }
    });
  }
  const entry = characterImageIndex.get(normalizeCharKey(name));
  if (!entry) return null;
  const src = (entry[0].split('/')[1] === 'thumb' ? IMAGE_THUMB_BASE : IMAGE_ORIGINAL_BASE) + entry[0];
  if (failedImageUrls.has(src)) return null;
  return {
    src,
    author: String(entry[1] || 'Không rõ'),
    license: String(entry[2] || ''),
    page: imageFilePage(entry[0]),
    pos: typeof entry[3] === 'string' && IMAGE_POS_RE.test(entry[3]) ? entry[3] : DEFAULT_IMAGE_POS
  };
}

// ==========================================
// KHO ẢNH CHUNG (Google Sheet, link trong config.js)
// Mỗi lần mở trang, game đọc tab đầu của Sheet: cột "Tên nhân vật" và "Link ảnh".
// Bản đọc được lưu lại trong máy để lần sau hiện ngay, và vẫn dùng được khi không tải được Sheet.
// ==========================================
const STORAGE_KEY_SHARED_IMAGES = 'whoami_shared_image_sheet_v1';
const SHARED_SHEET_TIMEOUT_MS = 15000;
let sharedImages = new Map(); // tên đã chuẩn hoá -> link ảnh ('' = cố ý để trống)
let sharedImageStatus = { state: 'off' }; // off | loading | ok | error

// Link chia sẻ Google Sheet -> link tải tab đầu dưới dạng CSV (bỏ qua #gid để luôn đọc tab đầu).
// Dùng /export chứ không dùng /gviz: /gviz chỉ trả các dòng đang hiện, nên khi chủ game để bật
// bộ lọc (filter) trong Sheet thì game mất hết các dòng bị ẩn. /export luôn trả đủ mọi dòng.
function sharedSheetCsvUrl(link) {
  const m = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]{20,})(?:[/?#]|$)/.exec(String(link || '').trim());
  return m ? `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv` : null;
}

// Tiêu đề cột không dấu, chữ thường: "Link ảnh" -> "link anh"
function sheetHeaderKey(text) {
  return String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

// CSV của Sheet -> { map, bad } (bad = số link không hợp lệ, bị bỏ qua); null nếu thiếu cột
function parseSharedImageSheet(text) {
  const grid = parseCSV(String(text || ''));
  if (!grid.length) return null;
  const headers = grid[0].map(sheetHeaderKey);
  const nameCol = headers.findIndex(h => h === 'ten nhan vat' || h === 'ten');
  const linkCol = headers.findIndex(h => /\b(link|url)\b/.test(h));
  if (nameCol < 0 || linkCol < 0) return null;
  const map = new Map();
  let bad = 0;
  for (let r = 1; r < grid.length; r++) {
    const name = (grid[r][nameCol] || '').trim();
    if (!name) continue;
    const key = normalizeCharKey(name);
    const raw = (grid[r][linkCol] || '').trim();
    if (!raw) {
      if (!map.has(key)) map.set(key, '');
      continue;
    }
    const url = sanitizeImageUrl(raw, SHARED_IMAGE_MAX_LENGTH);
    if (url) map.set(key, url);
    else bad++;
  }
  return { map, bad };
}

function sharedImageLinkCount(map) {
  let n = 0;
  map.forEach(url => { if (url) n++; });
  return n;
}

// Thay bảng ảnh của kho chung; trả về true nếu có thay đổi
function setSharedImages(map) {
  const changed = JSON.stringify([...sharedImages]) !== JSON.stringify([...map]);
  sharedImages = map;
  return changed;
}

function readSharedImageCache(csvUrl) {
  try {
    const cached = JSON.parse(localStorage.getItem(STORAGE_KEY_SHARED_IMAGES) || 'null');
    if (!cached || cached.src !== csvUrl || !Array.isArray(cached.entries)) return null;
    const map = new Map();
    cached.entries.forEach(item => {
      if (!Array.isArray(item) || typeof item[0] !== 'string' || typeof item[1] !== 'string') return;
      if (item[1] === '') map.set(item[0], '');
      else {
        const url = sanitizeImageUrl(item[1], SHARED_IMAGE_MAX_LENGTH);
        if (url) map.set(item[0], url);
      }
    });
    return { map, at: Number(cached.at) || 0, bad: Number(cached.bad) || 0 };
  } catch (e) {
    return null;
  }
}

function formatSharedImageTime(at) {
  if (!at) return '';
  const d = new Date(at);
  const time = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? time : `${time} ngày ${d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}`;
}

// Dòng trạng thái kho ảnh chung: dưới "Kho nhân vật" của chủ phòng và trong bảng Nguồn ảnh
function sharedImageStatusText() {
  const s = sharedImageStatus;
  if (s.state === 'off') return '';
  if (s.state === 'loading') return 'Kho ảnh chung: đang tải Google Sheet...';
  const bad = s.bad ? `, bỏ qua ${s.bad} link không hợp lệ` : '';
  if (s.state === 'ok') return `Kho ảnh chung: ${s.count} ảnh từ Google Sheet (cập nhật ${formatSharedImageTime(s.at)}${bad})`;
  const fallback = s.cachedAt
    ? `đang dùng bản lưu lúc ${formatSharedImageTime(s.cachedAt)} (${s.count} ảnh)`
    : 'đang dùng ảnh có sẵn';
  return `Kho ảnh chung: ${s.error || 'không tải được Google Sheet'}, ${fallback}`;
}

function renderSharedImageStatus() {
  const text = sharedImageStatusText();
  const warn = sharedImageStatus.state === 'error';
  ['shared-images-badge', 'shared-images-status'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('hidden', !text);
    el.classList.toggle('text-amber-400', warn);
    el.classList.toggle('text-slate-500', !warn);
  });
}

// Vẽ lại màn chơi (và bảng Nguồn ảnh nếu đang mở) khi kho ảnh chung đổi
function refreshCharacterImages() {
  if (isHost && serverState) renderHostView();
  else if (!isHost && clientLastPublicState) renderClientView();
  const modal = document.getElementById('modal-image-credits');
  if (modal && !modal.classList.contains('hidden')) openImageCredits();
}

async function loadSharedImageSheet() {
  const link = typeof window.SHARED_IMAGE_SHEET_URL === 'string' ? window.SHARED_IMAGE_SHEET_URL.trim() : '';
  if (!link) {
    sharedImageStatus = { state: 'off' };
    renderSharedImageStatus();
    return;
  }
  const csvUrl = sharedSheetCsvUrl(link);
  if (!csvUrl) {
    sharedImageStatus = { state: 'error', error: 'link Google Sheet trong config.js không đúng dạng', count: 0 };
    renderSharedImageStatus();
    return;
  }

  // Bản đã lưu: hiện ngay, không chờ mạng
  const cached = readSharedImageCache(csvUrl);
  if (cached && setSharedImages(cached.map)) refreshCharacterImages();
  sharedImageStatus = { state: 'loading' };
  renderSharedImageStatus();

  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), SHARED_SHEET_TIMEOUT_MS) : null;
  try {
    let res;
    try {
      res = await fetch(csvUrl, { cache: 'no-store', credentials: 'omit', signal: ctrl ? ctrl.signal : undefined });
    } catch (e) {
      throw new Error('không tải được Google Sheet (Sheet chưa bật chia sẻ công khai, hoặc mất mạng)');
    }
    // Sheet chưa chia sẻ công khai: Google trả 401/403 kèm trang đăng nhập
    if (res.status === 401 || res.status === 403 || (res.ok && !/csv/i.test(res.headers.get('content-type') || ''))) {
      throw new Error('Google Sheet chưa bật chia sẻ "Bất kỳ ai có đường liên kết"');
    }
    if (!res.ok) throw new Error(`không tải được Google Sheet (lỗi ${res.status})`);
    const parsed = parseSharedImageSheet(await res.text());
    if (!parsed) throw new Error('tab đầu của Sheet thiếu cột "Tên nhân vật" hoặc "Link ảnh"');
    const at = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY_SHARED_IMAGES, JSON.stringify({ src: csvUrl, at, bad: parsed.bad, entries: [...parsed.map] }));
    } catch (e) { /* bộ nhớ trình duyệt đầy: vẫn dùng được trong lần mở này */ }
    const changed = setSharedImages(parsed.map);
    sharedImageStatus = { state: 'ok', count: sharedImageLinkCount(parsed.map), bad: parsed.bad, at };
    renderSharedImageStatus();
    if (changed) refreshCharacterImages();
  } catch (err) {
    console.warn('Kho ảnh chung:', err && err.message);
    sharedImageStatus = {
      state: 'error',
      error: err && err.message,
      count: cached ? sharedImageLinkCount(cached.map) : 0,
      cachedAt: cached ? cached.at : 0
    };
    renderSharedImageStatus();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// Chữ cái đầu của tên (bỏ phần ngữ cảnh trong ngoặc): hiện thay ảnh khi nhân vật không có ảnh.
// "Thúy Kiều" -> "TK", "Cheems" -> "C", "Chị Dậu (Tắt Đèn)" -> "CD"
function characterInitials(name) {
  const words = String(name).normalize('NFC').replace(/\([^)]*\)/g, ' ').split(/[\s\-–—]+/)
    .map(w => w.replace(/^[^\p{L}\p{N}]+/u, '')).filter(Boolean);
  if (!words.length) return '?';
  const first = Array.from(words[0])[0];
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : '';
  return (first + last).toLocaleUpperCase('vi');
}

// '???' = nhân vật của chính mình (ẩn), '...' = chưa nhận được, 'Khán giả' = người xem
function isRevealedCharacter(value) {
  return typeof value === 'string' && value.trim() !== '' && value !== '???' && value !== '...' && value !== 'Khán giả';
}

window.handleCharacterImageError = function(img) {
  failedImageUrls.add(img.getAttribute('src'));
  img.remove();
};

// Ô ảnh vuông: ảnh nếu có, nếu không thì chữ cái đầu của tên. sizeClass quyết định cỡ ô.
// shown: Map tên -> ảnh đang hiện (cho bảng "Nguồn ảnh"). customUrl: ảnh chủ phòng tự gắn.
function characterAvatarHtml(value, sizeClass, shown, customUrl) {
  let fallback;
  if (value === '???') fallback = '<span class="font-black font-mono text-amber-400">?</span>';
  else if (!isRevealedCharacter(value)) fallback = '<span>⏳</span>';
  else fallback = `<span class="font-black text-slate-300 leading-none" style="font-size:.8em">${escapeHtml(characterInitials(value))}</span>`;

  const img = getCharacterImage(value, customUrl);
  if (img && shown) shown.set(value, img);
  const credit = img && (img.custom ? `Ảnh do chủ phòng thêm · ${img.host}`
    : img.shared ? `Ảnh trong kho ảnh chung · ${img.host}`
    : `Ảnh: ${img.author} · ${img.license} · Wikimedia Commons`);
  const imgHtml = img ? `<img src="${escapeHtml(img.src)}" alt="" title="${escapeHtml(credit)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" class="absolute inset-0 w-full h-full object-cover" style="object-position:${escapeHtml(img.pos)}" onerror="handleCharacterImageError(this)">` : '';

  return `<span class="relative ${sizeClass} rounded-xl overflow-hidden bg-slate-800/80 border border-slate-700/70 flex items-center justify-center flex-shrink-0 select-none" aria-hidden="true">${fallback}${imgHtml}</span>`;
}

function setHtmlIfChanged(el, html) {
  if (el && el.__lastHtml !== html) {
    el.innerHTML = html;
    el.__lastHtml = html;
  }
}

function openImageCredits() {
  const modal = document.getElementById('modal-image-credits');
  const list = document.getElementById('image-credits-list');
  if (!modal || !list) return;
  const rows = shownImageEntries.map(([name, shownImg]) => {
    // Ảnh có thể đã lỗi sau khi bảng được dựng: lấy lại (ảnh lỗi bị bỏ, ảnh tự thêm lỗi thì về ảnh kế tiếp)
    const img = getCharacterImage(name, shownImg.custom ? shownImg.src : null);
    if (!img) return '';
    if (img.custom || img.shared) {
      return `
      <div class="flex items-center gap-2.5 p-2 rounded-xl bg-slate-950/80 border border-slate-800">
        <img src="${escapeHtml(img.src)}" alt="" loading="lazy" referrerpolicy="no-referrer" class="w-10 h-10 rounded-lg object-cover flex-shrink-0" style="object-position:${escapeHtml(img.pos)}">
        <span class="overflow-hidden text-left">
          <b class="block text-xs text-slate-100 truncate">${escapeHtml(name)}</b>
          <span class="block text-[11px] text-slate-400 truncate">${img.custom ? 'Ảnh do chủ phòng thêm' : 'Ảnh trong kho ảnh chung'} · ${escapeHtml(img.host)}</span>
        </span>
      </div>`;
    }
    return `
      <a href="${escapeHtml(img.page)}" target="_blank" rel="noopener noreferrer" class="flex items-center gap-2.5 p-2 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-indigo-500/60 transition">
        <img src="${escapeHtml(img.src)}" alt="" loading="lazy" referrerpolicy="no-referrer" class="w-10 h-10 rounded-lg object-cover flex-shrink-0" style="object-position:${escapeHtml(img.pos)}">
        <span class="overflow-hidden text-left">
          <b class="block text-xs text-slate-100 truncate">${escapeHtml(name)}</b>
          <span class="block text-[11px] text-slate-400 truncate">Ảnh: ${escapeHtml(img.author)} · ${escapeHtml(img.license)}</span>
        </span>
        <span class="ml-auto text-[10px] text-indigo-300 flex-shrink-0">Commons ↗</span>
      </a>`;
  }).join('');
  list.innerHTML = rows || '<p class="text-xs text-slate-500 italic">Chưa có ảnh nào đang hiển thị.</p>';
  renderSharedImageStatus();
  modal.classList.remove('hidden');
}

// ==========================================
// KHỞI TẠO BIẾN TRẠNG THÁI & LOCAL STORAGE
// ==========================================
const STORAGE_KEY_PRESETS = 'whoami_selected_preset_keys_v4';
const STORAGE_KEY_CUSTOM = 'whoami_custom_character_list_v4';
const STORAGE_KEY_CUSTOM_IMAGES = 'whoami_custom_character_images_v1';
const STORAGE_KEY_SHEET_THEMES = 'whoami_sheet_themes_v4';
const STORAGE_KEY_NOTEPAD = 'whoami_private_notepad_content';
const STORAGE_KEY_CATALOG_VERSION = 'whoami_catalog_version';
const STORAGE_KEY_DIFFICULTY = 'whoami_difficulty_levels_v1';
const CATALOG_VERSION = '2';

// Gói mặc định khai báo trong data.js
function defaultPresetKeys() {
  return [...(window.DEFAULT_PRESET_KEYS || ['SHOWBIZ'])];
}

// Mức độ (Dễ / Trung bình / Khó) khai báo trong data.js. Mỗi gói có sẵn chia tên theo các mức đó;
// gói Sheet và tên tự thêm không chia mức nên luôn được dùng.
function difficultyLevels() {
  return Array.isArray(window.DIFFICULTY_LEVELS) ? window.DIFFICULTY_LEVELS : [];
}
function defaultDifficultyKeys() {
  const keys = difficultyLevels().map(l => l.key);
  const wanted = Array.isArray(window.DEFAULT_DIFFICULTY_KEYS) ? window.DEFAULT_DIFFICULTY_KEYS : keys;
  const valid = keys.filter(k => wanted.includes(k));
  return valid.length ? valid : keys;
}
// Tên của một gói có sẵn ở các mức đang chọn (gói không chia mức thì lấy cả danh sách)
function presetNamesAtSelectedLevels(theme) {
  const levels = difficultyLevels();
  if (!levels.length || !levels.every(l => Array.isArray(theme[l.key]))) return theme.list || [];
  return levels.filter(l => selectedDifficultyKeys.includes(l.key)).flatMap(l => theme[l.key]);
}
function difficultyLabel() {
  const levels = difficultyLevels();
  const chosen = levels.filter(l => selectedDifficultyKeys.includes(l.key));
  if (!chosen.length) return '';
  if (chosen.length === levels.length) return '🎚️ Mọi mức';
  return '🎚️ ' + chosen.map(l => (chosen.length > 1 ? l.short : l.name)).join(' + ');
}
const SESSION_STORAGE_KEY = 'whoami_active_session_v8';

let selectedPresetKeys = defaultPresetKeys();
let selectedDifficultyKeys = defaultDifficultyKeys();
let customCharacters = [];
let customImages = {}; // tên đã chuẩn hoá -> link ảnh chủ phòng tự gắn
let sheetThemes = {};
let currentCharacterPool = [];
let currentThemeName = 'Sao Việt';
let currentDifficultyLabel = ''; // trống khi không dùng gói có sẵn nào
let searchQuery = '';

let hostTimerEnabled = true;
let hostTimerDuration = 45;

let hostMaxQuestionsEnabled = false;
let hostMaxQuestionsCount = 15;

let myId = null;
let myName = '';
let isHost = false;
let currentRoomCode = '';
let hasVotedCurrentQuestion = false;
let selectedVoteOption = null;

let serverState = null;
let clientJoinTimeoutTimer = null;

let localTimerInterval = null;
let hostAuthoritativeTimer = null;
let lastTickedSecond = null;
let lastRenderedQuestionKey = '';
let previousActivePlayerId = null;
let lastReactionTimestamp = 0;
let currentLogFilter = 'ALL';

// ==========================================
// QUẢN LÝ PHIÊN (SESSION PERSISTENCE)
// ==========================================
function saveSession(data) {
  sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(data));
}

function getSession() {
  const saved = sessionStorage.getItem(SESSION_STORAGE_KEY);
  if (!saved) return null;
  try {
    return JSON.parse(saved);
  } catch (e) {
    return null;
  }
}

function clearSession() {
  sessionStorage.removeItem(SESSION_STORAGE_KEY);
}

// ==========================================
// QUẢN LÝ KHO NHÂN VẬT & GOOGLE SHEET
// ==========================================
function loadCharacterPool() {
  const savedPresets = localStorage.getItem(STORAGE_KEY_PRESETS);
  const savedCustom = localStorage.getItem(STORAGE_KEY_CUSTOM);
  const savedSheetThemes = localStorage.getItem(STORAGE_KEY_SHEET_THEMES);
  const savedCustomImages = localStorage.getItem(STORAGE_KEY_CUSTOM_IMAGES);

  if (savedCustomImages) {
    try {
      const parsed = JSON.parse(savedCustomImages);
      customImages = {};
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        Object.entries(parsed).forEach(([key, url]) => {
          const safe = sanitizeImageUrl(url);
          if (safe) customImages[normalizeCharKey(key)] = safe;
        });
      }
    } catch (e) {
      customImages = {};
    }
  }

  if (savedSheetThemes) {
    try {
      const parsed = JSON.parse(savedSheetThemes);
      if (typeof parsed === 'object' && parsed !== null) sheetThemes = parsed;
    } catch (e) {
      sheetThemes = {};
    }
  }

  if (savedPresets) {
    try {
      const parsed = JSON.parse(savedPresets);
      if (Array.isArray(parsed) && parsed.length > 0) selectedPresetKeys = parsed;
    } catch (e) {
      selectedPresetKeys = defaultPresetKeys();
    }
  }

  const savedDifficulty = localStorage.getItem(STORAGE_KEY_DIFFICULTY);
  if (savedDifficulty) {
    try {
      const parsed = JSON.parse(savedDifficulty);
      const valid = Array.isArray(parsed) ? difficultyLevels().map(l => l.key).filter(k => parsed.includes(k)) : [];
      if (valid.length) selectedDifficultyKeys = valid;
    } catch (e) {}
  }

  // Bản danh mục 2 tách gói "Showbiz" cũ (gồm cả sao quốc tế) thành Sao Việt / Sao Âu Mỹ / Sao Châu Á:
  // ai đang chọn Showbiz thì được chọn thêm 2 gói mới để giữ nguyên các nhân vật cũ.
  if (localStorage.getItem(STORAGE_KEY_CATALOG_VERSION) !== CATALOG_VERSION) {
    if (selectedPresetKeys.includes('SHOWBIZ')) {
      ['INTL_STARS', 'ASIAN_STARS'].forEach(key => {
        if (!selectedPresetKeys.includes(key)) selectedPresetKeys.push(key);
      });
    }
    localStorage.setItem(STORAGE_KEY_CATALOG_VERSION, CATALOG_VERSION);
  }

  if (savedCustom) {
    try {
      const parsed = JSON.parse(savedCustom);
      if (Array.isArray(parsed)) customCharacters = parsed;
    } catch (e) {
      customCharacters = [];
    }
  }

  rebuildCharacterPool();
}

function rebuildCharacterPool() {
  const combined = [];

  selectedPresetKeys.forEach(key => {
    if (window.PRESET_THEMES && window.PRESET_THEMES[key]) {
      combined.push(...presetNamesAtSelectedLevels(window.PRESET_THEMES[key]));
    } else if (sheetThemes && sheetThemes[key]) {
      combined.push(...sheetThemes[key].list);
    }
  });

  combined.push(...customCharacters);

  const seen = new Set();
  currentCharacterPool = combined.filter(name => {
    const lower = name.trim().toLowerCase();
    if (!lower || seen.has(lower)) return false;
    seen.add(lower);
    return true;
  });

  const names = selectedPresetKeys.map(k => {
    if (window.PRESET_THEMES && window.PRESET_THEMES[k]) return window.PRESET_THEMES[k].shortName;
    if (sheetThemes && sheetThemes[k]) return sheetThemes[k].shortName;
    return null;
  }).filter(Boolean);

  if (customCharacters.length > 0) names.push('Tự chọn');

  if (names.length === 0) {
    currentThemeName = 'Trống';
  } else if (names.length === 1) {
    currentThemeName = names[0];
  } else {
    currentThemeName = `${names[0]} (+${names.length - 1})`;
  }

  const usesBuiltIn = selectedPresetKeys.some(k => window.PRESET_THEMES && window.PRESET_THEMES[k]);
  currentDifficultyLabel = usesBuiltIn ? difficultyLabel() : '';

  saveCharacterPool();

  // Đang làm chủ phòng: cho mọi người thấy chủ đề / mức độ mới ở sảnh
  if (isHost && serverState &&
      (serverState.currentThemeName !== currentThemeName || serverState.difficultyLabel !== currentDifficultyLabel)) {
    serverState.currentThemeName = currentThemeName;
    serverState.difficultyLabel = currentDifficultyLabel;
    broadcastHostState();
  }
}

function saveCharacterPool() {
  localStorage.setItem(STORAGE_KEY_PRESETS, JSON.stringify(selectedPresetKeys));
  localStorage.setItem(STORAGE_KEY_DIFFICULTY, JSON.stringify(selectedDifficultyKeys));
  localStorage.setItem(STORAGE_KEY_CUSTOM, JSON.stringify(customCharacters));
  localStorage.setItem(STORAGE_KEY_SHEET_THEMES, JSON.stringify(sheetThemes));
  localStorage.setItem(STORAGE_KEY_CUSTOM_IMAGES, JSON.stringify(customImages));
  updateCharacterVaultUI();
}

function customImageFor(name) {
  return sanitizeImageUrl(customImages[normalizeCharKey(name)]) || null;
}

function customImageAppliesLaterNote() {
  return isHost && serverState && serverState.state === 'PLAYING' ? ' (áp dụng từ ván sau)' : '';
}

// Gắn / đổi / xoá link ảnh cho một nhân vật trong kho (cả nhân vật có sẵn lẫn tự thêm)
window.editCharacterImage = function(index) {
  const name = currentCharacterPool[index];
  if (!name) return;
  const key = normalizeCharKey(name);
  const current = customImages[key] || '';
  const input = prompt(`Link ảnh cho "${name}" (bắt đầu bằng https://, tối đa ${CUSTOM_IMAGE_MAX_LENGTH} ký tự).\nĐể trống rồi bấm OK để xoá ảnh đã gắn.`, current);
  if (input === null) return;
  if (!input.trim()) {
    if (current) {
      delete customImages[key];
      sound.pop();
      saveCharacterPool();
      showToast(`Đã xoá ảnh của ${name}${customImageAppliesLaterNote()}`);
    }
    return;
  }
  const url = sanitizeImageUrl(input);
  if (!url) return showToast(`Link ảnh phải bắt đầu bằng https:// và không quá ${CUSTOM_IMAGE_MAX_LENGTH} ký tự.`);
  customImages[key] = url;
  sound.pop();
  saveCharacterPool();
  showToast(`Đã gắn ảnh cho ${name}${customImageAppliesLaterNote()}`);
};

window.togglePresetTheme = function(presetKey) {
  const themeObj = (window.PRESET_THEMES && window.PRESET_THEMES[presetKey]) || sheetThemes[presetKey];
  if (!themeObj) return;

  const idx = selectedPresetKeys.indexOf(presetKey);
  if (idx > -1) {
    if (selectedPresetKeys.length === 1 && customCharacters.length === 0) {
      return showToast('Cần giữ ít nhất 1 chủ đề!');
    }
    selectedPresetKeys.splice(idx, 1);
    showToast(`Bỏ gói [${themeObj.shortName}]`);
  } else {
    selectedPresetKeys.push(presetKey);
    showToast(`Thêm gói [${themeObj.shortName}]`);
  }

  sound.pop();
  rebuildCharacterPool();
  renderModalPresetButtons();
};

window.toggleDifficulty = function(levelKey) {
  const levels = difficultyLevels();
  const level = levels.find(l => l.key === levelKey);
  if (!level) return;

  if (selectedDifficultyKeys.includes(levelKey)) {
    if (selectedDifficultyKeys.length === 1) return showToast('Cần giữ ít nhất 1 mức độ!');
    selectedDifficultyKeys = selectedDifficultyKeys.filter(k => k !== levelKey);
    showToast(`Bỏ mức [${level.name}]`);
  } else {
    selectedDifficultyKeys = levels.map(l => l.key).filter(k => k === levelKey || selectedDifficultyKeys.includes(k));
    showToast(`Thêm mức [${level.name}]`);
  }

  sound.pop();
  rebuildCharacterPool();
  renderModalPresetButtons();
};

window.deleteSheetTheme = function(themeId, event) {
  if (event) event.stopPropagation();
  const themeObj = sheetThemes[themeId];
  if (!themeObj) return;

  if (confirm(`Xóa toàn bộ gói chủ đề Sheet [${themeObj.shortName}]?`)) {
    sound.pop();
    delete sheetThemes[themeId];
    selectedPresetKeys = selectedPresetKeys.filter(k => k !== themeId);
    if (selectedPresetKeys.length === 0 && customCharacters.length === 0) {
      selectedPresetKeys = defaultPresetKeys();
    }
    rebuildCharacterPool();
    renderModalPresetButtons();
    showToast(`Đã xóa gói [${themeObj.shortName}]`);
  }
};

window.removeCharacter = function(index) {
  if (currentCharacterPool.length <= 2) {
    return showToast('Cần giữ lại ít nhất 2 nhân vật!');
  }
  sound.pop();
  const charToRemove = currentCharacterPool[index];
  customCharacters = customCharacters.filter(c => c.toLowerCase() !== charToRemove.toLowerCase());
  currentCharacterPool.splice(index, 1);
  saveCharacterPool();
};

function parseCSV(text) {
  const lines = [];
  let row = [];
  let inQuotes = false;
  let currentField = '';

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentField += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push(currentField.trim());
      currentField = '';
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') i++;
      row.push(currentField.trim());
      if (row.some(field => field.length > 0)) {
        lines.push(row);
      }
      row = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }
  if (currentField.length > 0 || row.length > 0) {
    row.push(currentField.trim());
    if (row.some(field => field.length > 0)) {
      lines.push(row);
    }
  }
  return lines;
}

// ==========================================
// TIỆN ÍCH CHUNG & TRẠNG THÁI UI
// ==========================================
function showToast(msg) {
  const toast = document.getElementById('toast');
  const toastMessage = document.getElementById('toast-message');
  if (!toast || !toastMessage) return;

  toastMessage.textContent = msg;
  toast.classList.remove('opacity-0', 'translate-y-[-20px]', 'pointer-events-none');
  toast.classList.add('opacity-100', 'translate-y-0');

  setTimeout(() => {
    toast.classList.remove('opacity-100', 'translate-y-0');
    toast.classList.add('opacity-0', 'translate-y-[-20px]', 'pointer-events-none');
  }, 3200);
}

function setAuthButtonsLoading(loading, buttonType = 'JOIN', loadingText = '') {
  const btnJoin = document.getElementById('btn-join');
  const btnCreate = document.getElementById('btn-create');
  const inputName = document.getElementById('input-name');
  const inputRoomCode = document.getElementById('input-room-code');

  if (loading) {
    if (buttonType === 'JOIN' && btnJoin) {
      btnJoin.disabled = true;
      btnJoin.innerHTML = `<span class="inline-block animate-spin mr-1">🔄</span> ${loadingText || 'Đang vào...'}`;
    }
    if (buttonType === 'CREATE' && btnCreate) {
      btnCreate.disabled = true;
      btnCreate.innerHTML = `<span class="inline-block animate-spin mr-1">🔄</span> ${loadingText || 'Đang tạo phòng...'}`;
    }
    if (inputName) inputName.disabled = true;
    if (inputRoomCode) inputRoomCode.disabled = true;
  } else {
    if (btnJoin) {
      btnJoin.disabled = false;
      btnJoin.innerHTML = 'Vào phòng';
    }
    if (btnCreate) {
      btnCreate.disabled = false;
      btnCreate.innerHTML = 'Tạo phòng mới';
    }
    if (inputName) inputName.disabled = false;
    if (inputRoomCode) inputRoomCode.disabled = false;
  }
}

function copyRoomCode() {
  if (!currentRoomCode) return;
  sound.pop();
  navigator.clipboard.writeText(currentRoomCode).then(() => {
    showToast(`Đã sao chép mã: ${currentRoomCode}`);
  }).catch(() => {
    showToast(`Mã phòng: ${currentRoomCode}`);
  });
}

function generateRoomCode() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

window.leaveRoom = async function() {
  if (!confirm(isHost ? 'Bạn là Chủ phòng. Rời đi sẽ đóng phòng với mọi người. Tiếp tục?' : 'Bạn muốn rời khỏi phòng này?')) return;
  leavingIntentionally = true;
  try {
    if (isHost && serverState) {
      // Báo cho mọi người biết phòng đã đóng (gửi ngay, không chờ gom)
      serverState.closed = true;
      serverState.ver = (serverState.ver || 0) + 1;
      await withTimeout(publishStateNow(), 4000);
    } else if (!isHost && clientJoined) {
      await withTimeout(sendAction('LEAVE'), 4000);
    }
  } catch (e) {
    console.warn('Không báo rời phòng được:', e);
  }
  stopRealtime();
  clearSession();
  location.reload();
};

function showRoomQRCode() {
  if (!currentRoomCode) return;
  sound.pop();

  const qrImage = document.getElementById('qr-image');
  const qrRoomText = document.getElementById('qr-room-text');
  const modalQrCode = document.getElementById('modal-qr-code');

  // Mã k= là dấu vân tay khoá của Chủ phòng: người vào bằng QR sẽ không bị phòng giả mạo đánh lừa
  const fingerprintParam = myRoomFingerprint ? `&k=${encodeURIComponent(myRoomFingerprint)}` : '';
  const joinUrl = `${window.location.origin}${window.location.pathname}?room=${currentRoomCode}${fingerprintParam}`;
  const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(joinUrl)}&bgcolor=0f172a&color=f59e0b&margin=6`;

  if (qrImage) qrImage.src = qrApiUrl;
  if (qrRoomText) qrRoomText.textContent = currentRoomCode;
  if (modalQrCode) modalQrCode.classList.remove('hidden');
}

// ==========================================
// HỆ THỐNG BIỂU CẢM ĐỘNG (LIVE REACTIONS)
// ==========================================
window.triggerReaction = function(emoji) {
  if (!ALLOWED_REACTIONS.includes(emoji) || !currentRoomCode) return;
  const now = Date.now();
  // Mỗi biểu cảm tốn 1 tin trong hạn mức ntfy, nên giới hạn tần suất
  if (now - lastReactionTimestamp < REACTION_COOLDOWN_MS) return;
  lastReactionTimestamp = now;

  sound.pop();
  spawnFloatingEmoji(emoji, 'Bạn');
  publishRaw(JSON.stringify({ t: 'REACT', s: myId, e: emoji }), { retries: 0 });
};

function spawnFloatingEmoji(emoji, senderName = '') {
  const canvas = document.getElementById('reaction-canvas');
  if (!canvas) return;

  const el = document.createElement('div');
  el.className = 'floating-emoji absolute flex flex-col items-center pointer-events-none select-none z-50';

  const randomLeft = 15 + Math.random() * 70;
  el.style.left = `${randomLeft}vw`;
  el.style.bottom = '80px';

  el.innerHTML = `
    <span class="text-3xl sm:text-4xl filter drop-shadow-lg">${escapeHtml(emoji)}</span>
    ${senderName && senderName !== 'Bạn' ? `<span class="text-[9px] font-bold text-slate-400 bg-slate-900/80 px-1.5 py-0.2 rounded-full border border-slate-700/60 mt-0.5">${escapeHtml(senderName)}</span>` : ''}
  `;

  canvas.appendChild(el);

  setTimeout(() => {
    el.remove();
  }, 1700);
}

// ==========================================
// SỔ GHI CHÚ RIÊNG TƯ & GỢI Ý CÂU HỎI
// ==========================================
function initNotepad() {
  const textareaNotepad = document.getElementById('textarea-notepad');
  if (!textareaNotepad) return;
  const saved = localStorage.getItem(STORAGE_KEY_NOTEPAD) || '';
  textareaNotepad.value = saved;
  updateNotepadUI(saved);
}

function updateNotepadUI(text) {
  const notepadCharCount = document.getElementById('notepad-char-count');
  const notepadStatusDot = document.getElementById('notepad-status-dot');
  if (notepadCharCount) notepadCharCount.textContent = `${text.length} ký tự`;
  if (notepadStatusDot) {
    if (text.trim().length > 0) {
      notepadStatusDot.classList.remove('hidden');
    } else {
      notepadStatusDot.classList.add('hidden');
    }
  }
}

window.insertQuickNote = function(tag) {
  const textareaNotepad = document.getElementById('textarea-notepad');
  if (!textareaNotepad) return;
  sound.pop();
  const current = textareaNotepad.value;
  const separator = current.length > 0 && !current.endsWith('\n') ? '\n' : '';
  const updated = current + separator + tag;
  textareaNotepad.value = updated;
  localStorage.setItem(STORAGE_KEY_NOTEPAD, updated);
  updateNotepadUI(updated);
  textareaNotepad.scrollTop = textareaNotepad.scrollHeight;
};

function renderQuestionAssistant() {
  const container = document.getElementById('assistant-categories');
  if (!container || !window.QUESTION_SUGGESTIONS) return;

  container.innerHTML = Object.keys(window.QUESTION_SUGGESTIONS).map(catKey => {
    const cat = window.QUESTION_SUGGESTIONS[catKey];
    return `
      <div class="bg-slate-950/70 border border-slate-800 rounded-2xl p-3">
        <span class="text-[11px] font-black uppercase tracking-wider text-indigo-300 block mb-2">${cat.name}</span>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          ${cat.list.map(q => `
            <button onclick="pickSuggestedQuestion('${q.replace(/'/g, "\\'")}')" class="text-left p-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-indigo-500 hover:bg-slate-850 text-xs font-semibold text-slate-200 transition active:scale-98 flex items-start justify-between gap-2 group">
              <span class="leading-relaxed break-words flex-grow">${q}</span>
              <span class="text-indigo-400 opacity-0 group-hover:opacity-100 transition text-xs flex-shrink-0 mt-0.5">➔</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }).join('');
}

window.pickSuggestedQuestion = function(questionText) {
  sound.pop();
  const inputQuestion = document.getElementById('input-question');
  const modalQuestionAssistant = document.getElementById('modal-question-assistant');
  if (inputQuestion && !inputQuestion.disabled) {
    inputQuestion.value = questionText;
    inputQuestion.focus();
  }
  if (modalQuestionAssistant) {
    modalQuestionAssistant.classList.add('hidden');
  }
};

// ==========================================
// CÀI ĐẶT HOST: TIMER & MAX QUESTIONS
// ==========================================
window.setTimerSeconds = function(seconds) {
  if (!isHost) return;
  sound.pop();
  hostTimerDuration = seconds;
  updateTimerPillsUI();

  if (serverState) {
    serverState.timerDuration = hostTimerDuration;
    broadcastHostState();
  }
};

function updateTimerPillsUI() {
  document.querySelectorAll('.timer-btn').forEach(btn => {
    const sec = parseInt(btn.dataset.sec, 10);
    if (sec === hostTimerDuration) {
      btn.className = 'timer-btn py-1.5 rounded-xl border text-xs font-extrabold transition bg-amber-500/20 border-amber-400 text-amber-300 ring-1 ring-amber-400/40';
    } else {
      btn.className = 'timer-btn py-1.5 rounded-xl border text-xs font-extrabold transition bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-600';
    }
  });
}

window.setMaxQuestionsCount = function(count) {
  if (!isHost) return;
  sound.pop();
  hostMaxQuestionsCount = count;
  updateMaxQuestionsPillsUI();

  if (serverState) {
    serverState.maxQuestionsCount = hostMaxQuestionsCount;
    broadcastHostState();
  }
};

function updateMaxQuestionsPillsUI() {
  document.querySelectorAll('.max-q-btn').forEach(btn => {
    const q = parseInt(btn.dataset.q, 10);
    if (q === hostMaxQuestionsCount) {
      btn.className = 'max-q-btn py-1.5 rounded-xl border text-xs font-extrabold transition bg-emerald-500/20 border-emerald-400 text-emerald-300 ring-1 ring-emerald-400/40';
    } else {
      btn.className = 'max-q-btn py-1.5 rounded-xl border text-xs font-extrabold transition bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-600';
    }
  });
}

function resetTurnTimerDeadline() {
  if (!serverState) return;
  if (serverState.timerEnabled && serverState.state === 'PLAYING') {
    serverState.turnDeadline = Date.now() + (serverState.timerDuration * 1000);
  } else {
    serverState.turnDeadline = null;
  }
}

function startHostAuthoritativeTimer() {
  if (hostAuthoritativeTimer) clearInterval(hostAuthoritativeTimer);

  hostAuthoritativeTimer = setInterval(() => {
    if (!isHost || !serverState || serverState.state !== 'PLAYING' || !serverState.timerEnabled) return;
    if (!serverState.turnDeadline) return;

    const remainingMs = serverState.turnDeadline - Date.now();
    if (remainingMs <= 0) {
      const activePlayer = serverState.players[serverState.turnIndex];
      if (!activePlayer) return;
      sound.fail();

      if (serverState.currentQuestion) {
        addHostLog(`⏱️ <b>Hết giờ:</b> Kết thúc lượt biểu quyết`, { involvedIds: [activePlayer.id] });
        serverState.currentQuestion = null;
      } else {
        addHostLog(`⏱️ <b>Hết giờ:</b> <span class="text-amber-400">${escapeHtml(activePlayer.name)}</span> bị bỏ lượt`, { involvedIds: [activePlayer.id] });
      }

      advanceHostTurn();
      broadcastHostState();
    }
  }, 500);
}

function addHostLog(html, { authorId = null, involvedIds = [] } = {}) {
  if (!serverState) return;
  const logItem = {
    id: 'log_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    html: html,
    authorId: authorId,
    involvedIds: Array.isArray(involvedIds) ? involvedIds : []
  };
  serverState.logs.push(logItem);
}

window.setLogFilter = function(filter) {
  sound.pop();
  currentLogFilter = filter;
  const tabAll = document.getElementById('tab-log-all');
  const tabMine = document.getElementById('tab-log-mine');

  if (filter === 'ALL') {
    if (tabAll) tabAll.className = 'px-2 py-0.5 rounded-lg bg-indigo-600 text-white transition';
    if (tabMine) tabMine.className = 'px-2 py-0.5 rounded-lg text-slate-400 hover:text-slate-200 transition';
  } else {
    if (tabAll) tabAll.className = 'px-2 py-0.5 rounded-lg text-slate-400 hover:text-slate-200 transition';
    if (tabMine) tabMine.className = 'px-2 py-0.5 rounded-lg bg-indigo-600 text-white transition';
  }

  renderLogsUI();
};

function renderLogsUI(logsData = null) {
  const gameLogs = document.getElementById('game-logs');
  if (!gameLogs) return;

  const logs = logsData || (serverState ? serverState.logs : []);
  if (!Array.isArray(logs)) return;

  let filtered = logs;
  if (currentLogFilter === 'MINE') {
    filtered = logs.filter(log => {
      if (typeof log === 'string') return true;
      return log.authorId === myId || (log.involvedIds && log.involvedIds.includes(myId));
    });
  }

  if (filtered.length === 0) {
    gameLogs.innerHTML = `<span class="text-xs text-slate-500 italic p-2 block text-center">Chưa có hoạt động nào...</span>`;
    return;
  }

  gameLogs.innerHTML = filtered.map(log => {
    const content = typeof log === 'string' ? log : log.html;
    return `
      <div class="py-1.5 px-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 leading-relaxed text-xs">
        ${content}
      </div>
    `;
  }).join('');
  gameLogs.scrollTop = gameLogs.scrollHeight;
}

// ==========================================
// GIAO THỨC TIN NHẮN TRÊN KÊNH PHÒNG
// ==========================================
// Mọi tin đều đi qua một topic ntfy công khai (ai biết mã phòng đều đọc được), nên:
//  JOIN      người chơi -> chủ phòng (rõ): tên + khoá công khai ECDH của người chơi
//  WELCOME   chủ phòng -> 1 người (ký ECDSA): khoá công khai chủ phòng + nhân vật của
//            NGƯỜI KHÁC, mã hoá riêng cho người đó (không ai đọc được nhân vật của mình)
//  REJECT    chủ phòng -> 1 người: từ chối vào phòng
//  STATE     chủ phòng -> tất cả (ký ECDSA, nén): trạng thái công khai, có số phiên bản
//  ACT       người chơi -> chủ phòng (mã hoá + xác thực bằng khoá chung): thao tác chơi
//  AWAY      người chơi -> chủ phòng (mã hoá): tab đang đóng/tải lại
//  HOST_AWAY chủ phòng -> tất cả (ký): tab của chủ phòng đang đóng/tải lại
//  REACT     ai cũng gửi (rõ): biểu cảm, chỉ chấp nhận emoji trong danh sách

function isPublicCharacter(state, player) {
  return state.state === 'ENDED' || player.hasGuessedCorrectly || player.isSpectator;
}

// withImages = false: bỏ link ảnh tự thêm khi trạng thái quá lớn so với giới hạn của ntfy
function buildPublicState(full, logTail, withImages = true) {
  const cq = full.currentQuestion;
  return {
    code: full.code,
    hostId: full.hostId,
    ver: full.ver,
    sv: full.secretsVer,
    now: Date.now(),
    closed: !!full.closed,
    state: full.state,
    turnIndex: full.turnIndex,
    currentThemeName: full.currentThemeName,
    difficultyLabel: full.difficultyLabel || '',
    timerEnabled: full.timerEnabled,
    timerDuration: full.timerDuration,
    maxQuestionsEnabled: full.maxQuestionsEnabled,
    maxQuestionsCount: full.maxQuestionsCount,
    turnDeadline: full.turnDeadline,
    currentQuestion: cq ? {
      type: cq.type,
      text: cq.text,
      askedBy: cq.askedBy,
      askedById: cq.askedById,
      answers: cq.answers
    } : null,
    lastTurnResult: full.lastTurnResult,
    kicked: full.kicked || [],
    players: full.players.map(p => ({
      id: p.id,
      name: p.name,
      character: isPublicCharacter(full, p) ? p.character : null,
      img: withImages && p.img && isPublicCharacter(full, p) ? p.img : undefined,
      hasGuessedCorrectly: p.hasGuessedCorrectly,
      questionsAskedCount: p.questionsAskedCount || 0,
      finishRank: p.finishRank,
      isSpectator: p.isSpectator,
      away: !!p.away
    })),
    logs: logTail === Infinity ? full.logs : (logTail > 0 ? full.logs.slice(-logTail) : [])
  };
}

// Dựng dữ liệu hiển thị từ trạng thái công khai + bảng nhân vật (và ảnh tự thêm) bí mật của mình
function buildViewState(pub, chars, amHost, logs, imgs) {
  const lookup = (p) => {
    if (p.character != null) return p.character;
    if (pub.state === 'LOBBY') return null;
    if (p.id === myId) return '???';
    return (chars && chars[p.id]) || '...';
  };
  // Ảnh tự thêm: nhân vật đã lộ lấy từ trạng thái công khai, còn lại từ bảng bí mật (không bao giờ của mình).
  // Trạng thái công khai quá lớn có thể thiếu ảnh: khi đó dùng ảnh bí mật nếu đúng là nhân vật đó.
  const secretImage = (p) => (imgs && sanitizeImageUrl(imgs[p.id])) || null;
  const lookupImage = (p) => {
    if (p.character != null) {
      return sanitizeImageUrl(p.img) || (chars && chars[p.id] === p.character ? secretImage(p) : null);
    }
    if (pub.state === 'LOBBY' || p.id === myId) return null;
    return secretImage(p);
  };

  const cq = pub.currentQuestion;
  const asker = cq ? pub.players.find(p => p.id === cq.askedById) : null;

  return {
    ...pub,
    roomCode: pub.code,
    isHost: amHost,
    turnDeadline: pub.localDeadline !== undefined ? pub.localDeadline : pub.turnDeadline,
    activePlayerId: pub.players[pub.turnIndex]?.id,
    currentQuestion: cq ? {
      ...cq,
      actualCharacter: asker ? lookup(asker) : '...',
      actualImage: asker ? lookupImage(asker) : null
    } : null,
    players: pub.players.map(p => ({
      ...p,
      isYou: p.id === myId,
      character: lookup(p),
      customImage: lookupImage(p)
    })),
    logs
  };
}


function persistCurrentSession() {
  if (leavingIntentionally) return;
  if (isHost) persistHostSession();
  else saveClientSession();
}

function stopRealtime() {
  closeRoomSocket();
  clearTimeout(clientJoinTimeoutTimer);
  clientJoinTimeoutTimer = null;
  clearTimeout(statePublishTimer);
  statePublishTimer = null;
  clearInterval(beaconRefreshTimer);
  beaconRefreshTimer = null;
  clearInterval(clientWatchdogTimer);
  clientWatchdogTimer = null;
  clearTimeout(clientSecretsCheckTimer);
  clientSecretsCheckTimer = null;
  if (hostAuthoritativeTimer) clearInterval(hostAuthoritativeTimer);
  hostAuthoritativeTimer = null;
  Object.values(hostAwayTimers).forEach(t => clearTimeout(t));
  hostAwayTimers = {};
  setStatusBanner('connection', null);
  setStatusBanner('host', null);
}

// ==========================================
// LOGIC CHỦ PHÒNG (HOST ENGINE)
// ==========================================
let hostIdentity = null;
let hostExportedIdentity = null;
let hostPeers = {};          // playerId -> { pk, key, lastSeq, lastJoinTs, lastAwayTs, cz }
let hostKickedIds = [];
let hostAwayTimers = {};
let hostAwayBeaconSent = false;
let statePublishTimer = null;
let statePublishing = false;
let statePublishPending = false;
let beaconRefreshTimer = null;
let preparedBeacon = null;
let myRoomFingerprint = null;

async function isRoomCodeInUse(code) {
  try {
    const res = await fetch(`${REALTIME_ENDPOINT}/${getRoomTopic(code)}/json?poll=1&since=30m`);
    if (!res.ok) return false;
    return (await res.text()).trim().length > 0;
  } catch (e) {
    return false;
  }
}

async function initHost(roomCode, playerName, restored = null) {
  stopRealtime();

  if (!isCryptoSupported()) {
    showToast('Trình duyệt không hỗ trợ mã hoá (cần mở trang qua HTTPS).');
    clearSession();
    return;
  }

  isHost = true;
  myName = playerName;
  setAuthButtonsLoading(true, 'CREATE', restored ? 'Đang khôi phục phòng...' : 'Đang tạo phòng...');

  const canRestore = restored && restored.identity && restored.serverState && restored.myId;
  try {
    if (canRestore) {
      currentRoomCode = restored.roomCode.trim().toUpperCase();
      myId = restored.myId;
      hostIdentity = await importIdentity(restored.identity);
      hostExportedIdentity = restored.identity;
      serverState = restored.serverState;
      hostKickedIds = restored.kicked || [];
      lastNtfyMessageId = restored.lastMsgId || null;
      hostPeers = {};
      for (const [id, info] of Object.entries(restored.peers || {})) {
        hostPeers[id] = {
          pk: info.pk,
          key: await deriveSharedKey(hostIdentity.ecdhPriv, info.pk),
          lastSeq: info.lastSeq || 0,
          lastJoinTs: info.lastJoinTs || 0,
          lastAwayTs: info.lastAwayTs || 0,
          cz: !!info.cz
        };
      }
    } else {
      let code = roomCode.trim().toUpperCase();
      for (let i = 0; i < 5 && await isRoomCodeInUse(code); i++) {
        code = generateRoomCode();
      }
      currentRoomCode = code;
      myId = randomId('host');
      hostIdentity = await generateIdentity(true);
      hostExportedIdentity = await exportIdentity(hostIdentity);
      hostPeers = {};
      hostKickedIds = [];
      lastNtfyMessageId = null;

      serverState = {
        code: currentRoomCode,
        hostId: myId,
        ver: 0,
        secretsVer: 0,
        state: 'LOBBY',
        turnIndex: 0,
        currentThemeName: currentThemeName,
        difficultyLabel: currentDifficultyLabel,
        timerEnabled: hostTimerEnabled,
        timerDuration: hostTimerDuration,
        maxQuestionsEnabled: hostMaxQuestionsEnabled,
        maxQuestionsCount: hostMaxQuestionsCount,
        turnDeadline: null,
        currentQuestion: null,
        lastTurnResult: null,
        finishCounter: 0,
        kicked: [],
        players: [
          {
            id: myId,
            name: playerName,
            character: null,
            hasGuessedCorrectly: false,
            questionsAskedCount: 0,
            finishRank: null,
            isSpectator: false
          }
        ],
        logs: []
      };

      addHostLog(`🏠 <b>Phòng [${escapeHtml(currentRoomCode)}]</b> đã tạo bởi <span class="text-amber-400">${escapeHtml(playerName)}</span>`, { authorId: myId });
    }
    myRoomFingerprint = await keyFingerprint(hostIdentity.signPub);
  } catch (e) {
    console.error('Không khởi tạo được phòng:', e);
    setAuthButtonsLoading(false);
    showToast('Không khởi tạo được phòng, vui lòng thử lại!');
    clearSession();
    return;
  }

  hostTimerEnabled = !!serverState.timerEnabled;
  hostTimerDuration = serverState.timerDuration || hostTimerDuration;
  hostMaxQuestionsEnabled = !!serverState.maxQuestionsEnabled;
  hostMaxQuestionsCount = serverState.maxQuestionsCount || hostMaxQuestionsCount;
  persistHostSession();

  connectRoomSocket({
    since: canRestore ? lastNtfyMessageId : null,
    onOpen: (isReconnect) => {
      if (!isReconnect) {
        setAuthButtonsLoading(false);
        enterLobbyUI(currentRoomCode, true);
        syncHostSettingsUI();
        if (serverState.state === 'PLAYING') startHostAuthoritativeTimer();
        startBeaconRefresh();
        broadcastHostState();
      } else if (hostAwayBeaconSent) {
        hostAwayBeaconSent = false;
        broadcastHostState();
      }
    },
    onMessage: handleHostMessage
  });
}

function syncHostSettingsUI() {
  const toggleTurnTimer = document.getElementById('toggle-turn-timer');
  const timerOptionsContainer = document.getElementById('timer-options-container');
  const toggleMaxQuestions = document.getElementById('toggle-max-questions');
  const maxQuestionsOptionsContainer = document.getElementById('max-questions-options-container');
  if (toggleTurnTimer) toggleTurnTimer.checked = hostTimerEnabled;
  if (timerOptionsContainer) {
    timerOptionsContainer.classList.toggle('opacity-40', !hostTimerEnabled);
    timerOptionsContainer.classList.toggle('pointer-events-none', !hostTimerEnabled);
  }
  if (toggleMaxQuestions) toggleMaxQuestions.checked = hostMaxQuestionsEnabled;
  if (maxQuestionsOptionsContainer) {
    maxQuestionsOptionsContainer.classList.toggle('opacity-40', !hostMaxQuestionsEnabled);
    maxQuestionsOptionsContainer.classList.toggle('pointer-events-none', !hostMaxQuestionsEnabled);
  }
  updateTimerPillsUI();
  updateMaxQuestionsPillsUI();
}

function persistHostSession() {
  if (!isHost || !serverState || !hostExportedIdentity || leavingIntentionally) return;
  const peers = {};
  Object.entries(hostPeers).forEach(([id, p]) => {
    peers[id] = { pk: p.pk, lastSeq: p.lastSeq, lastJoinTs: p.lastJoinTs, lastAwayTs: p.lastAwayTs, cz: p.cz };
  });
  saveSession({
    roomCode: currentRoomCode,
    playerName: myName,
    isHost: true,
    myId,
    identity: hostExportedIdentity,
    serverState,
    peers,
    kicked: hostKickedIds,
    lastMsgId: lastNtfyMessageId
  });
}

async function handleHostMessage(msg, meta) {
  if (!serverState || !isValidId(msg.s) || msg.s === myId) return;

  if (msg.t === 'JOIN') return hostHandleJoin(msg);
  if (msg.t === 'ACT') return hostHandleAct(msg);
  if (msg.t === 'AWAY') return hostHandleAway(msg);
  if (msg.t === 'REACT') return handleReactionMessage(msg, meta);
}

function hostReject(targetId, reason) {
  const body = { t: 'REJECT', s: myId, to: targetId, reason };
  signString(hostIdentity.signPriv, `REJECT|${currentRoomCode}|${targetId}|${reason}`)
    .then(sig => publishRaw(JSON.stringify({ ...body, sig }), { retries: 1 }));
}

function renamePlayerId(oldId, newId) {
  const player = serverState.players.find(p => p.id === oldId);
  if (player) player.id = newId;
  const cq = serverState.currentQuestion;
  if (cq) {
    if (cq.askedById === oldId) cq.askedById = newId;
    if (cq.answers && cq.answers[oldId] !== undefined) {
      cq.answers[newId] = cq.answers[oldId];
      delete cq.answers[oldId];
    }
  }
  delete hostPeers[oldId];
  clearTimeout(hostAwayTimers[oldId]);
  delete hostAwayTimers[oldId];
}

async function hostHandleJoin(msg) {
  const id = msg.s;
  if (typeof msg.pk !== 'string' || msg.pk.length > 200) return;
  const ts = typeof msg.ts === 'number' ? msg.ts : 0;

  if (hostKickedIds.includes(id)) {
    hostReject(id, 'kicked');
    return;
  }

  const name = cleanText(msg.name, MAX_NAME_LEN) || `Người chơi ${serverState.players.length + 1}`;
  let peer = hostPeers[id];
  let player = serverState.players.find(p => p.id === id);
  let changed = false;

  if (peer) {
    if (peer.pk !== msg.pk) {
      console.warn('JOIN mang khoá khác với người chơi đã đăng ký, bỏ qua:', id);
      return;
    }
    if (ts <= peer.lastJoinTs) return; // tin cũ được phát lại
  } else {
    if (player) return; // id trùng với chủ phòng

    const sameName = serverState.players.find(p => p.name.toLowerCase() === name.toLowerCase());
    if (sameName) {
      // Chỉ cho nhận lại chỗ của người chơi đã mất kết nối (vd. đóng tab rồi mở lại)
      if (sameName.away && sameName.id !== serverState.hostId) {
        renamePlayerId(sameName.id, id);
        player = sameName;
        changed = true;
      } else {
        hostReject(id, 'name');
        return;
      }
    }

    let key;
    try {
      key = await deriveSharedKey(hostIdentity.ecdhPriv, msg.pk);
    } catch (e) {
      console.warn('Khoá công khai không hợp lệ:', e);
      return;
    }
    peer = hostPeers[id] = { pk: msg.pk, key, lastSeq: 0, lastJoinTs: 0, lastAwayTs: 0, cz: false };

    if (!player) {
      const isSpectator = serverState.state !== 'LOBBY';
      player = {
        id,
        name,
        character: isSpectator ? 'Khán giả' : null,
        hasGuessedCorrectly: isSpectator,
        questionsAskedCount: 0,
        finishRank: null,
        isSpectator
      };
      serverState.players.push(player);
      sound.pop();
      if (isSpectator) {
        addHostLog(`👀 <b class="text-sky-400">${escapeHtml(name)}</b> vào xem trận đấu`, { authorId: id });
      } else {
        addHostLog(`👋 <b class="text-amber-400">${escapeHtml(name)}</b> đã tham gia phòng`, { authorId: id });
      }
      changed = true;
    }
  }

  peer.lastJoinTs = ts;
  peer.cz = !!msg.cz;
  clearTimeout(hostAwayTimers[id]);
  delete hostAwayTimers[id];

  if (player.away) {
    player.away = false;
    addHostLog(`⚡ <b class="text-emerald-400">${escapeHtml(player.name)}</b> đã quay lại phòng`, { authorId: id });
    changed = true;
  }

  if (!msg.hk || msg.sv !== serverState.secretsVer) {
    await hostSendWelcome(id);
  }

  if (changed) broadcastHostState();
  else if (msg.ver !== serverState.ver) scheduleStatePublish();
}

function buildSecretsFor(viewerId) {
  const chars = {};
  serverState.players.forEach(p => {
    if (p.id === viewerId || !p.character || isPublicCharacter(serverState, p)) return;
    chars[p.id] = p.character;
  });
  return chars;
}

// Ảnh tự thêm đi cùng đúng những nhân vật trong buildSecretsFor (không bao giờ có ảnh của người nhận)
function buildSecretImagesFor(viewerId) {
  const imgs = {};
  serverState.players.forEach(p => {
    if (p.id === viewerId || !p.character || !p.img || isPublicCharacter(serverState, p)) return;
    imgs[p.id] = p.img;
  });
  return imgs;
}

async function hostSendWelcome(targetId) {
  const peer = hostPeers[targetId];
  if (!peer) return false;
  const sv = serverState.secretsVer;
  const chars = buildSecretsFor(targetId);
  const imgs = buildSecretImagesFor(targetId);
  const he = hostIdentity.ecdhPub;
  const hs = hostIdentity.signPub;
  for (;;) {
    const ids = Object.keys(imgs);
    const enc = await encryptJson(peer.key, ids.length ? { chars, imgs } : { chars }, cipherContext('h2c', targetId));
    const sig = await signString(hostIdentity.signPriv, `WELCOME|${currentRoomCode}|${targetId}|${he}|${hs}|${sv}|${enc.iv}|${enc.ct}`);
    const body = JSON.stringify({ t: 'WELCOME', s: myId, to: targetId, he, hs, sv, iv: enc.iv, ct: enc.ct, sig });
    if (byteLength(body) <= MAX_MESSAGE_BYTES || ids.length === 0) return publishRaw(body);
    // Quá giới hạn tin nhắn: bỏ bớt ảnh tự thêm (link dài nhất trước), nhân vật thì luôn gửi đủ
    const longest = ids.reduce((a, b) => (imgs[a].length >= imgs[b].length ? a : b));
    delete imgs[longest];
  }
}

function hostDistributeSecrets() {
  serverState.secretsVer = (serverState.secretsVer || 0) + 1;
  serverState.players.forEach(p => {
    if (p.id !== myId && hostPeers[p.id] && !p.away) hostSendWelcome(p.id);
  });
}

async function hostHandleAct(msg) {
  const peer = hostPeers[msg.s];
  if (!peer) return;

  let body;
  try {
    body = await decryptJson(peer.key, msg, cipherContext('c2h', msg.s));
  } catch (e) {
    console.warn('Từ chối thao tác không xác thực được từ', msg.s);
    return;
  }
  if (!body || typeof body.n !== 'number' || body.n <= peer.lastSeq) return;
  peer.lastSeq = body.n;

  handleClientAction(msg.s, body);
}

async function hostHandleAway(msg) {
  const peer = hostPeers[msg.s];
  if (!peer) return;

  let body;
  try {
    body = await decryptJson(peer.key, msg, cipherContext('away', msg.s));
  } catch (e) {
    return;
  }
  const ts = body && body.ts;
  if (typeof ts !== 'number' || ts <= peer.lastAwayTs || ts <= peer.lastJoinTs) return;
  if (Math.abs(Date.now() - ts) > 90000) return;
  peer.lastAwayTs = ts;

  scheduleAwayCheck(msg.s);
}

function scheduleAwayCheck(playerId) {
  clearTimeout(hostAwayTimers[playerId]);
  hostAwayTimers[playerId] = setTimeout(() => {
    delete hostAwayTimers[playerId];
    markPlayerAway(playerId);
  }, AWAY_GRACE_MS);
}

function markPlayerAway(playerId) {
  if (!serverState) return;
  const player = serverState.players.find(p => p.id === playerId);
  if (!player || player.away) return;

  player.away = true;
  addHostLog(`🔌 <b class="text-slate-400">${escapeHtml(player.name)}</b> mất kết nối.`);

  if (serverState.state === 'PLAYING') {
    const activePlayer = serverState.players[serverState.turnIndex];
    if (serverState.currentQuestion) {
      if (serverState.currentQuestion.askedById === playerId) {
        serverState.currentQuestion = null;
        advanceHostTurn();
      } else {
        delete serverState.currentQuestion.answers[playerId];
        checkPendingVoteCompletion();
      }
    } else if (activePlayer && activePlayer.id === playerId) {
      advanceHostTurn();
    }
  }

  broadcastHostState();
}

function removePlayer(targetId, logHtml) {
  const idx = serverState.players.findIndex(p => p.id === targetId);
  if (idx === -1 || targetId === serverState.hostId) return;

  const wasActive = serverState.state === 'PLAYING' && idx === serverState.turnIndex;
  serverState.players.splice(idx, 1);
  delete hostPeers[targetId];
  clearTimeout(hostAwayTimers[targetId]);
  delete hostAwayTimers[targetId];
  addHostLog(logHtml);

  const total = serverState.players.length;
  if (idx < serverState.turnIndex) serverState.turnIndex--;
  if (serverState.turnIndex >= total) serverState.turnIndex = 0;

  if (serverState.state === 'PLAYING') {
    const cq = serverState.currentQuestion;
    if (cq && cq.askedById === targetId) {
      serverState.currentQuestion = null;
      serverState.turnIndex = (idx - 1 + total) % total;
      advanceHostTurn();
    } else if (cq) {
      delete cq.answers[targetId];
      checkPendingVoteCompletion();
    } else if (wasActive) {
      serverState.turnIndex = (idx - 1 + total) % total;
      advanceHostTurn();
    }

    const activeMainPlayers = serverState.players.filter(p => !p.isSpectator);
    if (serverState.state === 'PLAYING' && activeMainPlayers.length < 2) {
      serverState.state = 'LOBBY';
      serverState.currentQuestion = null;
      serverState.turnDeadline = null;
      addHostLog(`⚠️ Phòng không đủ người chơi, trở về sảnh chờ.`);
    }
  }
}

function handleClientAction(senderId, data) {
  if (!serverState || !data) return;
  const { type } = data;
  const payload = data.payload || {};
  const sender = serverState.players.find(p => p.id === senderId);
  if (!sender) return;

  const activePlayer = serverState.players[serverState.turnIndex];

  if (type === 'LEAVE') {
    removePlayer(senderId, `🚶 <b class="text-slate-400">${escapeHtml(sender.name)}</b> đã rời phòng.`);
    broadcastHostState();
    return;
  }

  if (type === 'KICK_PLAYER') {
    if (senderId !== serverState.hostId) return;
    const targetId = payload.targetId;
    const targetPlayer = serverState.players.find(p => p.id === targetId);
    if (!targetPlayer || targetId === serverState.hostId) return;

    hostKickedIds = [...hostKickedIds.filter(id => id !== targetId), targetId].slice(-30);
    serverState.kicked = hostKickedIds.slice(-10);
    removePlayer(targetId, `🚪 Chủ phòng đã mời <b class="text-rose-400">${escapeHtml(targetPlayer.name)}</b> ra ngoài.`);
    broadcastHostState();
    return;
  }

  if (serverState.state !== 'PLAYING' || !activePlayer) return;

  if (type === 'ASK_QUESTION') {
    if (activePlayer.id !== senderId || activePlayer.isSpectator || serverState.currentQuestion) return;
    const question = cleanText(payload.question, MAX_QUESTION_LEN);
    if (!question) return;

    if (serverState.maxQuestionsEnabled && activePlayer.questionsAskedCount >= serverState.maxQuestionsCount) {
      return;
    }

    activePlayer.questionsAskedCount = (activePlayer.questionsAskedCount || 0) + 1;

    serverState.currentQuestion = {
      type: 'QUESTION',
      text: question,
      askedBy: activePlayer.name,
      askedById: activePlayer.id,
      actualCharacter: activePlayer.character,
      answers: {}
    };
    resetTurnTimerDeadline();
    addHostLog(`❓ <b class="text-amber-400">${escapeHtml(activePlayer.name)}</b> hỏi: "${escapeHtml(question)}"`, { authorId: activePlayer.id });
    broadcastHostState();
  }

  if (type === 'MAKE_GUESS') {
    if (activePlayer.id !== senderId || activePlayer.isSpectator || serverState.currentQuestion) return;
    const guess = cleanText(payload.guessedName, MAX_GUESS_LEN);
    if (!guess) return;

    activePlayer.questionsAskedCount = (activePlayer.questionsAskedCount || 0) + 1;

    serverState.currentQuestion = {
      type: 'GUESS',
      text: guess,
      askedBy: activePlayer.name,
      askedById: activePlayer.id,
      actualCharacter: activePlayer.character,
      answers: {}
    };
    resetTurnTimerDeadline();
    addHostLog(`🎯 <b class="text-amber-400">${escapeHtml(activePlayer.name)}</b> đoán mình là: <b class="text-white">"${escapeHtml(guess)}"</b>!`, { authorId: activePlayer.id });
    broadcastHostState();
  }

  if (type === 'SUBMIT_ANSWER') {
    const cq = serverState.currentQuestion;
    if (!cq || activePlayer.id === senderId || sender.isSpectator) return;
    const allowed = cq.type === 'GUESS' ? GUESS_ANSWERS : QUESTION_ANSWERS;
    if (!allowed.includes(payload.answer)) return;

    cq.answers[senderId] = payload.answer;
    checkPendingVoteCompletion();
    broadcastHostState();
  }

  if (type === 'NEXT_TURN') {
    if (activePlayer.id === senderId || serverState.hostId === senderId) {
      serverState.currentQuestion = null;
      advanceHostTurn();
      broadcastHostState();
    }
  }
}

function checkPendingVoteCompletion() {
  if (!serverState || !serverState.currentQuestion) return;
  const activePlayer = serverState.players[serverState.turnIndex];
  if (!activePlayer) return;

  const votersNeeded = serverState.players.filter(p => p.id !== activePlayer.id && !p.isSpectator && !p.away);
  const answeredKeys = Object.keys(serverState.currentQuestion.answers).filter(id => {
    return votersNeeded.some(v => v.id === id);
  });

  if (answeredKeys.length >= votersNeeded.length && votersNeeded.length > 0) {
    if (serverState.currentQuestion.type === 'GUESS') {
      const correctVotes = answeredKeys.filter(id => serverState.currentQuestion.answers[id] === 'CORRECT').length;
      const wrongVotes = answeredKeys.filter(id => serverState.currentQuestion.answers[id] === 'WRONG').length;
      const isGuessedRight = correctVotes >= wrongVotes && correctVotes > 0;

      if (isGuessedRight) {
        activePlayer.hasGuessedCorrectly = true;
        serverState.finishCounter = (serverState.finishCounter || 0) + 1;
        activePlayer.finishRank = serverState.finishCounter;

        sound.victory(activePlayer.character);
        addHostLog(`🎉 <b>CHÍNH XÁC:</b> <b class="text-amber-400">${escapeHtml(activePlayer.name)}</b> đã tìm ra <b class="text-emerald-300">"${escapeHtml(activePlayer.character)}"</b>!`, { authorId: activePlayer.id });

        const activeMainPlayers = serverState.players.filter(p => !p.isSpectator);
        if (activeMainPlayers.every(p => p.hasGuessedCorrectly)) {
          serverState.state = 'ENDED';
          serverState.turnDeadline = null;
          addHostLog(`🏆 <b>Ván đấu hoàn tất!</b> Tất cả người chơi đã tìm ra nhân vật.`);
        }
      } else {
        sound.fail();
        addHostLog(`❌ <b>CHƯA ĐÚNG:</b> Câu đoán "${escapeHtml(serverState.currentQuestion.text)}" không chính xác.`, { authorId: activePlayer.id });
      }

      // Chỉ lộ tên nhân vật khi đoán đúng; đoán sai thì người đoán vẫn chưa được biết
      serverState.lastTurnResult = {
        type: 'GUESS',
        askedBy: activePlayer.name,
        question: isGuessedRight
          ? `Đoán: "${serverState.currentQuestion.text}" (Nhân vật: ${activePlayer.character})`
          : `Đoán: "${serverState.currentQuestion.text}"`,
        answers: { ...serverState.currentQuestion.answers }
      };
    } else {
      sound.success();
      const summary = answeredKeys.map(id => {
        const voter = serverState.players.find(p => p.id === id);
        const ans = serverState.currentQuestion.answers[id];
        const ansText = ans === 'YES' ? '<b class="text-emerald-400">CÓ</b>' : (ans === 'NO' ? '<b class="text-rose-400">KHÔNG</b>' : '<b class="text-slate-400">KHÔNG RÕ</b>');
        return `${voter ? escapeHtml(voter.name) : 'Người chơi'}: ${ansText}`;
      }).join(', ');

      addHostLog(`🗳️ <b>Kết quả [${escapeHtml(activePlayer.name)}]:</b> ${summary}`, { authorId: activePlayer.id, involvedIds: answeredKeys });

      serverState.lastTurnResult = {
        type: 'QUESTION',
        askedBy: activePlayer.name,
        question: serverState.currentQuestion.text,
        answers: { ...serverState.currentQuestion.answers }
      };
    }

    serverState.currentQuestion = null;
    advanceHostTurn();
  }
}

function advanceHostTurn() {
  let attempts = 0;
  const totalPlayers = serverState.players.length;
  if (totalPlayers === 0) return;

  const isSkipped = (p) => p.hasGuessedCorrectly || p.isSpectator || p.away;

  do {
    serverState.turnIndex = (serverState.turnIndex + 1) % totalPlayers;
    attempts++;
  } while (isSkipped(serverState.players[serverState.turnIndex]) && attempts < totalPlayers);

  const nextPlayer = serverState.players[serverState.turnIndex];
  resetTurnTimerDeadline();

  if (nextPlayer && serverState.state === 'PLAYING' && !isSkipped(nextPlayer)) {
    addHostLog(`👉 <b>Lượt tiếp theo:</b> <b class="text-amber-400">${escapeHtml(nextPlayer.name)}</b>`, { authorId: nextPlayer.id });
  }
}

function renderHostView() {
  const pub = buildPublicState(serverState, Infinity);
  const chars = {};
  const imgs = {};
  serverState.players.forEach(p => {
    if (p.character) chars[p.id] = p.character;
    if (p.img) imgs[p.id] = p.img;
  });
  renderGameState(buildViewState(pub, chars, true, serverState.logs, imgs));
}

// Mỗi thay đổi: tăng số phiên bản, vẽ lại ngay trên máy chủ phòng,
// còn việc gửi đi được gom lại (nhiều thay đổi liên tiếp chỉ tốn 1 tin nhắn).
function broadcastHostState() {
  if (!serverState) return;
  serverState.ver = (serverState.ver || 0) + 1;
  stateRetryCount = 0;
  if (serverState.logs.length > 200) serverState.logs = serverState.logs.slice(-200);
  renderHostView();
  persistHostSession();
  scheduleStatePublish();
}

let statePublishDueAt = 0;
let stateRetryCount = 0;
const STATE_RETRY_DELAYS = [5000, 15000, 30000, 60000];

function scheduleStatePublish(delay = BROADCAST_DEBOUNCE_MS) {
  const dueAt = Date.now() + delay;
  if (statePublishTimer) {
    if (dueAt >= statePublishDueAt) return; // đã có lần gửi sớm hơn, sẽ gửi bản mới nhất
    clearTimeout(statePublishTimer);
  }
  statePublishDueAt = dueAt;
  statePublishTimer = setTimeout(runStatePublish, delay);
}

async function runStatePublish() {
  statePublishTimer = null;
  if (statePublishing) {
    statePublishPending = true;
    return;
  }
  statePublishing = true;
  let ok = false;
  try {
    ok = await publishStateNow();
  } catch (e) {
    console.error('Không gửi được trạng thái:', e);
  } finally {
    statePublishing = false;
  }
  if (statePublishPending) {
    statePublishPending = false;
    scheduleStatePublish(0);
  } else if (ok) {
    stateRetryCount = 0;
  } else if (stateRetryCount < STATE_RETRY_DELAYS.length) {
    // Gửi lại bản mới nhất sau một lúc, để người chơi không bị kẹt ở trạng thái cũ
    scheduleStatePublish(STATE_RETRY_DELAYS[stateRetryCount++]);
  }
}

async function publishStateNow() {
  if (!serverState || !hostIdentity) return false;
  const peers = serverState.players.filter(p => p.id !== myId).map(p => hostPeers[p.id]).filter(Boolean);
  const compress = canCompress && peers.every(p => p.cz);

  // Quá lớn thì bớt nhật ký trước (vẫn giữ vài dòng mới nhất), rồi bỏ ảnh tự thêm của các
  // nhân vật đã lộ (người chơi vẫn còn ảnh nhận riêng lúc chia), bất đắc dĩ mới bỏ hết nhật ký
  const hasPublicImages = serverState.players.some(p => p.img && isPublicCharacter(serverState, p));
  const attempts = [
    ...(hasPublicImages ? STATE_LOG_TAILS.filter(tail => tail > 0).map(tail => [tail, true]) : []),
    ...STATE_LOG_TAILS.map(tail => [tail, false])
  ];
  for (const [tail, withImages] of attempts) {
    const json = JSON.stringify(buildPublicState(serverState, tail, withImages));
    const z = compress ? 1 : 0;
    const d = compress ? await deflateToB64(json) : json;
    const sig = await signString(hostIdentity.signPriv, `STATE|${currentRoomCode}|${z}|${d}`);
    const body = JSON.stringify({ t: 'STATE', s: myId, z, d, sig });
    if (byteLength(body) <= MAX_MESSAGE_BYTES) return publishRaw(body);
  }
  console.error('Trạng thái phòng quá lớn để gửi qua ntfy.');
  warnPublishProblem('Phòng quá đông, không gửi được trạng thái!');
  return false;
}

// Chuẩn bị sẵn tin báo "đang rời" vì khi trang đóng không kịp chạy mã hoá bất đồng bộ
function startBeaconRefresh() {
  const refresh = async () => {
    try {
      const ts = Date.now();
      if (isHost && hostIdentity) {
        const sig = await signString(hostIdentity.signPriv, `HOST_AWAY|${currentRoomCode}|${ts}`);
        preparedBeacon = JSON.stringify({ t: 'HOST_AWAY', s: myId, ts, sig });
      } else if (!isHost && clientHostKeys) {
        const enc = await encryptJson(clientHostKeys.key, { ts }, cipherContext('away', myId));
        preparedBeacon = JSON.stringify({ t: 'AWAY', s: myId, iv: enc.iv, ct: enc.ct });
      }
    } catch (e) {
      console.warn('Không chuẩn bị được tin báo rời:', e);
    }
  };
  clearInterval(beaconRefreshTimer);
  refresh();
  beaconRefreshTimer = setInterval(refresh, BEACON_REFRESH_MS);
}

function handlePageHide() {
  if (leavingIntentionally || !preparedBeacon || !currentRoomCode) return;
  if (isHost && !serverState) return;
  if (!isHost && !clientJoined) return;
  publishBeacon(preparedBeacon);
  if (isHost) hostAwayBeaconSent = true;
}

function handlePageShow(event) {
  if (!event.persisted || !currentRoomCode) return;
  reconnectSocketNowIfNeeded();
  if (isHost && hostAwayBeaconSent) {
    hostAwayBeaconSent = false;
    broadcastHostState();
  } else if (!isHost && clientJoined) {
    sendJoin();
  }
}

// ==========================================
// LOGIC THÀNH VIÊN (CLIENT ENGINE)
// ==========================================
let clientIdentity = null;
let clientExportedIdentity = null;
let clientHostKeys = null;     // { he, hs, key, verifyKey }
let clientSecrets = { sv: -1, chars: {} };
let clientLastVer = 0;
let clientLastPublicState = null;
let clientLogs = [];
let clientJoined = false;
let clientLastJoinSentAt = 0;
let clientLastStateAt = 0;
let clientSeq = 0;
let clientPendingState = null;
let clientWatchdogTimer = null;
let clientSecretsCheckTimer = null;
let clientHostAwaySince = 0;
let expectedHostFingerprint = null;

async function initClient(roomCode, playerName, restored = null) {
  stopRealtime();

  if (!isCryptoSupported()) {
    showToast('Trình duyệt không hỗ trợ mã hoá (cần mở trang qua HTTPS).');
    clearSession();
    return;
  }

  isHost = false;
  myName = playerName;
  currentRoomCode = roomCode.trim().toUpperCase();
  setAuthButtonsLoading(true, 'JOIN', restored ? 'Đang vào lại phòng...' : 'Đang kết nối...');

  clientLastVer = 0;
  clientLastPublicState = null;
  clientLogs = [];
  clientPendingState = null;
  clientHostAwaySince = 0;
  clientJoined = false;

  const canRestore = restored && restored.identity && restored.myId;
  try {
    if (canRestore) {
      myId = restored.myId;
      clientIdentity = await importIdentity(restored.identity);
      clientExportedIdentity = restored.identity;
      clientSecrets = restored.secrets || { sv: -1, chars: {} };
      lastNtfyMessageId = restored.lastMsgId || null;
      expectedHostFingerprint = restored.expectedFingerprint || null;
      clientHostKeys = null;
      if (restored.hostKeys) await pinHostKeys(restored.hostKeys.he, restored.hostKeys.hs);
    } else {
      myId = randomId('user');
      clientIdentity = await generateIdentity(false);
      clientExportedIdentity = await exportIdentity(clientIdentity);
      clientSecrets = { sv: -1, chars: {} };
      clientHostKeys = null;
      lastNtfyMessageId = null;
    }
  } catch (e) {
    console.error('Không khởi tạo được khoá:', e);
    setAuthButtonsLoading(false);
    showToast('Không khởi tạo được kết nối, vui lòng thử lại!');
    clearSession();
    return;
  }

  clientJoinTimeoutTimer = setTimeout(() => {
    abortClientJoin(`Không tìm thấy phòng [${currentRoomCode}] hoặc Chủ phòng chưa sẵn sàng!`);
  }, CLIENT_JOIN_TIMEOUT_MS);

  connectRoomSocket({
    since: canRestore ? lastNtfyMessageId : null,
    onOpen: () => {
      // Tin báo rời phải được tạo SAU tin JOIN, nếu không chủ phòng sẽ coi là tin cũ
      sendJoin().then(() => { if (clientHostKeys) startBeaconRefresh(); });
    },
    onMessage: handleClientMessage
  });

  clientWatchdogTimer = setInterval(checkHostAlive, 5000);
}

async function pinHostKeys(he, hs) {
  clientHostKeys = {
    he,
    hs,
    key: await deriveSharedKey(clientIdentity.ecdhPriv, he),
    verifyKey: await importVerifyKey(hs)
  };
  myRoomFingerprint = await keyFingerprint(hs);
}

function abortClientJoin(message) {
  stopRealtime();
  clearSession();
  clientJoined = false;
  currentRoomCode = '';
  setAuthButtonsLoading(false);
  const screenAuth = document.getElementById('screen-auth');
  const screenLobby = document.getElementById('screen-lobby');
  const screenGame = document.getElementById('screen-game');
  if (screenAuth) screenAuth.classList.remove('hidden');
  if (screenLobby) screenLobby.classList.add('hidden');
  if (screenGame) screenGame.classList.add('hidden');
  showToast(message);
}

function saveClientSession() {
  if (isHost || !clientJoined || !clientExportedIdentity || leavingIntentionally) return;
  saveSession({
    roomCode: currentRoomCode,
    playerName: myName,
    isHost: false,
    myId,
    identity: clientExportedIdentity,
    hostKeys: clientHostKeys ? { he: clientHostKeys.he, hs: clientHostKeys.hs } : null,
    expectedFingerprint: expectedHostFingerprint,
    secrets: clientSecrets,
    lastMsgId: lastNtfyMessageId
  });
}

function sendJoin() {
  clientLastJoinSentAt = Date.now();
  return publishRaw(JSON.stringify({
    t: 'JOIN',
    s: myId,
    name: myName,
    pk: clientIdentity.ecdhPub,
    cz: canDecompress,
    ver: clientLastVer,
    sv: clientSecrets.sv,
    hk: !!clientHostKeys,
    ts: Date.now()
  }));
}

async function handleClientMessage(msg, meta) {
  if (msg.s === myId) return;

  if (msg.t === 'WELCOME' && msg.to === myId) return clientHandleWelcome(msg);
  if (msg.t === 'REJECT' && msg.to === myId) return clientHandleReject(msg);
  if (msg.t === 'STATE') return clientHandleState(msg);
  if (msg.t === 'HOST_AWAY') return clientHandleHostAway(msg);
  if (msg.t === 'REACT') return handleReactionMessage(msg, meta);
}

async function clientHandleWelcome(msg) {
  if (typeof msg.he !== 'string' || typeof msg.hs !== 'string') return;

  let verifyKey;
  try {
    verifyKey = clientHostKeys && clientHostKeys.hs === msg.hs ? clientHostKeys.verifyKey : await importVerifyKey(msg.hs);
  } catch (e) {
    return;
  }
  const signed = `WELCOME|${currentRoomCode}|${msg.to}|${msg.he}|${msg.hs}|${msg.sv}|${msg.iv}|${msg.ct}`;
  if (!(await verifyString(verifyKey, msg.sig, signed))) return;

  if (clientHostKeys) {
    if (clientHostKeys.he !== msg.he || clientHostKeys.hs !== msg.hs) {
      console.warn('Bỏ qua WELCOME từ một khoá chủ phòng khác.');
      return;
    }
  } else {
    if (expectedHostFingerprint && (await keyFingerprint(msg.hs)) !== expectedHostFingerprint) {
      console.warn('Khoá chủ phòng không khớp với mã trong đường dẫn mời, bỏ qua.');
      return;
    }
    await pinHostKeys(msg.he, msg.hs);
    startBeaconRefresh();
  }

  try {
    const secrets = await decryptJson(clientHostKeys.key, msg, cipherContext('h2c', myId));
    const chars = {};
    Object.entries((secrets && secrets.chars) || {}).forEach(([id, name]) => {
      if (id !== myId && typeof name === 'string') chars[id] = name;
    });
    const imgs = {};
    Object.entries((secrets && secrets.imgs) || {}).forEach(([id, url]) => {
      const safe = sanitizeImageUrl(url);
      if (id !== myId && chars[id] && safe) imgs[id] = safe;
    });
    clientSecrets = { sv: msg.sv, chars, imgs };
  } catch (e) {
    console.warn('Không giải mã được dữ liệu bí mật:', e);
    return;
  }

  if (clientPendingState) {
    const pending = clientPendingState;
    clientPendingState = null;
    await clientHandleState(pending);
  } else if (clientLastPublicState) {
    renderClientView();
  }
  saveClientSession();
}

async function clientHandleReject(msg) {
  if (clientHostKeys) {
    const ok = await verifyString(clientHostKeys.verifyKey, msg.sig, `REJECT|${currentRoomCode}|${msg.to}|${msg.reason}`);
    if (!ok) return;
  } else if (clientJoined) {
    return;
  }

  if (msg.reason === 'name') {
    abortClientJoin('Tên này đã có người dùng trong phòng, hãy chọn tên khác!');
  } else if (msg.reason === 'kicked') {
    abortClientJoin('Bạn đã bị Chủ phòng mời ra khỏi phòng này.');
  } else {
    abortClientJoin('Chủ phòng đã từ chối yêu cầu vào phòng.');
  }
}

async function clientHandleState(msg) {
  if (!clientHostKeys) {
    clientPendingState = msg; // chờ WELCOME để có khoá xác minh
    return;
  }
  if (typeof msg.d !== 'string') return;

  const ok = await verifyString(clientHostKeys.verifyKey, msg.sig, `STATE|${currentRoomCode}|${msg.z}|${msg.d}`);
  if (!ok) {
    console.warn('Bỏ qua trạng thái không có chữ ký hợp lệ của chủ phòng.');
    return;
  }

  let pub;
  try {
    pub = JSON.parse(msg.z ? await inflateFromB64(msg.d) : msg.d);
  } catch (e) {
    console.error('Không đọc được trạng thái phòng:', e);
    return;
  }
  if (!pub || pub.code !== currentRoomCode || !Array.isArray(pub.players)) return;
  if (typeof pub.ver !== 'number' || pub.ver <= clientLastVer) return;

  clientLastVer = pub.ver;
  clientLastStateAt = Date.now();
  clientHostAwaySince = 0;
  setStatusBanner('host', null);
  // Đổi hạn lượt theo đồng hồ của máy này (tránh lệch giờ giữa các máy)
  pub.localDeadline = pub.turnDeadline ? pub.turnDeadline - pub.now + Date.now() : null;
  mergeClientLogs(pub.logs);

  if (pub.closed) {
    leavingIntentionally = true;
    stopRealtime();
    clearSession();
    alert('Chủ phòng đã đóng phòng.');
    location.reload();
    return;
  }

  if (Array.isArray(pub.kicked) && pub.kicked.includes(myId)) {
    leavingIntentionally = true;
    stopRealtime();
    clearSession();
    alert('Bạn đã bị Chủ phòng mời ra khỏi phòng!');
    location.reload();
    return;
  }

  const me = pub.players.find(p => p.id === myId);
  if (!me) {
    if (clientJoined && Date.now() - clientLastJoinSentAt > 10000) {
      // Chủ phòng không còn biết mình (vd. vừa tạo lại phòng): xin vào lại
      showToast('Đang vào lại phòng...');
      sendJoin();
    }
    return;
  }

  if (!clientJoined) {
    clientJoined = true;
    clearTimeout(clientJoinTimeoutTimer);
    clientJoinTimeoutTimer = null;
    setAuthButtonsLoading(false);
    enterLobbyUI(currentRoomCode, false);
    showToast('Kết nối phòng thành công!');
  }

  clientLastPublicState = pub;
  saveClientSession();
  renderClientView();

  // Thiếu bảng nhân vật mới (vd. WELCOME bị mất): xin lại sau vài giây
  clearTimeout(clientSecretsCheckTimer);
  if (pub.sv !== clientSecrets.sv && pub.state !== 'LOBBY') {
    clientSecretsCheckTimer = setTimeout(() => {
      const latest = clientLastPublicState;
      if (latest && latest.sv !== clientSecrets.sv && Date.now() - clientLastJoinSentAt > 8000) sendJoin();
    }, 6000);
  }
}

function mergeClientLogs(logs) {
  if (!Array.isArray(logs)) return;
  const known = new Set(clientLogs.map(l => l.id));
  logs.forEach(log => {
    if (log && typeof log === 'object' && log.id && !known.has(log.id)) {
      clientLogs.push(log);
      known.add(log.id);
    }
  });
  if (clientLogs.length > 300) clientLogs = clientLogs.slice(-300);
}

function renderClientView() {
  if (!clientLastPublicState) return;
  renderGameState(buildViewState(clientLastPublicState, clientSecrets.chars, false, clientLogs, clientSecrets.imgs));
}

async function clientHandleHostAway(msg) {
  if (!clientHostKeys || typeof msg.ts !== 'number') return;
  if (Math.abs(Date.now() - msg.ts) > 120000) return;
  const ok = await verifyString(clientHostKeys.verifyKey, msg.sig, `HOST_AWAY|${currentRoomCode}|${msg.ts}`);
  if (!ok) return;
  clientHostAwaySince = Date.now();
  setStatusBanner('host', 'Chủ phòng đang mất kết nối, đang chờ quay lại...');
}

function checkHostAlive() {
  if (!clientJoined) return;
  const now = Date.now();

  if (clientHostAwaySince && now - clientHostAwaySince > 60000) {
    setStatusBanner('host', 'Chủ phòng chưa quay lại. Bạn có thể tiếp tục chờ hoặc rời phòng.');
    return;
  }

  // Khi bật hẹn giờ, chủ phòng chắc chắn phải gửi trạng thái mới lúc hết lượt
  const pub = clientLastPublicState;
  if (pub && pub.state === 'PLAYING' && pub.timerEnabled && pub.localDeadline &&
      now > pub.localDeadline + 20000 && clientLastStateAt < pub.localDeadline) {
    setStatusBanner('host', 'Không nhận được cập nhật từ Chủ phòng...');
  }
}

async function sendAction(type, payload = {}) {
  if (isHost) {
    handleClientAction(myId, { type, payload });
    return true;
  }
  if (!clientHostKeys || !clientJoined) {
    showToast('Chưa kết nối xong với Chủ phòng!');
    return false;
  }
  try {
    clientSeq = Math.max(clientSeq + 1, Date.now());
    const enc = await encryptJson(clientHostKeys.key, { type, payload, n: clientSeq }, cipherContext('c2h', myId));
    return await publishRaw(JSON.stringify({ t: 'ACT', s: myId, iv: enc.iv, ct: enc.ct }));
  } catch (e) {
    console.error('Không gửi được thao tác:', e);
    showToast('Không gửi được thao tác, vui lòng thử lại!');
    return false;
  }
}

// ==========================================
// BIỂU CẢM (gửi thẳng lên kênh phòng, không cần chủ phòng chuyển tiếp)
// ==========================================
function handleReactionMessage(msg, meta) {
  if (!ALLOWED_REACTIONS.includes(msg.e)) return;
  if (meta && meta.time && Date.now() / 1000 - meta.time > 15) return; // tin cũ phát lại
  const players = isHost ? (serverState && serverState.players) : (clientLastPublicState && clientLastPublicState.players);
  const sender = players && players.find(p => p.id === msg.s);
  if (!sender) return;
  spawnFloatingEmoji(msg.e, sender.name);
}

window.kickPlayer = function(targetId) {
  if (!isHost || !serverState) return;
  const target = serverState.players.find(p => p.id === targetId);
  if (!target) return;
  sound.pop();
  if (confirm(`Mời [${target.name}] ra khỏi phòng?`)) {
    sendAction('KICK_PLAYER', { targetId });
  }
};

// ==========================================
// BIỂU QUYẾT 2 BƯỚC (TWO-STEP VOTE)
// ==========================================
window.selectVoteOption = function(answer) {
  if (hasVotedCurrentQuestion) return;
  sound.pop();
  selectedVoteOption = answer;

  document.querySelectorAll('.vote-opt-btn').forEach(btn => {
    btn.classList.remove('ring-2', 'ring-amber-400', 'ring-emerald-400', 'ring-rose-400', 'bg-slate-700');
  });

  const pendingVoteLabel = document.getElementById('pending-vote-label');
  const panelVoteConfirm = document.getElementById('panel-vote-confirm');

  if (answer === 'YES' || answer === 'CORRECT') {
    const btn = document.getElementById(answer === 'YES' ? 'btn-vote-yes' : 'btn-guess-correct');
    if (btn) btn.classList.add('ring-2', 'ring-emerald-400');
    if (pendingVoteLabel) {
      pendingVoteLabel.textContent = answer === 'YES' ? 'CÓ' : 'ĐÚNG RỒI';
      pendingVoteLabel.className = 'font-black text-xs sm:text-sm ml-1 text-emerald-400';
    }
  } else if (answer === 'NO' || answer === 'WRONG') {
    const btn = document.getElementById(answer === 'NO' ? 'btn-vote-no' : 'btn-guess-wrong');
    if (btn) btn.classList.add('ring-2', 'ring-rose-400');
    if (pendingVoteLabel) {
      pendingVoteLabel.textContent = answer === 'NO' ? 'KHÔNG' : 'SAI RỒI';
      pendingVoteLabel.className = 'font-black text-xs sm:text-sm ml-1 text-rose-400';
    }
  } else {
    const btnVoteUnknown = document.getElementById('btn-vote-unknown');
    if (btnVoteUnknown) btnVoteUnknown.classList.add('ring-2', 'ring-amber-400');
    if (pendingVoteLabel) {
      pendingVoteLabel.textContent = 'KHÔNG RÕ';
      pendingVoteLabel.className = 'font-black text-xs sm:text-sm ml-1 text-slate-300';
    }
  }

  if (panelVoteConfirm) panelVoteConfirm.classList.remove('hidden');
};

function setVoteButtonsDisabled(disabled) {
  document.querySelectorAll('.vote-opt-btn').forEach(btn => {
    btn.disabled = disabled;
    if (disabled) {
      btn.classList.add('opacity-40', 'cursor-not-allowed');
    } else {
      btn.classList.remove('opacity-40', 'cursor-not-allowed', 'ring-2', 'ring-amber-400', 'ring-emerald-400', 'ring-rose-400');
    }
  });
}

// ==========================================
// RENDER GIAO DIỆN CHUNG & CLIENT TIMER LOOP
// ==========================================
function enterLobbyUI(roomCode, amIHost) {
  const screenAuth = document.getElementById('screen-auth');
  const screenLobby = document.getElementById('screen-lobby');
  const btnToggleNotepad = document.getElementById('btn-toggle-notepad');
  const panelReactions = document.getElementById('panel-reactions');
  const lobbyRoomCode = document.getElementById('lobby-room-code');
  const hostSettings = document.getElementById('host-settings');
  const btnStartGame = document.getElementById('btn-start-game');
  const waitHostMsg = document.getElementById('wait-host-msg');

  if (screenAuth) screenAuth.classList.add('hidden');
  if (screenLobby) screenLobby.classList.remove('hidden');
  if (btnToggleNotepad) btnToggleNotepad.classList.add('hidden');
  if (panelReactions) panelReactions.classList.add('hidden');
  if (lobbyRoomCode) lobbyRoomCode.textContent = roomCode;

  if (amIHost) {
    loadCharacterPool();
    updateCharacterVaultUI();
    updateTimerPillsUI();
    updateMaxQuestionsPillsUI();
    if (hostSettings) hostSettings.classList.remove('hidden');
    if (btnStartGame) btnStartGame.classList.remove('hidden');
    if (waitHostMsg) waitHostMsg.classList.add('hidden');
  } else {
    if (hostSettings) hostSettings.classList.add('hidden');
    if (btnStartGame) btnStartGame.classList.add('hidden');
    if (waitHostMsg) waitHostMsg.classList.remove('hidden');
  }
}

// Huy hiệu mức độ ở sảnh, lấy từ trạng thái phòng (ẩn khi phòng không dùng gói có sẵn nào)
function setDifficultyBadge(label) {
  const badge = document.getElementById('badge-lobby-difficulty');
  if (!badge) return;
  badge.textContent = label || '';
  badge.classList.toggle('hidden', !label);
}

function updateCharacterVaultUI() {
  const lobbyCharCount = document.getElementById('lobby-char-count');
  const modalTotalChars = document.getElementById('modal-total-chars');
  const badgeCurrentTheme = document.getElementById('badge-current-theme');
  const modalCharTags = document.getElementById('modal-char-tags');

  if (lobbyCharCount) lobbyCharCount.textContent = currentCharacterPool.length;
  if (modalTotalChars) modalTotalChars.textContent = currentCharacterPool.length;
  if (badgeCurrentTheme) badgeCurrentTheme.textContent = currentThemeName;

  if (!modalCharTags) return;

  const filtered = currentCharacterPool.filter(c => 
    !searchQuery || c.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (filtered.length === 0) {
    modalCharTags.innerHTML = `<span class="text-xs text-slate-500 italic p-2">Không tìm thấy thẻ nào...</span>`;
    return;
  }

  modalCharTags.innerHTML = filtered.map((char) => {
    const realIndex = currentCharacterPool.indexOf(char);
    const hasImage = !!customImages[normalizeCharKey(char)];
    return `
      <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-900 border ${hasImage ? 'border-emerald-500/60' : 'border-slate-700/80'} text-xs font-semibold text-slate-200">
        <span>${escapeHtml(char)}</span>
        <button onclick="editCharacterImage(${realIndex})" title="${hasImage ? 'Đổi hoặc xoá ảnh đã gắn' : 'Gắn link ảnh'}" class="ml-0.5 ${hasImage ? '' : 'opacity-30 hover:opacity-100'} transition">🖼</button>
        <button onclick="removeCharacter(${realIndex})" class="text-slate-500 hover:text-rose-400 font-bold ml-0.5">✕</button>
      </span>
    `;
  }).join('');
}

const DIFFICULTY_BUTTON_STYLES = {
  easy: 'bg-emerald-500/15 border-emerald-400 text-emerald-300 ring-1 ring-emerald-400/40 shadow-sm',
  medium: 'bg-amber-500/15 border-amber-400 text-amber-300 ring-1 ring-amber-400/40 shadow-sm',
  hard: 'bg-rose-500/15 border-rose-400 text-rose-300 ring-1 ring-rose-400/40 shadow-sm'
};

// Nút chọn mức độ; số tên mỗi mức tính trên các gói có sẵn đang chọn
function renderModalDifficultyButtons() {
  const section = document.getElementById('modal-difficulty-section');
  const container = document.getElementById('modal-difficulty-buttons');
  const hint = document.getElementById('modal-difficulty-hint');
  const levels = difficultyLevels();
  if (section) section.classList.toggle('hidden', !levels.length);
  if (!container || !levels.length) return;

  const chosenThemes = selectedPresetKeys.map(k => window.PRESET_THEMES && window.PRESET_THEMES[k]).filter(Boolean);
  container.innerHTML = levels.map(level => {
    const isSelected = selectedDifficultyKeys.includes(level.key);
    const count = chosenThemes.reduce((n, t) => n + (Array.isArray(t[level.key]) ? t[level.key].length : 0), 0);
    const style = isSelected
      ? (DIFFICULTY_BUTTON_STYLES[level.key] || DIFFICULTY_BUTTON_STYLES.medium)
      : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-600 hover:bg-slate-850 hover:text-slate-200';
    return `
      <button onclick="toggleDifficulty('${escapeHtml(level.key)}')" aria-pressed="${isSelected}" title="${escapeHtml(level.name)}: ${escapeHtml(level.hint)}" class="p-2.5 rounded-xl border text-xs font-bold transition text-left flex flex-col justify-between ${style}">
        <div class="flex items-start justify-between w-full mb-0.5 gap-1">
          <span class="font-black text-xs leading-snug">${escapeHtml(level.emoji || '')} ${escapeHtml(level.name)}</span>
          <span class="text-[10px] flex-shrink-0 ${isSelected ? '' : 'text-transparent'}">✓</span>
        </div>
        <span class="text-[10px] ${isSelected ? 'opacity-80 font-medium' : 'text-slate-500'}">${count} tên</span>
      </button>
    `;
  }).join('');

  if (hint) {
    hint.textContent = levels.map(l => `${l.name}: ${l.hint}`).join(' · ') + '. Tên tự thêm và gói Sheet luôn được dùng.';
  }
}

function renderModalPresetButtons() {
  renderModalDifficultyButtons();
  const modalPresetButtons = document.getElementById('modal-preset-buttons');
  if (!modalPresetButtons) return;

  const builtInHtml = window.PRESET_THEMES ? Object.keys(window.PRESET_THEMES).map(key => {
    const preset = window.PRESET_THEMES[key];
    const isSelected = selectedPresetKeys.includes(key);
    return `
      <button onclick="togglePresetTheme('${key}')" class="p-2.5 rounded-xl border text-xs font-bold transition text-left flex flex-col justify-between relative ${
        isSelected 
          ? 'bg-amber-500/20 border-amber-400 text-amber-300 ring-1 ring-amber-400/40 shadow-sm' 
          : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-600 hover:bg-slate-850 hover:text-slate-200'
      }">
        <div class="flex items-start justify-between w-full mb-0.5 gap-1">
          <span class="font-black text-xs leading-snug line-clamp-2 break-words">${escapeHtml(preset.name)}</span>
          <span class="text-[10px] flex-shrink-0 ${isSelected ? 'text-amber-300' : 'text-transparent'}">✓</span>
        </div>
        <span class="text-[10px] ${isSelected ? 'text-amber-400/80 font-medium' : 'text-slate-500'}">${presetNamesAtSelectedLevels(preset).length} tên</span>
      </button>
    `;
  }).join('') : '';

  const sheetKeys = Object.keys(sheetThemes);
  const sheetHtml = sheetKeys.map(key => {
    const theme = sheetThemes[key];
    const isSelected = selectedPresetKeys.includes(key);
    return `
      <button onclick="togglePresetTheme('${key}')" class="p-2.5 rounded-xl border text-xs font-bold transition text-left flex flex-col justify-between relative ${
        isSelected 
          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 ring-1 ring-cyan-400/40 shadow-sm' 
          : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-cyan-500/50 hover:bg-slate-850 hover:text-slate-200'
      }">
        <div class="flex items-start justify-between w-full mb-0.5 gap-1">
          <span class="font-black text-xs leading-snug line-clamp-2 break-words">${escapeHtml(theme.name)}</span>
          <div class="flex items-center gap-1 flex-shrink-0">
            <span class="text-[10px] ${isSelected ? 'text-cyan-300' : 'text-transparent'}">✓</span>
            <span onclick="deleteSheetTheme('${key}', event)" title="Xóa gói Sheet này" class="text-slate-500 hover:text-rose-400 font-bold px-1 rounded hover:bg-slate-800 transition">✕</span>
          </div>
        </div>
        <span class="text-[10px] ${isSelected ? 'text-cyan-400/90 font-medium' : 'text-slate-500'}">${theme.list.length} tên</span>
      </button>
    `;
  }).join('');

  modalPresetButtons.innerHTML = builtInHtml + sheetHtml;
}

function handleClientTimer(data) {
  if (localTimerInterval) clearInterval(localTimerInterval);

  const gameTimerContainer = document.getElementById('game-timer-container');
  const gameTimerText = document.getElementById('game-timer-text');
  const timerProgressBarWrap = document.getElementById('timer-progress-bar-wrap');
  const timerProgressBar = document.getElementById('timer-progress-bar');

  if (!data.timerEnabled || data.state !== 'PLAYING' || !data.turnDeadline) {
    if (gameTimerContainer) {
      gameTimerContainer.classList.add('hidden');
      gameTimerContainer.classList.remove('flex');
    }
    if (timerProgressBarWrap) timerProgressBarWrap.classList.add('hidden');
    return;
  }

  if (gameTimerContainer) {
    gameTimerContainer.classList.remove('hidden');
    gameTimerContainer.classList.add('flex');
  }
  if (timerProgressBarWrap) timerProgressBarWrap.classList.remove('hidden');

  const totalDurationSec = data.timerDuration || 45;

  const updateVisual = () => {
    const remainingMs = data.turnDeadline - Date.now();
    const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
    const progressPct = Math.max(0, Math.min(100, (remainingMs / (totalDurationSec * 1000)) * 100));

    if (gameTimerText) gameTimerText.textContent = `${remainingSec}s`;
    if (timerProgressBar) timerProgressBar.style.width = `${progressPct}%`;

    if (remainingSec <= 10) {
      if (gameTimerText) gameTimerText.className = 'text-rose-400 font-black tracking-wider animate-urgent';
      if (timerProgressBar) timerProgressBar.className = 'bg-rose-500 h-full transition-all duration-200';
      
      if (remainingSec <= 5 && remainingSec > 0 && lastTickedSecond !== remainingSec) {
        lastTickedSecond = remainingSec;
        sound.tick();
      }
    } else {
      if (gameTimerText) gameTimerText.className = 'text-amber-400 font-black tracking-wider';
      if (timerProgressBar) timerProgressBar.className = 'bg-amber-400 h-full transition-all duration-200';
    }
  };

  updateVisual();
  localTimerInterval = setInterval(updateVisual, 250);
}

function renderGameState(data) {
  currentRoomCode = data.roomCode;
  const shownImages = new Map();
  
  const badgeCurrentTheme = document.getElementById('badge-current-theme');
  const badgeLobbyTimer = document.getElementById('badge-lobby-timer');
  const badgeLobbyQuestions = document.getElementById('badge-lobby-questions');
  const screenAuth = document.getElementById('screen-auth');
  const screenLobby = document.getElementById('screen-lobby');
  const screenGame = document.getElementById('screen-game');
  const btnToggleNotepad = document.getElementById('btn-toggle-notepad');
  const panelReactions = document.getElementById('panel-reactions');
  const modalLeaderboard = document.getElementById('modal-leaderboard');
  const lobbyPlayerCount = document.getElementById('lobby-player-count');
  const lobbyPlayerList = document.getElementById('lobby-player-list');

  const gameRoomCode = document.getElementById('game-room-code');
  const gameQuestionsBadge = document.getElementById('game-questions-badge');
  const gameQuestionsText = document.getElementById('game-questions-text');
  const turnBanner = document.getElementById('turn-banner');
  const btnRestartGame = document.getElementById('btn-restart-game');
  const leaderboardPlayerList = document.getElementById('leaderboard-player-list');
  const btnLeaderboardRestart = document.getElementById('btn-leaderboard-restart');
  const leaderboardWaitMsg = document.getElementById('leaderboard-wait-msg');
  const playersGrid = document.getElementById('players-grid');

  const panelLastResult = document.getElementById('panel-last-result');
  const lastResultText = document.getElementById('last-result-text');
  const lastResultBadges = document.getElementById('last-result-badges');

  const panelMyTurn = document.getElementById('panel-my-turn');
  const inputQuestion = document.getElementById('input-question');
  const btnSendQuestion = document.getElementById('btn-send-question');
  const btnOpenQuestionAssistant = document.getElementById('btn-open-question-assistant');
  const turnLimitWarning = document.getElementById('turn-limit-warning');

  const panelVoteConfirm = document.getElementById('panel-vote-confirm');
  const votePanelTitle = document.getElementById('vote-panel-title');
  const currentQuestionText = document.getElementById('current-question-text');
  const guessVerifyExtra = document.getElementById('guess-verify-extra');
  const guessRealCharName = document.getElementById('guess-real-char-name');
  const guessRealCharAvatar = document.getElementById('guess-real-char-avatar');
  const votingButtonsRegular = document.getElementById('voting-buttons-regular');
  const votingButtonsGuess = document.getElementById('voting-buttons-guess');
  const voteCounterBadge = document.getElementById('vote-counter-badge');
  const voteResults = document.getElementById('vote-results');

  if (data.currentThemeName && badgeCurrentTheme) {
    badgeCurrentTheme.textContent = data.currentThemeName;
  }
  setDifficultyBadge(typeof data.difficultyLabel === 'string' ? data.difficultyLabel : '');

  if (badgeLobbyTimer) {
    if (data.timerEnabled) {
      badgeLobbyTimer.textContent = `⏱️ ${data.timerDuration}s`;
    } else {
      badgeLobbyTimer.textContent = '⏱️ Không giới hạn';
    }
  }

  if (badgeLobbyQuestions) {
    if (data.maxQuestionsEnabled) {
      badgeLobbyQuestions.textContent = `🎯 ${data.maxQuestionsCount} câu`;
    } else {
      badgeLobbyQuestions.textContent = '🎯 ∞ câu';
    }
  }

  const me = data.players.find(p => p.isYou);
  const amISpectator = me?.isSpectator || false;

  if (data.state === 'LOBBY') {
    if (screenAuth) screenAuth.classList.add('hidden');
    if (screenLobby) screenLobby.classList.remove('hidden');
    if (screenGame) screenGame.classList.add('hidden');
    if (btnToggleNotepad) btnToggleNotepad.classList.add('hidden');
    if (panelReactions) panelReactions.classList.add('hidden');
    if (modalLeaderboard) modalLeaderboard.classList.add('hidden');
    previousActivePlayerId = null;
    handleClientTimer(data);

    if (lobbyPlayerCount) lobbyPlayerCount.textContent = data.players.length;
    if (lobbyPlayerList) {
      lobbyPlayerList.innerHTML = data.players.map(p => `
        <div class="bg-slate-950/80 border ${p.isYou ? 'border-indigo-500/80 ring-1 ring-indigo-500/30' : 'border-slate-800'} p-2.5 rounded-2xl flex items-center justify-between">
          <div class="flex items-center gap-1.5 overflow-hidden">
            <span class="font-extrabold text-xs sm:text-sm text-slate-100 truncate">${escapeHtml(p.name)}</span>
            ${p.isYou ? '<span class="px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 font-bold text-[9px]">Bạn</span>' : ''}
            ${p.id === data.hostId ? '<span class="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-bold text-[9px]">Host</span>' : ''}
            ${p.away ? '<span class="px-1.5 py-0.2 rounded bg-slate-700/60 text-slate-300 font-bold text-[9px]">Vắng</span>' : ''}
          </div>

          ${(data.isHost && p.id !== data.hostId) ? `
            <button onclick="kickPlayer(this.dataset.id)" data-id="${escapeHtml(p.id)}" class="px-2 py-0.5 bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 rounded-lg text-[10px] font-bold transition flex-shrink-0">
              Đá
            </button>
          ` : ''}
        </div>
      `).join('');
    }
  } else if (data.state === 'PLAYING' || data.state === 'ENDED') {
    if (screenLobby) screenLobby.classList.add('hidden');
    if (screenGame) screenGame.classList.remove('hidden');
    if (panelReactions) panelReactions.classList.remove('hidden');

    if (btnToggleNotepad) {
      if (amISpectator) btnToggleNotepad.classList.add('hidden');
      else btnToggleNotepad.classList.remove('hidden');
    }

    handleClientTimer(data);

    if (gameRoomCode) gameRoomCode.textContent = data.roomCode;
    const activePlayer = data.players.find(p => p.id === data.activePlayerId);
    const isMyTurn = data.activePlayerId === myId && !amISpectator;

    if (gameQuestionsBadge && gameQuestionsText) {
      if (data.maxQuestionsEnabled && !amISpectator) {
        const used = me?.questionsAskedCount || 0;
        const max = data.maxQuestionsCount || 15;
        gameQuestionsBadge.classList.remove('hidden');
        gameQuestionsBadge.classList.add('flex');
        gameQuestionsText.textContent = `${used}/${max}`;
        if (used >= max) {
          gameQuestionsText.className = 'text-rose-400 font-mono font-black animate-pulse';
        } else {
          gameQuestionsText.className = 'text-emerald-400 font-mono font-black';
        }
      } else {
        gameQuestionsBadge.classList.add('hidden');
        gameQuestionsBadge.classList.remove('flex');
      }
    }

    if (data.state === 'PLAYING' && isMyTurn && previousActivePlayerId !== data.activePlayerId) {
      sound.yourTurn();
    }
    previousActivePlayerId = data.activePlayerId;

    if (btnRestartGame) {
      if (data.state === 'ENDED' && data.isHost) {
        btnRestartGame.classList.remove('hidden');
      } else {
        btnRestartGame.classList.add('hidden');
      }
    }

    if (data.state === 'ENDED') {
      if (turnBanner) {
        turnBanner.textContent = 'Hoàn tất ván đấu';
        turnBanner.className = 'text-xs font-extrabold px-3 py-1 rounded-full bg-emerald-500 text-slate-950 shadow-md';
      }

      const sortedPlayers = [...data.players].filter(p => !p.isSpectator).sort((a, b) => {
        if (a.finishRank && b.finishRank) return a.finishRank - b.finishRank;
        if (a.finishRank) return -1;
        if (b.finishRank) return 1;
        return a.questionsAskedCount - b.questionsAskedCount;
      });

      if (leaderboardPlayerList) {
        setHtmlIfChanged(leaderboardPlayerList, sortedPlayers.map((p, idx) => {
          let rankBadge = `<span class="w-5 text-center font-bold text-slate-500 text-xs">#${idx + 1}</span>`;
          if (p.finishRank === 1) rankBadge = `<span class="text-base">🥇</span>`;
          else if (p.finishRank === 2) rankBadge = `<span class="text-base">🥈</span>`;
          else if (p.finishRank === 3) rankBadge = `<span class="text-base">🥉</span>`;

          return `
            <div class="p-2.5 rounded-xl bg-slate-950/80 border ${p.isYou ? 'border-amber-500/50 bg-amber-500/5' : 'border-slate-800'} flex items-center justify-between">
              <div class="flex items-center gap-2 overflow-hidden">
                ${rankBadge}
                ${characterAvatarHtml(p.character, 'w-9 h-9 text-lg', shownImages, p.customImage)}
                <div class="overflow-hidden">
                  <div class="flex items-center gap-1">
                    <span class="font-black text-xs text-slate-100 truncate">${escapeHtml(p.name)}</span>
                    ${p.isYou ? '<span class="px-1 py-0.2 rounded bg-indigo-500/20 text-indigo-300 font-bold text-[9px]">Bạn</span>' : ''}
                  </div>
                  <span class="text-[11px] text-emerald-400 font-bold block truncate">🎯 ${escapeHtml(p.character)}</span>
                </div>
              </div>

              <div class="text-right flex-shrink-0">
                <span class="text-xs font-black text-slate-200">${p.questionsAskedCount || 0} câu</span>
              </div>
            </div>
          `;
        }).join(''));
      }

      if (btnLeaderboardRestart && leaderboardWaitMsg) {
        if (data.isHost) {
          btnLeaderboardRestart.classList.remove('hidden');
          leaderboardWaitMsg.classList.add('hidden');
        } else {
          btnLeaderboardRestart.classList.add('hidden');
          leaderboardWaitMsg.classList.remove('hidden');
        }
      }

      if (modalLeaderboard) modalLeaderboard.classList.remove('hidden');
    } else {
      if (modalLeaderboard) modalLeaderboard.classList.add('hidden');
      if (turnBanner) {
        if (amISpectator) {
          turnBanner.textContent = `👀 Đang xem: ${activePlayer?.name || '...'}`;
          turnBanner.className = 'text-xs font-bold px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/40';
        } else {
          turnBanner.textContent = isMyTurn ? 'LƯỢT CỦA BẠN' : `Lượt: ${activePlayer?.name || '...'}`;
          turnBanner.className = `text-xs font-bold px-3 py-1 rounded-full transition-all ${
            isMyTurn 
              ? 'bg-amber-400 text-slate-950 font-black shadow-md shadow-amber-400/30' 
              : 'bg-slate-800 text-slate-300 border border-slate-700'
          }`;
        }
      }
    }

    if (playersGrid) {
      setHtmlIfChanged(playersGrid, data.players.map(p => {
        const isCurrentTurn = p.id === data.activePlayerId;
        const isSelf = p.isYou;

        let cardBorderClass = 'border-slate-800/80 bg-slate-900/90';
        if (isCurrentTurn) {
          cardBorderClass = 'border-amber-400 glow-active-turn bg-slate-900/95';
        } else if (isSelf) {
          cardBorderClass = 'border-indigo-500/60 bg-indigo-950/20';
        }

        return `
          <div class="relative border-2 ${cardBorderClass} backdrop-blur-md rounded-2xl p-2.5 sm:p-3 flex flex-col items-center text-center transition-all duration-300">
            
            ${(data.isHost && p.id !== data.hostId) ? `
              <button onclick="kickPlayer(this.dataset.id)" data-id="${escapeHtml(p.id)}" title="Mời ra" class="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-slate-800 hover:bg-rose-600 text-slate-400 hover:text-white text-[9px] font-bold flex items-center justify-center transition border border-slate-700">
                ✕
              </button>
            ` : ''}

            <div class="w-full flex items-center justify-center gap-1 mb-1.5 pb-1.5 border-b border-slate-800 pr-3 pl-1">
              <span class="text-xs sm:text-sm font-black text-slate-100 truncate">
                ${escapeHtml(p.name)}
              </span>
              ${p.isSpectator ? '<span class="px-1 rounded bg-sky-500/20 text-sky-300 text-[8px] font-bold">Xem</span>' : ''}
              ${p.away ? '<span class="px-1 rounded bg-slate-700/60 text-slate-300 text-[8px] font-bold">Vắng</span>' : ''}
              ${isSelf ? '<span class="px-1 rounded bg-indigo-500/20 text-indigo-300 text-[8px] font-bold">Bạn</span>' : ''}
              ${p.id === data.hostId ? '<span class="px-1 rounded bg-amber-500/20 text-amber-300 text-[8px] font-bold">Host</span>' : ''}
            </div>

            <div class="w-full py-2 px-1 rounded-xl bg-slate-950 border border-slate-800/90 flex flex-col items-center justify-center gap-1.5 min-h-[46px] shadow-inner">
              ${p.isSpectator ? '' : characterAvatarHtml(p.character, 'w-14 h-14 sm:w-16 sm:h-16 text-2xl sm:text-3xl', shownImages, p.customImage)}
              <span class="font-extrabold text-xs sm:text-sm ${p.character === '???' ? 'text-amber-400 font-mono tracking-widest text-base' : (p.isSpectator ? 'text-slate-500 text-xs' : 'text-emerald-400')}">
                ${escapeHtml(p.character)}
              </span>
            </div>

            <div class="mt-1.5 text-[9px] sm:text-[10px] font-semibold text-slate-400 flex items-center gap-1">
              ${p.isSpectator 
                ? '<span class="text-sky-400">Khán giả</span>'
                : (p.hasGuessedCorrectly 
                  ? `<span class="text-emerald-400 font-bold">Đoán đúng (#${p.finishRank})</span>` 
                  : (p.character === '???' ? `<span class="text-slate-500">${data.maxQuestionsEnabled ? `${p.questionsAskedCount || 0}/${data.maxQuestionsCount} câu` : 'Mọi người thấy'}</span>` : '<span class="text-slate-400">Nhân vật</span>'))
              }
            </div>
          </div>
        `;
      }).join(''));
    }

    if (data.lastTurnResult && panelLastResult) {
      panelLastResult.classList.remove('hidden');
      if (lastResultText) lastResultText.textContent = `"${data.lastTurnResult.question}" (bởi ${data.lastTurnResult.askedBy})`;
      
      const answers = data.lastTurnResult.answers || {};
      const answerKeys = Object.keys(answers);
      if (lastResultBadges) {
        lastResultBadges.innerHTML = answerKeys.map(pId => {
          const voter = data.players.find(p => p.id === pId);
          const ans = answers[pId];
          let badgeClass = 'bg-slate-800 text-slate-300 border-slate-700';
          let label = ans;
          if (ans === 'YES' || ans === 'CORRECT') {
            badgeClass = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
            label = ans === 'YES' ? 'CÓ' : 'ĐÚNG';
          } else if (ans === 'NO' || ans === 'WRONG') {
            badgeClass = 'bg-rose-500/20 text-rose-300 border-rose-500/40';
            label = ans === 'NO' ? 'KHÔNG' : 'SAI';
          } else if (ans === 'UNKNOWN') {
            label = 'KHÔNG RÕ';
          }
          return `<span class="px-2 py-0.5 rounded-lg border ${badgeClass} text-[11px] font-semibold"><b class="text-amber-300">${escapeHtml(voter?.name || '...')}:</b> ${escapeHtml(label)}</span>`;
        }).join('');
      }
    } else if (panelLastResult) {
      panelLastResult.classList.add('hidden');
    }

    if (panelMyTurn) {
      if (isMyTurn && data.state === 'PLAYING') {
        panelMyTurn.classList.remove('hidden');

        const isLimitReached = data.maxQuestionsEnabled && (me?.questionsAskedCount >= data.maxQuestionsCount);
        if (isLimitReached) {
          if (inputQuestion) {
            inputQuestion.disabled = true;
            inputQuestion.placeholder = 'Đã hết câu hỏi! Hãy chốt đoán tên hoặc bỏ lượt.';
          }
          if (btnSendQuestion) btnSendQuestion.disabled = true;
          if (btnOpenQuestionAssistant) btnOpenQuestionAssistant.disabled = true;
          if (turnLimitWarning) {
            turnLimitWarning.textContent = 'Hết lượt hỏi: Hãy chốt đoán tên';
            turnLimitWarning.className = 'text-[11px] text-rose-400 font-extrabold animate-pulse';
          }
        } else {
          if (inputQuestion) {
            inputQuestion.disabled = false;
            inputQuestion.placeholder = 'Hỏi một câu Có/Không (Ví dụ: Tôi có phải là diễn viên không?)...';
          }
          if (btnSendQuestion) btnSendQuestion.disabled = false;
          if (btnOpenQuestionAssistant) btnOpenQuestionAssistant.disabled = false;
          if (turnLimitWarning) {
            turnLimitWarning.textContent = 'Hỏi Có/Không hoặc đoán tên';
            turnLimitWarning.className = 'text-[11px] text-slate-400 font-medium';
          }
        }

      } else {
        panelMyTurn.classList.add('hidden');
      }
    }

    if (data.currentQuestion) {
      const currentKey = `${data.currentQuestion.type}_${data.currentQuestion.text}`;
      if (currentKey !== lastRenderedQuestionKey) {
        lastRenderedQuestionKey = currentKey;
        hasVotedCurrentQuestion = false;
        selectedVoteOption = null;
        if (panelVoteConfirm) panelVoteConfirm.classList.add('hidden');
        setVoteButtonsDisabled(false);
      }

      if (data.currentQuestion.type === 'GUESS') {
        if (votePanelTitle) {
          votePanelTitle.textContent = 'Biểu quyết câu đoán tên';
          votePanelTitle.className = 'text-xs font-black text-amber-400 uppercase tracking-wider animate-pulse';
        }
        if (currentQuestionText) {
          currentQuestionText.innerHTML = `<span class="text-slate-400 text-xs block mb-0.5"><b class="text-amber-400 font-bold">${escapeHtml(data.currentQuestion.askedBy)}</b> đoán mình là:</span> <span class="text-base sm:text-lg font-black text-white">"${escapeHtml(data.currentQuestion.text)}"</span>`;
        }
        
        if (!isMyTurn) {
          if (guessVerifyExtra) guessVerifyExtra.classList.remove('hidden');
          if (guessRealCharName) guessRealCharName.textContent = data.currentQuestion.actualCharacter;
          setHtmlIfChanged(guessRealCharAvatar, characterAvatarHtml(data.currentQuestion.actualCharacter, 'w-9 h-9 text-lg', shownImages, data.currentQuestion.actualImage));
        } else {
          if (guessVerifyExtra) guessVerifyExtra.classList.add('hidden');
        }

        if (votingButtonsRegular) votingButtonsRegular.classList.add('hidden');
        if (votingButtonsGuess) {
          if (!isMyTurn && data.state === 'PLAYING' && !amISpectator) {
            votingButtonsGuess.classList.remove('hidden');
          } else {
            votingButtonsGuess.classList.add('hidden');
          }
        }

      } else {
        if (votePanelTitle) {
          votePanelTitle.textContent = 'Câu hỏi trên bàn';
          votePanelTitle.className = 'text-xs font-bold text-indigo-400 uppercase tracking-wider';
        }
        if (currentQuestionText) {
          currentQuestionText.textContent = `"${data.currentQuestion.text}" (bởi ${data.currentQuestion.askedBy})`;
        }
        if (guessVerifyExtra) guessVerifyExtra.classList.add('hidden');

        if (votingButtonsGuess) votingButtonsGuess.classList.add('hidden');
        if (votingButtonsRegular) {
          if (!isMyTurn && data.state === 'PLAYING' && !amISpectator) {
            votingButtonsRegular.classList.remove('hidden');
          } else {
            votingButtonsRegular.classList.add('hidden');
          }
        }
      }

      const answers = data.currentQuestion.answers || {};
      const answerKeys = Object.keys(answers);
      const totalVoters = data.players.filter(p => !p.isSpectator).length - 1;

      if (voteCounterBadge) voteCounterBadge.textContent = `${answerKeys.length}/${Math.max(1, totalVoters)} đã trả lời`;

      if (voteResults) {
        if (answerKeys.length > 0) {
          voteResults.innerHTML = answerKeys.map(pId => {
            const voter = data.players.find(p => p.id === pId);
            const ans = answers[pId];
            let badgeClass = 'bg-slate-800 text-slate-300 border-slate-700';
            let label = ans;
            if (ans === 'YES' || ans === 'CORRECT') {
              badgeClass = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
              label = ans === 'YES' ? 'CÓ' : 'ĐÚNG';
            } else if (ans === 'NO' || ans === 'WRONG') {
              badgeClass = 'bg-rose-500/20 text-rose-300 border-rose-500/40';
              label = ans === 'NO' ? 'KHÔNG' : 'SAI';
            } else if (ans === 'UNKNOWN') {
              label = 'KHÔNG RÕ';
            }
            return `<span class="px-2 py-0.5 rounded-lg border ${badgeClass} text-[11px] font-semibold"><b class="text-amber-300">${escapeHtml(voter?.name || '...')}:</b> ${escapeHtml(label)}</span>`;
          }).join('');
        } else {
          voteResults.innerHTML = '<span class="text-slate-500 italic text-[11px]">Đang chờ mọi người nhấn biểu quyết...</span>';
        }
      }
    } else {
      lastRenderedQuestionKey = '';
      hasVotedCurrentQuestion = false;
      selectedVoteOption = null;
      if (panelVoteConfirm) panelVoteConfirm.classList.add('hidden');
      setVoteButtonsDisabled(false);
      if (currentQuestionText) currentQuestionText.textContent = 'Chưa có câu hỏi nào trong lượt này...';
      if (guessVerifyExtra) guessVerifyExtra.classList.add('hidden');
      if (votingButtonsRegular) votingButtonsRegular.classList.add('hidden');
      if (votingButtonsGuess) votingButtonsGuess.classList.add('hidden');
      if (voteResults) voteResults.innerHTML = '';
      if (voteCounterBadge) voteCounterBadge.textContent = '';
    }

    renderLogsUI(data.logs);
  }

  shownImageEntries = [...shownImages];
  ['btn-image-credits', 'btn-image-credits-lb'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.classList.toggle('hidden', shownImageEntries.length === 0);
  });
}

// ==========================================
// BINDING SỰ KIỆN DOM SAU KHI TẢI TRANG
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  loadCharacterPool();
  loadSharedImageSheet();
  initNotepad();
  renderQuestionAssistant();

  const urlParams = new URLSearchParams(window.location.search);
  const roomParam = urlParams.get('room');
  const inputRoomCode = document.getElementById('input-room-code');
  const inputName = document.getElementById('input-name');

  if (roomParam && inputRoomCode) {
    const cleanParam = roomParam.trim().toUpperCase();
    inputRoomCode.value = cleanParam;
    if (inputName) inputName.focus();
    showToast(`Đã nhận diện phòng [${cleanParam}]`);
  }

  const fingerprintParam = urlParams.get('k');
  if (fingerprintParam && /^[A-Za-z0-9_-]{16}$/.test(fingerprintParam)) {
    expectedHostFingerprint = fingerprintParam;
  }

  window.addEventListener('pagehide', handlePageHide);
  window.addEventListener('pageshow', handlePageShow);
  window.addEventListener('online', reconnectSocketNowIfNeeded);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') reconnectSocketNowIfNeeded();
  });

  const existingSession = getSession();
  if (existingSession && existingSession.roomCode && existingSession.playerName) {
    showToast(`Đang kết nối lại [${existingSession.roomCode}]...`);
    if (existingSession.isHost) {
      initHost(existingSession.roomCode, existingSession.playerName, existingSession);
    } else {
      initClient(existingSession.roomCode, existingSession.playerName, existingSession);
    }
  }

  const btnToggleSound = document.getElementById('btn-toggle-sound');

  const btnToggleNotepad = document.getElementById('btn-toggle-notepad');
  const panelNotepad = document.getElementById('panel-notepad');
  const btnCloseNotepad = document.getElementById('btn-close-notepad');
  const btnClearNotepad = document.getElementById('btn-clear-notepad');
  const textareaNotepad = document.getElementById('textarea-notepad');

  const btnOpenQuestionAssistant = document.getElementById('btn-open-question-assistant');
  const modalQuestionAssistant = document.getElementById('modal-question-assistant');
  const btnCloseAssistantModal = document.getElementById('btn-close-assistant-modal');

  const btnOpenQrLobby = document.getElementById('btn-open-qr-lobby');
  const modalQrCode = document.getElementById('modal-qr-code');
  const btnCloseQrModal = document.getElementById('btn-close-qr-modal');

  const btnCreate = document.getElementById('btn-create');
  const btnJoin = document.getElementById('btn-join');

  const btnCopyCodeLobby = document.getElementById('btn-copy-code-lobby');
  const btnCopyCodeGame = document.getElementById('btn-copy-code-game');
  const toggleTurnTimer = document.getElementById('toggle-turn-timer');
  const timerOptionsContainer = document.getElementById('timer-options-container');

  const toggleMaxQuestions = document.getElementById('toggle-max-questions');
  const maxQuestionsOptionsContainer = document.getElementById('max-questions-options-container');

  const btnOpenCharModal = document.getElementById('btn-open-char-modal');
  const modalCharManager = document.getElementById('modal-char-manager');
  const btnCloseCharModal = document.getElementById('btn-close-char-modal');
  const btnSaveCharModal = document.getElementById('btn-save-char-modal');
  const btnSelectAllPresets = document.getElementById('btn-select-all-presets');
  const btnDeselectAllPresets = document.getElementById('btn-deselect-all-presets');

  const inputSheetUrl = document.getElementById('input-sheet-url');
  const btnSyncSheet = document.getElementById('btn-sync-sheet');
  const inputAddChar = document.getElementById('input-add-char');
  const btnAddChar = document.getElementById('btn-add-char');
  const inputSearchChar = document.getElementById('input-search-char');
  const btnExportChars = document.getElementById('btn-export-chars');
  const btnResetDefaultChars = document.getElementById('btn-reset-default-chars');

  const btnStartGame = document.getElementById('btn-start-game');
  const btnRestartGame = document.getElementById('btn-restart-game');
  const btnLeaderboardRestart = document.getElementById('btn-leaderboard-restart');

  const inputQuestion = document.getElementById('input-question');
  const btnSendQuestion = document.getElementById('btn-send-question');
  const inputGuessName = document.getElementById('input-guess-name');
  const btnMakeGuess = document.getElementById('btn-make-guess');
  const btnSkipTurn = document.getElementById('btn-skip-turn');

  const panelVoteConfirm = document.getElementById('panel-vote-confirm');
  const btnCancelVote = document.getElementById('btn-cancel-vote');
  const btnConfirmVote = document.getElementById('btn-confirm-vote');

  if (btnOpenQrLobby) btnOpenQrLobby.addEventListener('click', showRoomQRCode);
  if (btnCloseQrModal && modalQrCode) {
    btnCloseQrModal.addEventListener('click', () => {
      sound.pop();
      modalQrCode.classList.add('hidden');
    });
  }

  ['btn-image-credits', 'btn-image-credits-lb'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', () => { sound.pop(); openImageCredits(); });
  });
  const modalImageCredits = document.getElementById('modal-image-credits');
  const btnCloseImageCredits = document.getElementById('btn-close-image-credits');
  if (btnCloseImageCredits && modalImageCredits) {
    btnCloseImageCredits.addEventListener('click', () => {
      sound.pop();
      modalImageCredits.classList.add('hidden');
    });
    modalImageCredits.addEventListener('click', (e) => {
      if (e.target === modalImageCredits) modalImageCredits.classList.add('hidden');
    });
  }

  // Hai nút âm thanh: nút nổi ở góc (màn đăng nhập, phòng chờ) và nút trong thanh trên của màn chơi
  const soundButtons = [btnToggleSound, document.getElementById('btn-toggle-sound-game')].filter(Boolean);
  soundButtons.forEach(btn => btn.addEventListener('click', () => {
    sound.muted = !sound.muted;
    if (!sound.muted) {
      sound.init();
      sound.pop();
    }
    soundButtons.forEach(b => {
      b.querySelectorAll('[data-sound-icon]').forEach(el => { el.textContent = sound.muted ? '🔇' : '🔊'; });
      b.querySelectorAll('[data-sound-text]').forEach(el => { el.textContent = sound.muted ? 'Tắt âm' : 'Bật âm'; });
      b.classList.remove('text-slate-300');
      b.classList.toggle('text-slate-500', sound.muted);
      b.classList.toggle('text-amber-400', !sound.muted);
    });
  }));

  if (btnOpenQuestionAssistant && modalQuestionAssistant) {
    btnOpenQuestionAssistant.addEventListener('click', () => {
      sound.pop();
      renderQuestionAssistant();
      modalQuestionAssistant.classList.remove('hidden');
    });
  }

  if (btnCloseAssistantModal && modalQuestionAssistant) {
    btnCloseAssistantModal.addEventListener('click', () => {
      sound.pop();
      modalQuestionAssistant.classList.add('hidden');
    });
  }

  if (textareaNotepad) {
    textareaNotepad.addEventListener('input', (e) => {
      const val = e.target.value;
      localStorage.setItem(STORAGE_KEY_NOTEPAD, val);
      updateNotepadUI(val);
    });
  }

  if (btnClearNotepad) {
    btnClearNotepad.addEventListener('click', () => {
      sound.pop();
      if (confirm('Xóa sạch sổ ghi chú?')) {
        textareaNotepad.value = '';
        localStorage.removeItem(STORAGE_KEY_NOTEPAD);
        updateNotepadUI('');
      }
    });
  }

  if (btnToggleNotepad && panelNotepad) {
    btnToggleNotepad.addEventListener('click', () => {
      sound.pop();
      const isHidden = panelNotepad.classList.contains('pointer-events-none');
      if (isHidden) {
        panelNotepad.classList.remove('opacity-0', 'translate-y-8', 'pointer-events-none');
        panelNotepad.classList.add('opacity-100', 'translate-y-0');
      } else {
        panelNotepad.classList.remove('opacity-100', 'translate-y-0');
        panelNotepad.classList.add('opacity-0', 'translate-y-8', 'pointer-events-none');
      }
    });
  }

  if (btnCloseNotepad && panelNotepad) {
    btnCloseNotepad.addEventListener('click', () => {
      sound.pop();
      panelNotepad.classList.remove('opacity-100', 'translate-y-0');
      panelNotepad.classList.add('opacity-0', 'translate-y-8', 'pointer-events-none');
    });
  }

  if (btnCopyCodeLobby) btnCopyCodeLobby.addEventListener('click', copyRoomCode);
  if (btnCopyCodeGame) btnCopyCodeGame.addEventListener('click', copyRoomCode);

  if (toggleTurnTimer) {
    toggleTurnTimer.addEventListener('change', (e) => {
      if (!isHost) return;
      sound.pop();
      hostTimerEnabled = e.target.checked;
      
      if (timerOptionsContainer) {
        if (hostTimerEnabled) {
          timerOptionsContainer.classList.remove('opacity-40', 'pointer-events-none');
        } else {
          timerOptionsContainer.classList.add('opacity-40', 'pointer-events-none');
        }
      }

      if (serverState) {
        serverState.timerEnabled = hostTimerEnabled;
        broadcastHostState();
      }
    });
  }

  if (toggleMaxQuestions) {
    toggleMaxQuestions.addEventListener('change', (e) => {
      if (!isHost) return;
      sound.pop();
      hostMaxQuestionsEnabled = e.target.checked;

      if (maxQuestionsOptionsContainer) {
        if (hostMaxQuestionsEnabled) {
          maxQuestionsOptionsContainer.classList.remove('opacity-40', 'pointer-events-none');
        } else {
          maxQuestionsOptionsContainer.classList.add('opacity-40', 'pointer-events-none');
        }
      }

      if (serverState) {
        serverState.maxQuestionsEnabled = hostMaxQuestionsEnabled;
        broadcastHostState();
      }
    });
  }

  if (btnSelectAllPresets) {
    btnSelectAllPresets.addEventListener('click', () => {
      sound.pop();
      const allBuiltIn = window.PRESET_THEMES ? Object.keys(window.PRESET_THEMES) : [];
      const allSheets = Object.keys(sheetThemes);
      selectedPresetKeys = [...allBuiltIn, ...allSheets];
      rebuildCharacterPool();
      renderModalPresetButtons();
      showToast(`Đã chọn tất cả ${selectedPresetKeys.length} gói!`);
    });
  }

  if (btnDeselectAllPresets) {
    btnDeselectAllPresets.addEventListener('click', () => {
      sound.pop();
      if (customCharacters.length === 0) {
        selectedPresetKeys = defaultPresetKeys();
        showToast('Giữ lại các gói mặc định (Sao Việt, Âu Mỹ, Châu Á)');
      } else {
        selectedPresetKeys = [];
        showToast('Đang dùng danh sách tự chọn');
      }
      rebuildCharacterPool();
      renderModalPresetButtons();
    });
  }

  if (inputSearchChar) {
    inputSearchChar.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim();
      updateCharacterVaultUI();
    });
  }

  function addCharactersFromInput() {
    if (!inputAddChar) return;
    const val = inputAddChar.value.trim();
    if (!val) return;

    // "Tên | link ảnh": một nhân vật kèm ảnh (không tách theo dấu phẩy vì link có thể chứa dấu phẩy).
    // Tên đã có trong kho thì chỉ gắn ảnh cho tên đó.
    if (val.includes('|')) {
      const { name, url } = parseNameWithImage(val);
      if (!name) return showToast('Thiếu tên nhân vật trước dấu |');
      if (!url) return showToast(`Link ảnh phải bắt đầu bằng https:// và không quá ${CUSTOM_IMAGE_MAX_LENGTH} ký tự.`);
      const existing = currentCharacterPool.find(c => normalizeCharKey(c) === normalizeCharKey(name));
      if (!existing) customCharacters.unshift(name);
      customImages[normalizeCharKey(name)] = url;
      inputAddChar.value = '';
      sound.pop();
      rebuildCharacterPool();
      renderModalPresetButtons();
      showToast((existing ? `Đã gắn ảnh cho ${existing}` : `Đã thêm ${name} kèm ảnh`) + customImageAppliesLaterNote());
      return;
    }

    const newNames = val.split(',').map(s => s.trim()).filter(Boolean);
    let addedCount = 0;

    newNames.forEach(name => {
      if (!currentCharacterPool.some(c => c.toLowerCase() === name.toLowerCase())) {
        customCharacters.unshift(name);
        addedCount++;
      }
    });

    inputAddChar.value = '';
    if (addedCount > 0) {
      sound.pop();
      rebuildCharacterPool();
      renderModalPresetButtons();
      showToast(`Đã thêm ${addedCount} tên vào kho!`);
    } else {
      showToast('Nhân vật này đã có sẵn.');
    }
  }

  if (btnSyncSheet && inputSheetUrl) {
    btnSyncSheet.addEventListener('click', async () => {
      const url = inputSheetUrl.value.trim();
      if (!url) return showToast('Vui lòng dán liên kết Google Sheet!');

      const match = url.match(/\/d\/([a-zA-Z0-9-_]+)/);
      if (!match) return showToast('Link Google Sheet không đúng định dạng!');

      const sheetId = match[1];
      const gidMatch = url.match(/[#&?]gid=([0-9]+)/);
      const gidParam = gidMatch ? `&gid=${gidMatch[1]}` : '';
      const csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv${gidParam}`;

      showToast('Đang tải các cột chủ đề...');

      try {
        const response = await fetch(csvUrl);
        if (!response.ok) throw new Error('Không thể tải');
        const text = await response.text();

        const grid = parseCSV(text);
        if (grid.length === 0) return showToast('Không tìm thấy dữ liệu trong bảng!');

        const headers = grid[0];
        let newThemesCount = 0;
        let totalNamesCount = 0;
        let imageCount = 0;
        let badImageCount = 0;

        for (let col = 0; col < headers.length; col++) {
          let rawHeader = (headers[col] || '').trim();
          if (!rawHeader) rawHeader = `Chủ đề cột ${col + 1}`;

          const columnNames = [];
          for (let row = 1; row < grid.length; row++) {
            // Ô có thể ghi "Tên | link ảnh" để gắn ảnh cho nhân vật
            const { name: cell, url, hasLink } = parseNameWithImage(grid[row][col] || '');
            if (cell.length > 0 && !columnNames.some(c => c.toLowerCase() === cell.toLowerCase())) {
              columnNames.push(cell);
            }
            if (cell && url) {
              customImages[normalizeCharKey(cell)] = url;
              imageCount++;
            } else if (cell && hasLink) {
              badImageCount++;
            }
          }

          if (columnNames.length > 0) {
            const themeKey = `SHEET_${rawHeader.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_${col}`;
            sheetThemes[themeKey] = {
              id: themeKey,
              name: `🌐 ${rawHeader}`,
              shortName: rawHeader,
              list: columnNames
            };

            if (!selectedPresetKeys.includes(themeKey)) {
              selectedPresetKeys.push(themeKey);
            }

            newThemesCount++;
            totalNamesCount += columnNames.length;
          }
        }

        if (newThemesCount === 0) {
          return showToast('Không tìm thấy nhân vật nào dưới các cột chủ đề!');
        }

        sound.success();
        rebuildCharacterPool();
        renderModalPresetButtons();
        inputSheetUrl.value = '';
        const imageNote = imageCount || badImageCount
          ? `, gắn ${imageCount} ảnh${badImageCount ? `, bỏ qua ${badImageCount} link ảnh không hợp lệ` : ''}`
          : '';
        showToast(`Nhập thành công ${newThemesCount} chủ đề (${totalNamesCount} nhân vật${imageNote})!`);
      } catch (err) {
        showToast('Lỗi: Hãy đảm bảo Google Sheet đã bật xem công khai!');
      }
    });
  }

  if (btnAddChar) btnAddChar.addEventListener('click', addCharactersFromInput);
  if (inputAddChar) {
    inputAddChar.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') addCharactersFromInput();
    });
  }

  if (btnOpenCharModal && modalCharManager) {
    btnOpenCharModal.addEventListener('click', () => {
      sound.pop();
      searchQuery = '';
      if (inputSearchChar) inputSearchChar.value = '';
      renderModalPresetButtons();
      updateCharacterVaultUI();
      modalCharManager.classList.remove('hidden');
    });
  }

  if (btnCloseCharModal && modalCharManager) {
    btnCloseCharModal.addEventListener('click', () => {
      sound.pop();
      modalCharManager.classList.add('hidden');
    });
  }

  if (btnSaveCharModal && modalCharManager) {
    btnSaveCharModal.addEventListener('click', () => {
      sound.pop();
      modalCharManager.classList.add('hidden');
      showToast('Đã lưu thiết lập kho!');
    });
  }

  if (btnExportChars) {
    btnExportChars.addEventListener('click', () => {
      sound.pop();
      const listStr = currentCharacterPool.join(', ');
      navigator.clipboard.writeText(listStr).then(() => {
        showToast('Đã sao chép danh sách vào Clipboard!');
      });
    });
  }

  if (btnResetDefaultChars) {
    btnResetDefaultChars.addEventListener('click', () => {
      if (confirm('Khôi phục các gói và mức độ mặc định & xóa các gói Sheet?')) {
        sound.pop();
        selectedPresetKeys = defaultPresetKeys();
        selectedDifficultyKeys = defaultDifficultyKeys();
        customCharacters = [];
        sheetThemes = {};
        searchQuery = '';
        if (inputSearchChar) inputSearchChar.value = '';
        rebuildCharacterPool();
        renderModalPresetButtons();
        showToast('Đã khôi phục mặc định.');
      }
    });
  }

  if (btnCreate) {
    btnCreate.addEventListener('click', () => {
      sound.init();
      sound.pop();
      const name = inputName.value.trim();
      if (!name) return showToast('Vui lòng nhập tên của bạn!');
      myName = name;
      const code = generateRoomCode();
      initHost(code, name);
    });
  }

  if (btnJoin) {
    btnJoin.addEventListener('click', () => {
      sound.init();
      sound.pop();
      const name = inputName.value.trim();
      const code = inputRoomCode.value.trim().toUpperCase();
      if (!name) return showToast('Vui lòng nhập tên của bạn!');
      if (!code) return showToast('Vui lòng nhập mã phòng!');
      myName = name;
      const roomParam = new URLSearchParams(window.location.search).get('room');
      if (!roomParam || roomParam.trim().toUpperCase() !== code) expectedHostFingerprint = null;
      initClient(code, name);
    });
  }

  if (inputName) {
    inputName.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        if (inputRoomCode && inputRoomCode.value.trim()) btnJoin.click();
        else btnCreate.click();
      }
    });
  }

  if (inputRoomCode) {
    inputRoomCode.addEventListener('input', (e) => {
      e.target.value = e.target.value.toUpperCase().trim();
    });
    inputRoomCode.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') btnJoin.click();
    });
  }

  if (btnStartGame) {
    btnStartGame.addEventListener('click', () => {
      if (!isHost || !serverState) return;

      serverState.players.forEach(p => {
        p.isSpectator = false;
      });

      if (serverState.players.length < 2) {
        return showToast('Cần ít nhất 2 người để bắt đầu!');
      }

      if (currentCharacterPool.length < serverState.players.length) {
        return showToast(`Kho nhân vật hiện có (${currentCharacterPool.length}) ít hơn số người chơi (${serverState.players.length}). Vui lòng chọn thêm gói!`);
      }

      sound.success();
      const shuffled = shuffle(currentCharacterPool);
      serverState.finishCounter = 0;
      serverState.players.forEach((p, idx) => {
        p.character = shuffled[idx % shuffled.length];
        p.img = customImageFor(p.character); // chốt lúc chia: sửa ảnh giữa ván thì áp dụng từ ván sau
        p.hasGuessedCorrectly = false;
        p.questionsAskedCount = 0;
        p.finishRank = null;
      });

      serverState.state = 'PLAYING';
      serverState.turnIndex = 0;
      serverState.currentQuestion = null;
      serverState.lastTurnResult = null;
      resetTurnTimerDeadline();
      startHostAuthoritativeTimer();

      addHostLog(`🚀 <b>Trận đấu bắt đầu!</b> Lượt đầu: <b class="text-amber-400">${escapeHtml(serverState.players[0].name)}</b>`);

      // Gửi riêng cho từng người bảng nhân vật của NGƯỜI KHÁC (đã mã hoá)
      hostDistributeSecrets();
      broadcastHostState();
    });
  }

  function restartNewGame() {
    if (!isHost || !serverState) return;
    sound.pop();
    serverState.state = 'LOBBY';
    serverState.currentQuestion = null;
    serverState.lastTurnResult = null;
    serverState.turnDeadline = null;
    serverState.finishCounter = 0;
    serverState.players.forEach(p => {
      p.character = null;
      p.img = null;
      p.hasGuessedCorrectly = false;
      p.questionsAskedCount = 0;
      p.finishRank = null;
      p.isSpectator = false;
    });
    addHostLog(`🔄 <b>Chuẩn bị ván mới</b>`);
    const modalLeaderboard = document.getElementById('modal-leaderboard');
    if (modalLeaderboard) modalLeaderboard.classList.add('hidden');
    broadcastHostState();
  }

  if (btnRestartGame) btnRestartGame.addEventListener('click', restartNewGame);
  if (btnLeaderboardRestart) btnLeaderboardRestart.addEventListener('click', restartNewGame);

  if (btnSendQuestion && inputQuestion) {
    btnSendQuestion.addEventListener('click', () => {
      const q = inputQuestion.value.trim();
      if (!q || inputQuestion.disabled) return;
      sound.pop();
      inputQuestion.value = '';
      sendAction('ASK_QUESTION', { question: q }).then(ok => {
        if (!ok && !inputQuestion.value) inputQuestion.value = q;
      });
    });

    inputQuestion.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') btnSendQuestion.click();
    });
  }

  if (btnMakeGuess && inputGuessName) {
    btnMakeGuess.addEventListener('click', () => {
      const guess = inputGuessName.value.trim();
      if (!guess) return showToast('Vui lòng nhập tên muốn đoán!');
      sound.pop();
      inputGuessName.value = '';
      sendAction('MAKE_GUESS', { guessedName: guess }).then(ok => {
        if (!ok && !inputGuessName.value) inputGuessName.value = guess;
      });
    });

    inputGuessName.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') btnMakeGuess.click();
    });
  }

  if (btnSkipTurn) {
    btnSkipTurn.addEventListener('click', () => {
      sound.pop();
      sendAction('NEXT_TURN');
    });
  }

  if (btnCancelVote && panelVoteConfirm) {
    btnCancelVote.addEventListener('click', () => {
      sound.pop();
      selectedVoteOption = null;
      document.querySelectorAll('.vote-opt-btn').forEach(btn => {
        btn.classList.remove('ring-2', 'ring-amber-400', 'ring-emerald-400', 'ring-rose-400');
      });
      panelVoteConfirm.classList.add('hidden');
    });
  }

  if (btnConfirmVote && panelVoteConfirm) {
    btnConfirmVote.addEventListener('click', () => {
      if (!selectedVoteOption || hasVotedCurrentQuestion) return;
      sound.pop();
      hasVotedCurrentQuestion = true;
      panelVoteConfirm.classList.add('hidden');
      setVoteButtonsDisabled(true);
      sendAction('SUBMIT_ANSWER', { answer: selectedVoteOption }).then(ok => {
        if (!ok) {
          hasVotedCurrentQuestion = false;
          setVoteButtonsDisabled(false);
        }
      });
    });
  }
});
