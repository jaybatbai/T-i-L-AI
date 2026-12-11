// Xuất file mẫu cho kho ảnh chung (Google Sheet): mọi nhân vật trong data.js kèm link ảnh có sẵn (images.js).
// Chạy:   node scripts/export-image-sheet.js --out kho-anh.csv     (không có --out thì in ra màn hình)
// Rồi trên Google Sheets: Tệp > Nhập > Tải lên file CSV > "Thay thế bảng tính".
// Cột "Tên nhân vật" và "Link ảnh" là hai cột game đọc (xem config.js). "Xem trước" hiện ảnh ngay trong Sheet,
// "Gói" và "Mức" để lọc cho dễ; game bỏ qua các cột này.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const load = (file) => {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), sandbox);
  return sandbox.window;
};
const { PRESET_THEMES: themes, DIFFICULTY_LEVELS: levels = [] } = load('data.js');
const images = load('images.js').CHARACTER_IMAGES || {};

// Cùng cách dựng link ảnh như getCharacterImage trong app.js
const imageUrl = (entry) => entry
  ? (entry[0].split('/')[1] === 'thumb' ? 'https://thumb.wikimedia.org/wikipedia/' : 'https://upload.wikimedia.org/wikipedia/') + entry[0]
  : '';

const csvField = (value) => `"${String(value).replace(/"/g, '""')}"`;
const rows = [['Tên nhân vật', 'Link ảnh', 'Xem trước', 'Gói', 'Mức']];
for (const theme of Object.values(themes)) {
  const groups = levels.some(l => Array.isArray(theme[l.key]))
    ? levels.map(l => [l.name, theme[l.key] || []])
    : [['', theme.list || []]];
  for (const [levelName, names] of groups) {
    for (const name of names) {
      const row = rows.length + 1; // số dòng trong Sheet (dòng 1 là tiêu đề)
      // IMAGE chỉ có ở Google Sheets (và Microsoft 365): Excel cũ không báo lỗi #NAME? mà hiện lời nhắc
      const preview = `=IFERROR(IF(B${row}="","",IMAGE(B${row})),"Xem trên Google Sheets")`;
      rows.push([name, imageUrl(images[name]), preview, theme.shortName || theme.name, levelName]);
    }
  }
}

const csv = rows.map(r => r.map(csvField).join(',')).join('\n') + '\n';
const outIndex = process.argv.indexOf('--out');
if (outIndex > 0 && process.argv[outIndex + 1]) {
  fs.writeFileSync(process.argv[outIndex + 1], csv);
  const withImage = rows.slice(1).filter(r => r[1]).length;
  console.log(`Đã ghi ${rows.length - 1} nhân vật (${withImage} có ảnh) vào ${process.argv[outIndex + 1]}`);
} else {
  process.stdout.write(csv);
}
