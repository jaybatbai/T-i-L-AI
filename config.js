// Cấu hình chung của game. Sửa được ngay trên GitHub: mở tệp này, bấm biểu tượng bút chì,
// sửa rồi bấm "Commit changes". Không cần biết lập trình.

// ==========================================
// KHO ẢNH CHUNG (Google Sheet)
// ==========================================
// Dán link chia sẻ của Google Sheet chứa ảnh nhân vật vào giữa hai dấu nháy, ví dụ:
//   window.SHARED_IMAGE_SHEET_URL = 'https://docs.google.com/spreadsheets/d/1AbC.../edit?usp=sharing';
// - Sheet phải bật chia sẻ "Bất kỳ ai có đường liên kết" với quyền Người xem.
// - Game đọc tab ĐẦU TIÊN của Sheet, cần hai cột có tiêu đề "Tên nhân vật" và "Link ảnh"
//   (các cột khác như "Xem trước", "Gói", "Mức" chỉ để bạn dễ xem, game bỏ qua).
// - Có link: game dùng ảnh đó cho mọi người chơi, trên mọi máy.
// - Ô link để trống: nhân vật đó không có ảnh (hiện chữ cái đầu của tên).
// - Tên không có trong Sheet, hoặc link không mở được: dùng ảnh có sẵn trong images.js.
// - Sửa Sheet xong, người chơi mở lại trang là thấy ảnh mới.
// - Bật bộ lọc (filter) hay sắp xếp trong Sheet thoải mái: game vẫn đọc đủ mọi dòng.
// File mẫu chứa tất cả nhân vật: node scripts/export-image-sheet.js --out kho-anh.csv
// Để trống ('') thì game chỉ dùng ảnh có sẵn.
window.SHARED_IMAGE_SHEET_URL = 'https://docs.google.com/spreadsheets/d/13x1ivrrDJ6cxcPYGce_nUH95xG5Vn9kLoIRMe8fzAfI/edit';
