// Kiểm tra kho nhân vật trong data.js: trùng lặp giữa các gói, tên trùng gốc, lỗi định dạng, chia mức độ,
// và mỗi tên đều có ảnh (images.js) hoặc hình tự tạo (icons.js).
// Chạy: node scripts/check-characters.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'data.js'), 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(source, sandbox);
const themes = sandbox.window.PRESET_THEMES;
const defaults = sandbox.window.DEFAULT_PRESET_KEYS || [];
const levels = sandbox.window.DIFFICULTY_LEVELS || [];
const defaultLevels = sandbox.window.DEFAULT_DIFFICULTY_KEYS || [];
const levelTotals = Object.fromEntries(levels.map(l => [l.key, 0]));

// Ảnh nhân vật (images.js, tự sinh bởi scripts/build-images.js)
const imagesPath = path.join(__dirname, '..', 'images.js');
let images = null;
if (fs.existsSync(imagesPath)) {
  const imgSandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(imagesPath, 'utf8'), imgSandbox);
  images = imgSandbox.window.CHARACTER_IMAGES || {};
}
// Hình tự tạo (icons.js, viết tay) cho tên không có ảnh tự do
const iconsPath = path.join(__dirname, '..', 'icons.js');
let icons = null;
let iconColors = {};
if (fs.existsSync(iconsPath)) {
  const iconSandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(iconsPath, 'utf8'), iconSandbox);
  icons = iconSandbox.window.CHARACTER_ICONS || {};
  iconColors = iconSandbox.window.CHARACTER_ICON_COLORS || {};
}
const allNames = new Set();
let totalWithImage = 0;
let totalWithIcon = 0;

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
  // Mỗi gói chia tên làm các mức trong DIFFICULTY_LEVELS; list là cả các mức nối lại
  const byLevel = levels.map(l => theme[l.key]);
  if (byLevel.some(arr => !Array.isArray(arr))) {
    problems.push(`Gói ${key}: thiếu mảng ${levels.filter(l => !Array.isArray(theme[l.key])).map(l => l.key).join(', ')}`);
  } else {
    if (JSON.stringify(byLevel.flat()) !== JSON.stringify(theme.list)) problems.push(`Gói ${key}: list không bằng các mức nối lại`);
    levels.forEach(l => { levelTotals[l.key] += theme[l.key].length; });
  }
  const withImage = images ? theme.list.filter(n => images[n]).length : 0;
  totalWithImage += withImage;
  // Tên không có ảnh thì dùng hình tự tạo; thiếu cả hai là lỗi
  const withIcon = icons ? theme.list.filter(n => !(images && images[n]) && icons[n]).length : 0;
  totalWithIcon += withIcon;
  if (images && icons) {
    const bare = theme.list.filter(n => !images[n] && !icons[n]);
    if (bare.length) problems.push(`Gói ${key}: ${bare.length} tên chưa có ảnh hay hình tự tạo (thêm vào icons.js): ${bare.join(', ')}`);
  }
  const imageCol = (images ? `  ${String(withImage).padStart(3)} ảnh` : '') + (icons ? ` ${String(withIcon).padStart(3)} hình` : '');
  const levelCol = levels.map(l => String((theme[l.key] || []).length).padStart(3)).join(' / ');
  console.log(`${key.padEnd(14)} ${String(theme.list.length).padStart(4)}${imageCol}  ${levelCol}  ${theme.name}`);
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
if (!levels.length) problems.push('Thiếu DIFFICULTY_LEVELS');
if (!defaultLevels.length) problems.push('DEFAULT_DIFFICULTY_KEYS trống');
for (const key of defaultLevels) {
  if (!levels.some(l => l.key === key)) problems.push(`DEFAULT_DIFFICULTY_KEYS chứa mức không tồn tại: ${key}`);
}

if (images) {
  for (const [name, entry] of Object.entries(images)) {
    if (!allNames.has(name)) {
      problems.push(`images.js có ảnh cho "${name}" nhưng tên này không còn trong kho — chạy lại node scripts/build-images.js`);
    }
    // [đường dẫn, tác giả, giấy phép] hoặc thêm tâm ảnh "X% Y%" ở cuối
    const ok = Array.isArray(entry) && (entry.length === 3 || entry.length === 4) &&
      entry.every(v => typeof v === 'string' && v) &&
      /^(commons|vi|en)\/[^\s"'<>\\]+$/.test(entry[0]) &&
      (entry.length === 3 || /^(100|\d{1,2})% (100|\d{1,2})%$/.test(entry[3]));
    if (!ok) problems.push(`images.js: mục "${name}" sai định dạng`);
  }
}

if (icons) {
  for (const [name, entry] of Object.entries(icons)) {
    if (!allNames.has(name)) problems.push(`icons.js có hình cho "${name}" nhưng tên này không còn trong kho`);
    const ok = Array.isArray(entry) && entry.length === 3 && typeof entry[0] === 'string' && entry[0].trim() !== '' &&
      typeof entry[1] === 'string' && Array.isArray(iconColors[entry[2]]);
    if (!ok) problems.push(`icons.js: mục "${name}" sai định dạng (cần [emoji chính, emoji phụ hoặc '', tên màu trong CHARACTER_ICON_COLORS])`);
  }
}

const imageTotal = (images ? `  ${String(totalWithImage).padStart(3)} ảnh` : '') + (icons ? ` ${String(totalWithIcon).padStart(3)} hình` : '');
const levelTotal = levels.map(l => String(levelTotals[l.key]).padStart(3)).join(' / ');
console.log(`${'TỔNG'.padEnd(14)} ${String(total).padStart(4)}${imageTotal}  ${levelTotal}  (${Object.keys(themes).length} gói; ${icons ? 'hình = hình tự tạo cho tên không có ảnh; ' : ''}cột mức: ${levels.map(l => l.name).join(' / ')})`);

if (problems.length) {
  console.error(`\n${problems.length} vấn đề:`);
  problems.forEach(p => console.error(' - ' + p));
  process.exit(1);
}
console.log('\nKhông có trùng lặp hay lỗi định dạng.');
