// Kiểm tra kho nhân vật trong data.js: trùng lặp giữa các gói, tên trùng gốc, lỗi định dạng.
// Chạy: node scripts/check-characters.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'data.js'), 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(source, sandbox);
const themes = sandbox.window.PRESET_THEMES;
const defaults = sandbox.window.DEFAULT_PRESET_KEYS || [];

// Ảnh nhân vật (images.js, tự sinh bởi scripts/build-images.js)
const imagesPath = path.join(__dirname, '..', 'images.js');
let images = null;
if (fs.existsSync(imagesPath)) {
  const imgSandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(imagesPath, 'utf8'), imgSandbox);
  images = imgSandbox.window.CHARACTER_IMAGES || {};
}
const allNames = new Set();
let totalWithImage = 0;

const MAX_LEN = 42;
const problems = [];

// Bỏ dấu, bỏ phần (ngữ cảnh), chỉ giữ chữ và số: "Sakura (Naruto)" -> "sakura"
function baseName(name) {
  return name
    .replace(/\(.*?\)/g, '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const seenExact = new Map();
const seenBase = new Map();
let total = 0;

for (const [key, theme] of Object.entries(themes)) {
  if (theme.id !== key) problems.push(`Gói ${key}: id "${theme.id}" không khớp với khoá`);
  if (!Array.isArray(theme.list) || theme.list.length === 0) {
    problems.push(`Gói ${key}: danh sách trống`);
    continue;
  }
  const withImage = images ? theme.list.filter(n => images[n]).length : 0;
  totalWithImage += withImage;
  const imageCol = images ? `  ${String(withImage).padStart(3)} ảnh` : '';
  console.log(`${key.padEnd(14)} ${String(theme.list.length).padStart(4)}${imageCol}  ${theme.name}`);
  total += theme.list.length;

  for (const name of theme.list) {
    allNames.add(name);
    const where = `${key}: "${name}"`;
    if (typeof name !== 'string' || name !== name.trim() || /\s{2,}/.test(name)) {
      problems.push(`${where} có khoảng trắng thừa`);
    }
    if (name.length > MAX_LEN) problems.push(`${where} dài quá ${MAX_LEN} ký tự`);

    const exact = name.trim().toLowerCase();
    if (seenExact.has(exact)) problems.push(`${where} trùng hẳn với ${seenExact.get(exact)}`);
    else seenExact.set(exact, where);

    const base = baseName(name);
    if (!base) {
      problems.push(`${where} không có tên chính`);
    } else {
      if (!seenBase.has(base)) seenBase.set(base, []);
      seenBase.get(base).push({ where, context: (name.match(/\((.*?)\)/) || [])[1] || '' });
    }
  }
}

// Cùng tên gốc chỉ được phép khi mọi mục đều có (ngữ cảnh) riêng, vd. "Sakura (Naruto)" và "Sakura (Thủ Lĩnh Thẻ Bài)"
for (const entries of seenBase.values()) {
  if (entries.length < 2) continue;
  const contexts = entries.map(e => e.context.toLowerCase());
  const ambiguous = contexts.some(c => !c) || new Set(contexts).size < contexts.length;
  if (ambiguous) {
    problems.push(`Trùng tên gốc: ${entries.map(e => e.where).join(' / ')} — thêm (ngữ cảnh) khác nhau hoặc bỏ bớt`);
  }
}

for (const key of defaults) {
  if (!themes[key]) problems.push(`DEFAULT_PRESET_KEYS chứa gói không tồn tại: ${key}`);
}

if (images) {
  for (const [name, entry] of Object.entries(images)) {
    if (!allNames.has(name)) {
      problems.push(`images.js có ảnh cho "${name}" nhưng tên này không còn trong kho — chạy lại node scripts/build-images.js`);
    }
    const ok = Array.isArray(entry) && entry.length === 3 && entry.every(v => typeof v === 'string' && v) &&
      /^(commons|vi|en)\/[^\s"'<>\\]+$/.test(entry[0]);
    if (!ok) problems.push(`images.js: mục "${name}" sai định dạng`);
  }
}

const imageTotal = images ? `  ${String(totalWithImage).padStart(3)} ảnh` : '';
console.log(`${'TỔNG'.padEnd(14)} ${String(total).padStart(4)}${imageTotal}  (${Object.keys(themes).length} gói)`);

if (problems.length) {
  console.error(`\n${problems.length} vấn đề:`);
  problems.forEach(p => console.error(' - ' + p));
  process.exit(1);
}
console.log('\nKhông có trùng lặp hay lỗi định dạng.');
