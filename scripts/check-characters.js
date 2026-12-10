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
  console.log(`${key.padEnd(14)} ${String(theme.list.length).padStart(4)}  ${theme.name}`);
  total += theme.list.length;

  for (const name of theme.list) {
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

console.log(`${'TỔNG'.padEnd(14)} ${String(total).padStart(4)}  (${Object.keys(themes).length} gói)`);

if (problems.length) {
  console.error(`\n${problems.length} vấn đề:`);
  problems.forEach(p => console.error(' - ' + p));
  process.exit(1);
}
console.log('\nKhông có trùng lặp hay lỗi định dạng.');
