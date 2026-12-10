#!/usr/bin/env node
// Tìm ảnh có giấy phép tự do (Wikimedia Commons) cho các nhân vật trong data.js
// rồi ghi ra images.js: window.CHARACTER_IMAGES = { "Tên": [ảnh thu nhỏ, tác giả, giấy phép] }.
//
// Chạy:   node scripts/build-images.js [--report bao-cao.tsv]
//
// - Chỉ lấy ảnh tự do (PageImages, pilicense=free) để được phép dùng lại khi ghi công.
//   Nhân vật có bản quyền (anime, hoạt hình, game, siêu anh hùng...) gần như không có ảnh
//   tự do nên sẽ không có ảnh: đó là chủ ý, không phải lỗi.
// - Wikimedia chỉ cho client không định danh khoảng 10 yêu cầu/phút, nên script giãn cách
//   các yêu cầu (WIKI_GAP_MS, mặc định 7 giây). Nên đặt
//     WIKI_USER_AGENT="TenCongCu/1.0 (email hoặc trang liên hệ của bạn)"
//   để đúng chính sách User-Agent của Wikimedia.
// - Kết quả API được lưu đệm (WIKI_CACHE, mặc định trong thư mục tạm) nên chạy lại rất nhanh.
// - Sau proxy HTTP, chạy với NODE_USE_ENV_PROXY=1 (Node 22.21+).
// - Ảnh tự tìm có thể sai người/sai vật: xem bảng --report và sửa bằng OVERRIDES bên dưới.
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'images.js');
const CACHE_FILE = process.env.WIKI_CACHE || path.join(os.tmpdir(), 'whoami-wiki-cache.json');
const USER_AGENT = process.env.WIKI_USER_AGENT || 'WhoAmIGameImageBuilder/1.0 (character image lookup)';
const REQUEST_GAP_MS = Number(process.env.WIKI_GAP_MS || 7000);
const THUMB_WIDTH = 250; // một trong các cỡ ảnh thu nhỏ chuẩn của Wikimedia
// Ảnh gốc ở upload.wikimedia.org, ảnh thu nhỏ ở thumb.wikimedia.org (cả hai đều phục vụ cùng đường dẫn)
const IMAGE_HOSTS = ['https://upload.wikimedia.org/wikipedia/', 'https://thumb.wikimedia.org/wikipedia/'];
const BATCH = 50;

// ------------------------------------------------------------------
// Ghi đè khi tên trong game khác tên bài Wikipedia, hoặc khi ảnh tự tìm bị sai.
//   null                      → không dùng ảnh cho nhân vật này
//   { vi: [...], en: [...] }  → thử các tiêu đề này (theo thứ tự) thay cho tiêu đề tự đoán;
//                               bỏ một khoá thì wiki đó dùng tiêu đề tự đoán, [] thì bỏ qua wiki đó
//   { file: 'Ten_tap_tin.jpg' } → dùng thẳng tập tin này trên Commons
//   trust: true               → đã xem tay: bỏ qua kiểm tra mô tả theo gói
// ------------------------------------------------------------------
const OVERRIDES = {
  // Sao Việt: tên trùng với từ thường / người khác
  'Mono': { vi: ['Mono (ca sĩ)'], en: ['Mono (singer)'] },
  'Min': { vi: ['Min (ca sĩ Việt Nam)'], en: ['Min (Vietnamese singer)'] }, // "Min (ca sĩ)" dẫn tới ca sĩ Hàn Quốc
  'Đen Vâu': { vi: ['Đen Vâu', 'Đen (rapper)'] },
  'Erik': { vi: ['Erik (ca sĩ)'], en: ['Erik (singer)'] },
  'Isaac': { file: 'Isaac2017.png' }, // bài viết không có ảnh, ảnh lấy từ Wikidata
  'Rhyder': { vi: ['Rhyder (ca sĩ)', 'Rhyder'], en: [] },
  'Vũ. (ca sĩ)': { vi: ['Vũ. (ca sĩ)', 'Vũ (ca sĩ)'], en: [] },
  'Tóc Tiên': { vi: ['Tóc Tiên (ca sĩ)'], en: ['Tóc Tiên (singer)'] },
  'Bích Phương': { vi: ['Bích Phương (ca sĩ)', 'Bích Phương'], en: [] },
  'Bảo Anh': { vi: ['Bảo Anh (ca sĩ)', 'Bảo Anh'], en: [] },
  'Jack - J97': { vi: ['Jack (ca sĩ)', 'Jack – J97', 'Jack - J97'], en: [] },
  'Tuấn Hưng': { vi: ['Tuấn Hưng (ca sĩ)', 'Tuấn Hưng'], en: [] },
  'Thanh Lam': { vi: ['Thanh Lam (ca sĩ)', 'Thanh Lam'], en: [] },
  'Hồng Nhung': { vi: ['Hồng Nhung (ca sĩ)', 'Hồng Nhung'], en: [] },
  'Mỹ Linh': { vi: ['Mỹ Linh (ca sĩ)', 'Mỹ Linh'], en: [] },
  'Phương Thanh': { vi: ['Phương Thanh (ca sĩ)', 'Phương Thanh'], en: [] },
  'Lệ Quyên': { vi: ['Lệ Quyên (ca sĩ)', 'Lệ Quyên'], en: [] },
  'Ngọc Sơn': { vi: ['Ngọc Sơn (ca sĩ)', 'Ngọc Sơn'], en: [] },
  'Tùng Dương': { vi: ['Tùng Dương (ca sĩ)', 'Tùng Dương'], en: [] },
  'Như Quỳnh': { file: 'Như Quỳnh.png' }, // bài viết không có ảnh, ảnh lấy từ Wikidata
  'Trường Giang': { vi: ['Trường Giang (nghệ sĩ)', 'Trường Giang (diễn viên)', 'Trường Giang (nghệ sĩ hài)'], en: [] },
  'Việt Hương': { vi: ['Việt Hương (nghệ sĩ)', 'Việt Hương'], en: [] },
  'Thu Trang': { vi: ['Thu Trang (diễn viên)', 'Thu Trang'], en: [] },
  'Công Lý': { vi: ['Công Lý (nghệ sĩ)', 'Công Lý (diễn viên)'], en: [] },
  'Quang Thắng': { vi: ['Quang Thắng (nghệ sĩ)', 'Quang Thắng'], en: [] },
  'Thái Hòa': { vi: ['Thái Hòa (diễn viên)', 'Thái Hòa (nghệ sĩ)'], en: [] },
  'Lý Hải': { vi: ['Lý Hải (ca sĩ)', 'Lý Hải'], en: [] },
  'Hồng Đào': { vi: ['Hồng Đào (nghệ sĩ)', 'Hồng Đào (diễn viên)', 'Hồng Đào'], en: [] },
  'Thùy Tiên': { vi: ['Nguyễn Thúc Thùy Tiên'], en: ['Nguyễn Thúc Thùy Tiên'] },
  'Hương Giang': { vi: ['Hương Giang (ca sĩ)', 'Nguyễn Hương Giang'], en: ['Hương Giang (singer)'] },
  'Thanh Hằng': { vi: ['Thanh Hằng (người mẫu)', 'Thanh Hằng'], en: [] },
  'Phạm Hương': { vi: ['Phạm Hương', 'Phạm Hương (hoa hậu)'], en: ['Phạm Hương'] },

  // Sao Âu Mỹ
  'Drake': { vi: ['Drake (rapper)', 'Drake (nhạc sĩ)'], en: ['Drake (musician)'] },
  'Madonna': { vi: ['Madonna (ca sĩ)', 'Madonna'], en: ['Madonna'] },
  'Adele': { vi: ['Adele'], en: ['Adele'] },

  // Sao châu Á
  'Lisa (BLACKPINK)': { vi: ['Lisa (rapper)', 'Lisa (ca sĩ)'], en: ['Lisa (rapper)'] },
  'Jennie (BLACKPINK)': { vi: ['Jennie (ca sĩ)', 'Jennie Kim'], en: ['Jennie (singer)'] },
  'Rosé (BLACKPINK)': { vi: ['Rosé (ca sĩ)'], en: ['Rosé (singer)'] },
  'Jisoo (BLACKPINK)': { vi: ['Jisoo', 'Kim Ji-soo'], en: ['Jisoo'] },
  'Jungkook (BTS)': { vi: ['Jungkook', 'Jeon Jung-kook'], en: ['Jungkook'] },
  'V (BTS)': { vi: ['V (ca sĩ)', 'Kim Tae-hyung'], en: ['V (singer)'] },
  'Jimin (BTS)': { vi: ['Jimin', 'Park Ji-min (ca sĩ)'], en: ['Jimin'] },
  'Jin (BTS)': { vi: ['Jin (ca sĩ)', 'Kim Seok-jin'], en: ['Jin (singer)'] },
  'IU': { vi: ['IU (ca sĩ)', 'IU'], en: ['IU (singer)'] },
  'PSY': { file: 'PSY EMTV logo 27 (8198008711).jpg' }, // ảnh chân dung, chữ "logo" trong tên tập tin là phông nền MTV
  'Taeyeon (SNSD)': { vi: ['Taeyeon', 'Kim Tae-yeon'], en: ['Taeyeon'] },
  'Yoona (SNSD)': { vi: ['Yoona', 'Im Yoon-ah'], en: ['Im Yoon-ah'] },
  'Jang Wonyoung (IVE)': { vi: ['Jang Won-young', 'Jang Wonyoung'], en: ['Jang Won-young'] },
  'Karina (aespa)': { vi: ['Karina (ca sĩ)'], en: ['Karina (singer)'] },
  'Hanni (NewJeans)': { vi: ['Hanni (ca sĩ)', 'Phạm Ngọc Hân'], en: ['Hanni (singer)'] },
  'Bi Rain': { vi: ['Bi (ca sĩ)', 'Rain (ca sĩ)'], en: ['Rain (entertainer)'] },
  'Lee Min Ho': { vi: ['Lee Min-ho', 'Lee Min Ho'], en: ['Lee Min-ho'] },
  'Thành Long (Jackie Chan)': { vi: ['Thành Long'], en: ['Jackie Chan'] },
  'Châu Tinh Trì': { en: ['Stephen Chow'] },
  'Lý Tiểu Long': { en: ['Bruce Lee'] },
  'Lý Liên Kiệt': { en: ['Jet Li'] },
  'Chân Tử Đan': { en: ['Donnie Yen'] },
  'Châu Nhuận Phát': { en: ['Chow Yun-fat'] },
  'Lưu Đức Hoa': { en: ['Andy Lau'] },
  'Lương Triều Vỹ': { vi: ['Lương Triều Vỹ', 'Lương Triều Vĩ'], en: ['Tony Leung Chiu-wai'] },
  'Trương Quốc Vinh': { en: ['Leslie Cheung'] },
  'Trương Học Hữu': { en: ['Jacky Cheung'] },
  'Châu Kiệt Luân': { en: ['Jay Chou'] },
  'Đặng Tử Kỳ': { en: ['G.E.M.'] },
  'Lưu Diệc Phi': { en: ['Liu Yifei'] },
  'Dương Mịch': { en: ['Yang Mi'] },
  'Triệu Lệ Dĩnh': { en: ['Zhao Liying'] },
  'Địch Lệ Nhiệt Ba': { en: ['Dilraba Dilmurat'] },
  'Tiêu Chiến': { en: ['Xiao Zhan'] },
  'Vương Nhất Bác': { en: ['Wang Yibo'] },
  'Phạm Băng Băng': { en: ['Fan Bingbing'] },
  'Củng Lợi': { en: ['Gong Li'] },
  'Triệu Vy': { en: ['Zhao Wei'] },
  'Lâm Tâm Như': { en: ['Ruby Lin'] },
  'Hồ Ca': { en: ['Hu Ge'] },

  // Meme: chỉ vài meme có ảnh tự do
  'Doge (Chó Shiba)': { vi: [], en: ['Doge (meme)', 'Kabosu (dog)'] },
  'Grumpy Cat (Mèo Quạu)': { vi: [], en: ['Grumpy Cat'] },
  'Smudge The Cat (Mèo Bàn Ăn)': { vi: [], en: ['Woman yelling at a cat'] },
  'Rick Astley (Rickroll)': { vi: ['Rick Astley'], en: ['Rick Astley'] },
  'Sad Keanu': { vi: ['Keanu Reeves'], en: ['Keanu Reeves'] },
  'Hide The Pain Harold (Ông Chú Cười Gượng)': { vi: [], en: ['Hide the Pain Harold', 'András Arató'] },
  'Success Kid (Em Bé Nắm Tay)': { vi: [], en: ['Success Kid'] },
  'Disaster Girl (Bé Gái Cười Bên Đám Cháy)': { vi: [], en: ['Disaster Girl'] },
  'This Is Fine (Chó Ngồi Trong Phòng Cháy)': { vi: [], en: ['This is fine'] },
  'Distracted Boyfriend (Bạn Trai Ngoái Nhìn)': { vi: [], en: ['Distracted boyfriend meme'] },
  'Coffin Dance (Đội Khiêng Quan Tài)': { file: 'Undertakers 01.jpg' }, // ảnh Wikidata: chính đội khiêng quan tài Ghana
  'Moo Deng (Hà Mã Lùn)': { vi: ['Moo Deng'], en: ['Moo Deng'] },
  'Pedro (Gấu Mèo Xoay)': { vi: [], en: ['Pedro (meme)'] },
  'Mèo Lắc Đầu (Cat Vibing)': null,
  'Trollface': null, // ảnh trong bài không phải Trollface
  'Big Floppa': null, // dẫn tới bài chung về mèo trên mạng
  'Mèo Chuối (Banana Cat)': null,
  'Ếch Kermit': { vi: ['Ếch Kermit'], en: ['Kermit the Frog'] },
  'Tung Tung Tung Sahur': null,
  'Tralalero Tralala': null,
  'Ballerina Cappuccina': null,

  // Thể thao
  'Quang Hải': { vi: ['Nguyễn Quang Hải (sinh 1997)', 'Nguyễn Quang Hải (cầu thủ bóng đá, sinh 1997)'], en: ['Nguyễn Quang Hải (footballer, born 1997)'] },
  'Công Phượng': { vi: ['Nguyễn Công Phượng'], en: ['Nguyễn Công Phượng'] },
  'Tiến Linh': { vi: ['Nguyễn Tiến Linh'], en: ['Nguyễn Tiến Linh'] },
  'Văn Toàn': { vi: ['Nguyễn Văn Toàn (cầu thủ bóng đá, sinh 1996)', 'Nguyễn Văn Toàn (sinh 1996)'], en: ['Nguyễn Văn Toàn (footballer, born 1996)'] },
  'Hùng Dũng': { vi: ['Đỗ Hùng Dũng'], en: ['Đỗ Hùng Dũng'] },
  'Xuân Son': { vi: ['Nguyễn Xuân Son'], en: ['Nguyễn Xuân Son'] },
  'Bùi Tiến Dũng (thủ môn)': { vi: ['Bùi Tiến Dũng (thủ môn)', 'Bùi Tiến Dũng (cầu thủ bóng đá, sinh 1997)'], en: ['Bùi Tiến Dũng (footballer, born 1997)'] },
  'Huỳnh Như': { vi: ['Huỳnh Như', 'Huỳnh Như (cầu thủ bóng đá)'], en: ['Huỳnh Như'] },
  'Ánh Viên': { vi: ['Nguyễn Thị Ánh Viên'], en: ['Nguyễn Thị Ánh Viên'] },
  'Nguyễn Thùy Linh (cầu lông)': { vi: ['Nguyễn Thùy Linh (vận động viên cầu lông)', 'Nguyễn Thùy Linh (cầu lông)'], en: ['Nguyễn Thùy Linh'] },
  'Nguyễn Thị Oanh (điền kinh)': { vi: ['Nguyễn Thị Oanh (vận động viên)', 'Nguyễn Thị Oanh (điền kinh)'], en: ['Nguyễn Thị Oanh'] },
  'Ronaldo Nazário (Rô Béo)': { vi: ['Ronaldo Nazário', 'Ronaldo (cầu thủ bóng đá Brasil)'], en: ['Ronaldo (Brazilian footballer)'] },
  'Sir Alex Ferguson': { vi: ['Alex Ferguson'], en: ['Alex Ferguson'] },
  'Diêu Minh (Yao Ming)': { vi: ['Diêu Minh'], en: ['Yao Ming'] },
  'Lâm Đan (cầu lông)': { vi: ['Lâm Đan'], en: ['Lin Dan'] },
  'Faker (LMHT)': { vi: ['Faker (game thủ)', 'Faker'], en: ['Faker (gamer)'] },

  // Lịch sử Việt Nam
  'Vua Hùng': { vi: ['Hùng Vương'], en: [] },
  'Lê Lợi': { vi: ['Lê Lợi', 'Lê Thái Tổ'], en: [] },
  'Hải Thượng Lãn Ông': { vi: ['Hải Thượng Lãn Ông', 'Lê Hữu Trác'], en: [] },

  // Danh nhân thế giới
  'Nữ Hoàng Cleopatra': { vi: ['Cleopatra VII'], en: ['Cleopatra'] },
  'Alexander Đại Đế': { vi: ['Alexandros Đại đế', 'Alexander Đại đế'], en: ['Alexander the Great'] },
  'Christopher Columbus': { vi: ['Cristoforo Colombo', 'Christopher Columbus'], en: ['Christopher Columbus'] },
  'Mozart': { file: 'Wolfgang-amadeus-mozart_1.jpg' }, // bài viết dùng tranh cả gia đình Mozart
  'Beethoven': { vi: ['Ludwig van Beethoven'], en: ['Ludwig van Beethoven'] },
  'Mẹ Teresa': { vi: ['Têrêsa Calcutta', 'Mẹ Teresa'], en: ['Mother Teresa'] },
  'Công Nương Diana': { vi: ['Diana, Vương phi xứ Wales'], en: ['Diana, Princess of Wales'] },
  'Nữ Hoàng Elizabeth II': { vi: ['Elizabeth II'], en: ['Elizabeth II'] },
  'Anh Em Nhà Wright': { vi: ['Anh em nhà Wright'], en: ['Wright brothers'] },

  // Ảnh tự tìm bị sai (bài trùng tên: rượu gin, ngôi sao, hòn đảo...) hoặc không phải hình nhân vật
  'Gin (Conan)': null,
  'Orochimaru (Naruto)': null,
  'Armin (Đại Chiến Titan)': null,
  'Loki': null,
  'Quái Vật (Người Đẹp Và Quái Vật)': null,
  'Công Chúa Jasmine (Aladdin)': null,
  'Thần Đèn Genie (Aladdin)': null,
  'Maui (Moana)': null,
  'Timon (Vua Sư Tử)': null,
  'Jessie (Toy Story)': null,
  'Neo (Ma Trận)': null,
  'Giáo Sư (Phi Vụ Triệu Đô)': null,
  'Đông Phương Bất Bại': null,
  'Thủy Tinh': null,
  'Mai An Tiêm': null,
  'Trọng Thủy': null,
  'Cám': null,
  'Thị Kính': null,
  'Kim Trọng': null,
  'Tú Bà': null,
  'Bá Kiến': null,
  'Tràng (Vợ Nhặt)': null,
  // Ảnh đúng bài nhưng ở ô nhỏ không nhận ra nhân vật
  'Thúy Kiều': null, // ảnh chụp căn phòng treo tranh
  'Tinker Bell': null, // chi tiết tượng đồng
  'Ngưu Ma Vương': null, // tranh trần nhà nhiều nhân vật nhỏ
  'Trần Nhân Tông': null, // tranh cuộn nhạt màu, nhân vật rất nhỏ
  'Bạch Tuyết': { vi: ['Bạch Tuyết (truyện cổ tích)', 'Nàng Bạch Tuyết và bảy chú lùn'], en: ['Snow White'] },
  'Mr. Bean': { vi: ['Mr. Bean'], en: [], trust: true }, // ảnh Rowan Atkinson, người đóng Mr. Bean

  // Phim, truyện dân gian
  'Gấu Paddington': { vi: ['Gấu Paddington'], en: ['Paddington Bear'] },
  'Búp Bê Annabelle': null, // ảnh trong bài là một con búp bê vải bất kỳ, không giống búp bê trong phim
  'Ông Bụt': null, // bài "Bụt" dẫn tới ảnh tượng Phật: không hợp với nhân vật cổ tích
  'Ông Táo': null, // ảnh trong bài là bài vị chữ Hán, không phải hình ông Táo
  'Chú Cuội': { vi: ['Chú Cuội', 'Sự tích chú Cuội cung trăng'], en: [] },
  'Chị Hằng': { vi: ['Hằng Nga', 'Chị Hằng'], en: ["Chang'e"] },
  'Ngọc Hoàng': { vi: ['Ngọc Hoàng', 'Ngọc Hoàng Thượng đế'], en: ['Jade Emperor'] },
  'Thần Tài': { vi: ['Thần Tài'], en: ['Caishen'] },
  'Ông Địa': { vi: ['Ông Địa', 'Thổ Địa'], en: ['Tudigong'] },

  // Động vật: tên tiếng Việt thông dụng khác tên bài
  'Con Báo': { vi: ['Báo hoa mai'], en: ['Leopard'] },
  'Con Lợn': { vi: [], en: ['Domestic pig'], trust: true },
  'Con Bò': { vi: ['Bò nhà', 'Bò'], en: ['Cattle'] },
  'Con Công': { vi: ['Công (chim)', 'Chi Công'], en: ['Peafowl'] },
  'Gấu Trúc': { vi: ['Gấu trúc lớn', 'Gấu trúc'], en: ['Giant panda'] },
  'Gấu Bắc Cực': { vi: ['Gấu trắng Bắc Cực', 'Gấu Bắc Cực'], en: ['Polar bear'] },
  'Gấu Koala': { vi: ['Gấu túi', 'Koala'], en: ['Koala'] },
  'Chuột Túi Kangaroo': { vi: ['Kangaroo', 'Chuột túi'], en: ['Kangaroo'] },
  'Chó Sói': { vi: ['Sói xám', 'Chó sói'], en: ['Wolf'] },
  'Con Khỉ': { vi: ['Khỉ'], en: ['Monkey'] },
  'Con Trâu': { vi: ['Trâu nước', 'Trâu'], en: ['Water buffalo'] },
  'Con Chuột': { vi: ['Chuột nhắt', 'Chuột'], en: ['House mouse'] },
  'Con Rồng': { vi: ['Rồng Việt Nam', 'Rồng'], en: [] },
  'Phượng Hoàng': { vi: ['Phượng hoàng (thần thoại Trung Hoa)', 'Phượng hoàng'], en: ['Fenghuang'] },
  'Kỳ Lân': { vi: ['Kỳ lân'], en: ['Unicorn'] },
  // Bài chung về cả nhóm loài dùng ảnh ghép nhiều con, ở ô nhỏ không nhìn rõ: lấy ảnh một loài tiêu biểu
  'Con Mèo': { vi: [], en: ['Cat'] },
  'Con Chó': { vi: [], en: ['Golden Retriever'] },
  'Con Voi': { vi: [], en: ['African bush elephant'] },
  'Con Sóc': { vi: [], en: ['Red squirrel'] },
  'Con Dơi': { vi: [], en: ['Large flying fox'] },
  'Con Rắn': { vi: [], en: ['King cobra'], trust: true },
  'Con Rùa': { vi: [], en: ['Green sea turtle'] },
  'Con Ếch': { vi: [], en: ['Common frog'] },
  'Chim Cánh Cụt': { vi: [], en: ['Emperor penguin'] },
  'Cú Mèo': { vi: [], en: ['Barn owl'] },
  'Con Vẹt': { vi: [], en: ['Scarlet macaw'] },
  'Con Nhện': { vi: [], en: ['European garden spider'] },
  'Khủng Long': { vi: [], en: ['Tyrannosaurus'] },

  // Bài viết không có ảnh tự do: ảnh tự do khác trên Commons (ảnh Wikidata, thẻ "mô tả nội dung").
  // Nhân vật có bản quyền: chỉ ảnh chụp cosplay, tượng, mô hình, ảnh chính hãng phát hành theo CC
  // hoặc ảnh đã hết bản quyền. Không dùng tranh fan tự vẽ / vẽ tường (Commons không cho phép, dễ bị xoá).
  // Đã xem tay từng ảnh ở cỡ ô trong game.
  // Game
  'Steve (Minecraft)': { file: 'Steve? 2.png' },
  'Scorpion (Mortal Kombat)': { file: 'Scorpion MK11.png' },
  'Flappy Bird': { file: 'Flappy Bird arcade game (32956457128).jpg' },
  'Bowser': { file: 'AVCON 2012 - Bowser.jpg' },
  'Kratos (God of War)': { file: 'DragonCon 2012 - Kratos.jpg' },
  'Chun-Li (Street Fighter)': { file: 'Chun-Li, Riminicomix 2021 (51406100456).jpg' },
  'Chim Đỏ (Angry Birds)': { file: 'Comic Con Brussels 2016 - Angry Birds (26675226465).jpg' },
  // Hoạt hình
  'Minnie Mouse': { file: 'Minnie Mouse (Steamboat Willie).png' },
  'Bambi': { file: 'Bambi 1942 trailer- 00 min 29 s.png' },
  'Shrek (Chàng Chằn Tinh)': { file: 'Shrek lass nach - panoramio.jpg' },
  'Gru (Kẻ Trộm Mặt Trăng)': { file: 'Despicable Me - Felonius Gru on Parade Float Waving (41640936234).jpg' },
  'Squidward (SpongeBob)': { file: 'Squidward Tentacles.svg' },
  'Bugs Bunny': { file: 'Bugs Bunny in MultiVersus trailer.png' },
  'Tweety': { file: 'Loouneyjf1833 04 (Tweety Bird).JPG' },
  'Scooby-Doo': { file: 'Skooby-Doo.jpg' },
  'Báo Hồng (Pink Panther)': { file: 'The Pink Panther in The Pink Panther trailer (1963) 03.png' },
  'Bart Simpson': { file: 'Bart Simpson statue.jpg' },
  // Anime
  'Son Goku': { file: 'CPBR2015 - 02 (cropped).jpg' },
  'Bulma (Dragon Ball)': { file: 'Phoenix Comicon 2012 - Bulma cosplay.jpg' },
  'Krillin (Dragon Ball)': { file: 'Krillin in Dragon Ball FighterZ (cropped).png' },
  'Naruto': { file: 'Naruto forehead cover-2.JPG' },
  'Luffy': { file: 'Figura Monkey D Luffy A74007320250206.jpg' },
  'Pikachu': { file: 'Pikachu Parade (14905092432).jpg' },
  'Snorlax (Pokémon)': { file: 'MAGFest IMG 8541 (32102985541).jpg' },
  'Vegeta': { file: 'NYCC 2018 pics 28.jpg' },
  'Piccolo (Dragon Ball)': { file: 'Cosplay World 2024 - Piccolo cosplay.jpg' },
  'Itachi (Naruto)': { file: 'Cosplay d\'Itachi Uchiwa @aanthonym.jpg' },
  'Ash Ketchum (Pokémon)': { file: 'Ash Ketchum (5764005330).jpg' },
  'Charizard (Pokémon)': { file: 'Anime North 2019 C IMG 0444.jpg' },
  'Tanjiro': { file: 'HD @alerce.media J4A0357 REDES 150dpi.jpg' },
  'Levi Ackerman': { file: 'Livai Ackerman aanthonym.jpg' },
  'Ryuk (Death Note)': { file: 'Cosplay New York Comic Con 2023 - Cosplay of Ryuk.png' },
  'Frieren': { file: 'Frieren cosplay at SMASH Chibi (54944770127).jpg' },
  // Siêu anh hùng
  'Iron Man': { file: 'Iron Man transparent background.png' },
  'Hulk': { file: 'Denis Bourez - Madame Tussauds, London (8747024027).jpg' },
  'Doctor Strange': { file: 'New York Comic Con 2014 - Doctor Strange cosplay (15333829317).jpg' },
  'Scarlet Witch': { file: 'Scarlet Witch (16571810588).jpg' },
  'Hawkeye': { file: 'Phoenix Comicon 2011 Hawkeye from the Avengers.jpg' },
  'Nick Fury': { file: 'SDCC 2012 - Nick Fury Cosplay.jpg' },
  'Deadpool': { file: 'Deadpool, Georgia Viaduct, Vancouver, April 6 2015 - 3.jpg' },
  'Ghost Rider': { file: 'NTF 2014 - Ghost Rider (15614249517).jpg' },
  'Thanos': { file: 'THANOS-Cosplay.jpg' },
  'Ultron': { file: 'Cosplay Ultron Dragon Con 2013.jpg' },
  'Green Goblin': { file: 'Wintercon 2016 - Green Goblin Cosplay.jpg' },
  'Doctor Octopus': { file: 'NYCC 2019 Cosplay of Doctor Octopus - 02.jpg' },
  'Doctor Doom': { file: 'Doctor Doom.jpg' },
  'Batman': { file: 'Batman in Justice League TV series.png' },
  'Superman': { file: 'Superman Can See How Smoking Harms Your Lungs and Your Heart.jpg' },
  'Wonder Woman': { file: 'Lynda Carter Wonder Woman.JPG' },
  'Harley Quinn': { file: 'Harley Quinn MultiVersus.png' },
  'Lex Luthor': { file: 'Lex Luthor (13736288014).jpg' },
  'Captain America': { file: 'Captain America (Bangalore, 2025) 02.jpg' },
  // Phim
  'Hermione Granger': { file: 'Hermione Granger Warner Bros Tour London.jpg' },
  'Chúa Tể Voldemort': { file: 'Lord Voldemort\'s Figure.jpg' },
  'Cụ Dumbledore': { file: 'Albus-DII 1.1.jpg' },
  'James Bond (Điệp Viên 007)': { file: 'Snap from Wax Museum at Innovative Film city Bangalore 144323.jpg' },
  'Darth Vader': { file: 'Darth Vader at Galaxy’s Edge (cropped).jpg' },
  'Yoda': { file: '2021-10-31 11-09-16 sf-connexion-Colmar.jpg' },
  'Forrest Gump': { file: 'Snap from Wax Museum at Innovative Film city Bangalore 144344.jpg' },
  'Optimus Prime (Transformers)': { file: 'Transformers - The Ride at Universal Studios Singapore, 20240206 1247 6415.jpg' },
  'Indiana Jones': { file: 'Bullwhip and IJ hat.jpg' },
  'Gã Hề Pennywise (It)': { file: 'Los Angeles Comic Con 2019 AKA Comikaze - Cosplay of Pennywise the Dancing Clown 2.jpg' },
  // Lịch sử Việt Nam
  'Lê Thánh Tông': { file: 'Lê Thánh Tông.jpg' },
  // Động vật
  'Con Muỗi': { file: 'Mosquito 2007-2.jpg' },
  'Hươu Cao Cổ': { file: 'Kruger National Park (ZA), Giraffe -- 2024 -- 0431.jpg' },
  'Ngựa Vằn': { file: 'Equus quagga burchellii - Etosha, 2014.jpg' },
  'Tê Giác': { file: 'Indian rhinoceros in Kaziranga National Park March 2025 by Tisha Mukherjee 06.jpg' },
  'Con Bướm': { file: 'Common Lime Butterfly Papilio demoleus by Kadavoor.JPG' },
  'Con Tôm': { file: 'Heterocarpus ensifer.jpg' }
};

// Từ khoá mô tả hợp lệ theo gói (Wikidata). Gói không có ở đây được nhận luôn rồi xem lại bằng tay.
const PERSON_WORDS = 'ca sĩ|nhạc sĩ|rapper|diễn viên|nghệ sĩ|người mẫu|hoa hậu|dẫn chương trình|danh hài|đạo diễn|nhà sản xuất|biên đạo|singer|actor|actress|model|comedian|presenter|host|musician|songwriter|rapper|entertainer|dancer|idol|director|personality';
const PACK_RULES = {
  SHOWBIZ: new RegExp(PERSON_WORDS, 'i'),
  INTL_STARS: new RegExp(PERSON_WORDS + '|DJ|đầu bếp|chef|doanh nhân|businesswoman|socialite', 'i'),
  ASIAN_STARS: new RegExp(PERSON_WORDS, 'i'),
  STREAMER: new RegExp(PERSON_WORDS + '|streamer|youtuber|youtube|vlogger|tiktok|content creator|internet|game thủ|gamer|magician|ảo thuật|boxer|wrestler|influencer|blogger|social media', 'i'),
  SPORTS: /cầu thủ|vận động viên|huấn luyện|võ sĩ|võ thuật|tay vợt|kỳ thủ|xạ thủ|bắn súng|tuyển thủ|thể thao|bóng|quần vợt|đua xe|điền kinh|cầu lông|cờ vua|bơi|footballer|player|athlete|coach|manager|boxer|fighter|martial|tennis|basketball|swimmer|sprinter|runner|driver|racer|golfer|gymnast|chess|badminton|esports|gamer|baseball|grandmaster|shooter|tay đua|công thức 1|formula/i,
  ANIMALS: /loài|giống|breed|động vật|chi |họ |bộ |lớp |phân|nhóm|thú|chim|côn trùng|bò sát|cá |species|genus|family|order|animal|mammal|bird|insect|reptile|thần thoại|huyền thoại|truyền thuyết|sinh vật|khủng long|mythical|legendary|creature/i
};
// Nhân vật hư cấu: mô tả phải nói về một nhân vật, không phải bộ phim/trò chơi/từ thường trùng tên
const FICTION = /nhân vật|hư cấu|character|fictional|protagonist|antagonist|heroine|superhero|siêu anh hùng|villain|phản diện|mascot|linh vật|puppet|muppet|doll|búp bê|robot|monster|quái vật|kaiju|thám tử|detective|meme|internet|legendary|truyền thuyết|cổ tích|fairy|folk tale|dân gian/i;
for (const pack of ['GAME', 'CARTOON', 'ANIME', 'HEROES', 'MOVIES']) PACK_RULES[pack] = FICTION;
PACK_RULES.MEME = new RegExp(FICTION.source + '|' + PERSON_WORDS + '|chef|đầu bếp|hiện tượng mạng|celebrity', 'i');

// Không nhận tập tin là chữ ký, logo, bản đồ, cờ, huy hiệu, hình vẽ vector...
const BAD_FILE = /\.svg$|signature|autograph|chữ[ _]ký|chu[ _]ky|logo|wordmark|coat[ _]of[ _]arms|seal[ _]of|emblem|flag[ _]of|locator|_map|map_|bản[ _]đồ|ban[ _]do|\.pdf$|\.djvu$|\.ogg$|\.webm$|\.ogv$/i;

// ------------------------------------------------------------------
const args = process.argv.slice(2);
const reportPath = args.includes('--report') ? args[args.indexOf('--report') + 1] : null;

const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8'), sandbox);
const themes = sandbox.window.PRESET_THEMES;

// Bộ đệm theo từng tiêu đề / tập tin: thêm hay đổi vài tên thì chỉ tra phần mới
let cache = { pages: {}, files: {} };
try {
  const saved = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
  if (saved && saved.pages && saved.files) cache = saved;
} catch (e) {}
function saveCache() { fs.writeFileSync(CACHE_FILE, JSON.stringify(cache)); }

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let lastRequestAt = 0;
let requestCount = 0;

async function api(wiki, params) {
  const host = wiki === 'commons' ? 'commons.wikimedia.org' : `${wiki}.wikipedia.org`;
  const body = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...params });

  for (let attempt = 0; attempt < 10; attempt++) {
    const wait = lastRequestAt + REQUEST_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    requestCount++;
    let res;
    try {
      res = await fetch(`https://${host}/w/api.php`, {
        method: 'POST',
        headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
        body
      });
    } catch (e) {
      console.warn(`  lỗi mạng (${e.message}), thử lại...`);
      await sleep(15000);
      continue;
    }
    if (res.status === 429 || res.status === 503) {
      const retry = Number(res.headers.get('retry-after')) || 30;
      console.warn(`  ${host}: ${res.status}, đợi ${retry}s`);
      await sleep((retry + 3) * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`${host}: HTTP ${res.status}`);
    const json = await res.json();
    if (json.error) throw new Error(`${host}: ${json.error.code} ${json.error.info}`);
    return json;
  }
  throw new Error(`${host}: bị giới hạn quá nhiều lần, hãy chạy lại sau`);
}

function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

// Bỏ dấu, chữ thường, chỉ giữ chữ và số
function plain(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}
function tokens(s) {
  return plain(s).split(/[^a-z0-9]+/).filter(t => t.length >= 3);
}
const sentenceCase = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
// Tiền tố bỏ đi khi tìm bài, theo từng gói ("Con Mèo" → "Mèo", "Vua Hàm Nghi" → "Hàm Nghi")
const PACK_PREFIXES = {
  ANIMALS: /^Con\s+/,
  HISTORY_VN: /^Vua\s+/,
  SPORTS: /^(HLV|Sir)\s+/,
  WORLD_FAMOUS: /^(Nữ Hoàng|Công Nương|Mẹ)\s+/,
  MOVIES: /^(Thuyền Trưởng|Giáo Sư|Pháp Sư|Chúa Tể|Bá Tước|Gã Hề|Cụ|Bác)\s+/,
  WUXIA: /^Vua\s+/
};
// Gói người thật: tên riêng viết hoa từng chữ nên không thử dạng "Chữ hoa đầu câu"
const PEOPLE_PACKS = new Set(['SHOWBIZ', 'INTL_STARS', 'ASIAN_STARS', 'STREAMER', 'SPORTS', 'HISTORY_VN', 'WORLD_FAMOUS']);

function defaultTitles(pack, name) {
  const stripped = name.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const ctx = (name.match(/\(([^)]*)\)/) || [])[1] || '';
  const prefix = PACK_PREFIXES[pack];
  const noPrefix = prefix ? stripped.replace(prefix, '') : stripped;
  const people = PEOPLE_PACKS.has(pack);
  const vi = [stripped];
  if (!people) vi.push(sentenceCase(stripped));
  if (noPrefix !== stripped) {
    vi.push(noPrefix);
    if (!people) vi.push(sentenceCase(noPrefix));
  }
  if (ctx) vi.push(name);
  const en = [stripped];
  // (ngữ cảnh) viết bằng chữ Latin không dấu thường là tên tiếng Anh: "Thành Long (Jackie Chan)"
  // (khi tên chính đã là chữ Latin thì ngữ cảnh thường là tên phim/game: "Woody (Toy Story)")
  if (ctx && /[^\x00-\x7F]/.test(stripped) && /^[A-Za-z0-9 .'&!-]+$/.test(ctx) && ctx.length > 3) en.push(ctx);
  if (noPrefix !== stripped) en.push(noPrefix);
  return { vi: [...new Set(vi)], en: [...new Set(en)] };
}

// ------------------------------------------------------------------
// Kết quả tra bài của một nhóm tiêu đề: tiêu đề gốc -> { title, missing, disambig, image, description, enTitle }
function parsePages(group, json) {
  const info = new Map();
  const q = json.query || {};
  const follow = new Map();
  (q.normalized || []).forEach(n => follow.set(n.from, n.to));
  (q.redirects || []).forEach(r => follow.set(r.from, r.to));
  const pages = new Map((q.pages || []).map(p => [p.title, p]));
  for (const t of group) {
    let final = t;
    for (let i = 0; i < 4 && follow.has(final); i++) final = follow.get(final);
    const p = pages.get(final);
    if (!p || p.missing || p.invalid) { info.set(t, { title: final, missing: true }); continue; }
    const props = p.pageprops || {};
    info.set(t, {
      title: p.title,
      disambig: 'disambiguation' in props,
      image: props.page_image_free || null,
      description: p.description || '',
      enTitle: (p.langlinks && p.langlinks[0] && p.langlinks[0].title) || null
    });
  }
  return info;
}

async function lookupPages(wiki, titles) {
  const unique = [...new Set(titles)];
  const todo = unique.filter(t => !cache.pages[`${wiki}:${t}`]);
  if (todo.length) console.log(`  ${todo.length} tiêu đề chưa có trong bộ đệm`);
  for (const group of chunk(todo, BATCH)) {
    const json = await api(wiki, {
      redirects: '1',
      prop: 'pageimages|pageprops|description' + (wiki === 'vi' ? '|langlinks' : ''),
      ...(wiki === 'vi' ? { lllang: 'en', lllimit: 'max' } : {}),
      piprop: 'name',
      pilicense: 'free',
      pilimit: String(BATCH),
      ppprop: 'page_image_free|disambiguation',
      titles: group.join('|')
    });
    for (const [t, info] of parsePages(group, json)) cache.pages[`${wiki}:${t}`] = info;
    saveCache();
  }
  return new Map(unique.map(t => [t, cache.pages[`${wiki}:${t}`]]));
}

// Thông tin tập tin của một nhóm: tên tập tin -> { url, author, license, nonFree } hoặc null
function parseFiles(group, json) {
  const out = new Map();
  const q = json.query || {};
  const follow = new Map();
  (q.normalized || []).forEach(n => follow.set(n.from, n.to));
  const pages = new Map((q.pages || []).map(p => [p.title, p]));
  for (const f of group) {
    const t = follow.get('File:' + f) || 'File:' + f;
    const p = pages.get(t);
    const ii = p && p.imageinfo && p.imageinfo[0];
    if (!ii) { out.set(f, null); continue; }
    const meta = ii.extmetadata || {};
    const val = (k) => (meta[k] && meta[k].value) || '';
    out.set(f, {
      url: String(ii.thumburl || ii.url || '').split('?')[0],
      author: cleanAuthor(val('Artist') || val('Credit')),
      license: cleanAuthor(val('LicenseShortName')) || 'Không rõ',
      nonFree: String(val('NonFree')).toLowerCase() === 'true'
    });
  }
  return out;
}

function accept(pack, name, page, trust) {
  if (!page || page.missing) return { ok: false, why: 'không có bài' };
  if (page.disambig) return { ok: false, why: 'trang định hướng' };
  if (!page.image) return { ok: false, why: 'không có ảnh tự do' };
  if (BAD_FILE.test(page.image)) return { ok: false, why: `tập tin không hợp (${page.image})` };
  const rule = PACK_RULES[pack];
  if (trust) return { ok: true, why: 'đã xem tay' };
  if (!rule) return { ok: true, why: 'cần xem tay' };
  if (rule.test(page.description)) return { ok: true, why: 'mô tả khớp' };
  if (page.description) return { ok: false, why: `mô tả không khớp gói (${page.description})` };
  // Không có mô tả: chấp nhận nếu tên tập tin ảnh chứa tên nhân vật (người thật), còn lại xem tay
  if (!PEOPLE_PACKS.has(pack)) return { ok: true, why: 'không có mô tả, cần xem tay' };
  const nameTokens = new Set([...tokens(name), ...tokens(page.title)]);
  if (tokens(page.image).some(t => nameTokens.has(t))) return { ok: true, why: 'không có mô tả, tên tập tin khớp' };
  return { ok: false, why: 'không có mô tả, tên tập tin không khớp' };
}

function cleanAuthor(html) {
  let s = String(html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ').trim();
  s = s.replace(/^(Photo|Photograph|Ảnh)\s*(by|:)\s*/i, '');
  if (s.length > 70) s = s.slice(0, 67).trim() + '…';
  return s || 'Không rõ';
}

const FREE_LICENSE = /^(cc|public domain|pd|attribution|copyrighted free use|no restrictions|fal|free art|ogl|open government|beerware|mit|bsd|apache|kogl|etalab)/i;

// Chọn bài Wikipedia (và ảnh tự do của bài) cho từng nhân vật
async function resolveEntries() {
  const entries = [];
  for (const [pack, theme] of Object.entries(themes)) {
    for (const name of theme.list) {
      const o = Object.prototype.hasOwnProperty.call(OVERRIDES, name) ? OVERRIDES[name] : undefined;
      if (o === null) { entries.push({ pack, name, skip: 'ghi đè: không dùng ảnh' }); continue; }
      const def = defaultTitles(pack, name);
      entries.push({
        pack, name,
        file: o && o.file ? o.file : null,
        vi: o && o.vi ? o.vi : def.vi,
        en: o && o.en ? [...o.en] : def.en,
        enLocked: !!(o && o.en && o.en.length === 0),
        trust: !!(o && o.trust)
      });
    }
  }
  const known = new Set(entries.map(e => e.name));
  const stale = Object.keys(OVERRIDES).filter(n => !known.has(n));
  if (stale.length) console.warn(`Cảnh báo: OVERRIDES có tên không còn trong data.js (đổi tên hay xoá rồi?): ${stale.join(', ')}`);

  console.log(`Tra ${entries.length} nhân vật trên vi.wikipedia...`);
  const viInfo = await lookupPages('vi', entries.filter(e => !e.skip && !e.file).flatMap(e => e.vi));
  for (const e of entries) {
    if (e.skip || e.file) continue;
    e.tried = [];
    for (const t of e.vi) {
      const page = viInfo.get(t);
      const verdict = accept(e.pack, e.name, page, e.trust);
      e.tried.push(`vi:${t} → ${verdict.why}`);
      if (verdict.ok) { Object.assign(e, { wiki: 'vi', page, why: verdict.why }); break; }
    }
  }

  // Thêm tiêu đề en.wikipedia lấy từ liên kết ngôn ngữ của bài tiếng Việt ("Lưu Đức Hoa" → "Andy Lau")
  for (const e of entries) {
    if (e.skip || e.file || e.page || e.enLocked) continue;
    for (const t of e.vi) {
      const page = viInfo.get(t);
      if (page && !page.missing && !page.disambig && page.enTitle) e.en.push(page.enTitle);
    }
    e.en = [...new Set(e.en)];
  }
  const needEn = entries.filter(e => !e.skip && !e.file && !e.page && e.en.length);
  console.log(`Tra ${needEn.length} nhân vật còn thiếu trên en.wikipedia...`);
  const enInfo = await lookupPages('en', needEn.flatMap(e => e.en));
  for (const e of needEn) {
    for (const t of e.en) {
      const page = enInfo.get(t);
      const verdict = accept(e.pack, e.name, page, e.trust);
      e.tried.push(`en:${t} → ${verdict.why}`);
      if (verdict.ok) { Object.assign(e, { wiki: 'en', page, why: verdict.why }); break; }
    }
  }
  return entries;
}

async function main() {
  const entries = await resolveEntries();

  // Thông tin tập tin: ảnh thu nhỏ + tác giả + giấy phép
  const byWiki = { vi: new Set(), en: new Set(), commons: new Set() };
  for (const e of entries) {
    if (e.file) byWiki.commons.add(e.file);
    else if (e.page) byWiki[e.wiki].add(e.page.image);
  }
  const fileInfo = new Map();
  for (const wiki of ['commons', 'vi', 'en']) {
    const files = [...byWiki[wiki]];
    const todo = files.filter(f => !(`${wiki}:${f}` in cache.files));
    if (todo.length) console.log(`Lấy thông tin ${todo.length} tập tin ảnh từ ${wiki}...`);
    for (const group of chunk(todo, BATCH)) {
      const json = await api(wiki, {
        prop: 'imageinfo',
        iiprop: 'url|extmetadata',
        iiurlwidth: String(THUMB_WIDTH),
        iiextmetadatafilter: 'Artist|Credit|LicenseShortName|NonFree',
        titles: group.map(f => 'File:' + f).join('|')
      });
      for (const [f, info] of parseFiles(group, json)) cache.files[`${wiki}:${f}`] = info;
      saveCache();
    }
    for (const f of files) fileInfo.set(`${wiki}:${f}`, cache.files[`${wiki}:${f}`] || null);
  }

  const images = {};
  const report = [['gói', 'nhân vật', 'kết quả', 'wiki', 'bài', 'mô tả', 'tập tin', 'giấy phép', 'tác giả', 'lý do / đã thử'].join('\t')];
  const stats = {};
  for (const e of entries) {
    stats[e.pack] = stats[e.pack] || { total: 0, withImage: 0 };
    stats[e.pack].total++;
    let row;
    const fileKey = e.file ? 'commons:' + e.file : (e.page ? `${e.wiki}:${e.page.image}` : null);
    const info = fileKey ? fileInfo.get(fileKey) : null;
    const host = info && IMAGE_HOSTS.find(h => info.url.startsWith(h));
    if (info && host && !info.nonFree && FREE_LICENSE.test(info.license)) {
      images[e.name] = [info.url.slice(host.length), info.author, info.license];
      stats[e.pack].withImage++;
      row = [e.pack, e.name, 'CÓ ẢNH', e.wiki || 'commons', e.page ? e.page.title : '', e.page ? e.page.description : '',
        e.file || e.page.image, info.license, info.author, e.why || 'ghi đè tập tin'];
    } else {
      const why = e.skip || (info ? `không nhận: ${info.license} ${info.nonFree ? '(không tự do) ' : ''}${info.url}` : (e.tried || []).join(' | '));
      row = [e.pack, e.name, 'không', e.wiki || '', e.page ? e.page.title : '', e.page ? e.page.description : '',
        e.page ? e.page.image : '', '', '', why];
    }
    report.push(row.map(c => String(c || '').replace(/[\t\n]/g, ' ')).join('\t'));
  }

  const lines = Object.entries(images).map(([name, v]) => `  ${JSON.stringify(name)}: ${JSON.stringify(v)}`);
  const out = `// Ảnh nhân vật: ảnh có giấy phép tự do trên Wikimedia Commons, kèm tác giả và giấy phép để ghi công.
// TỰ SINH bởi scripts/build-images.js. Đừng sửa tay: sửa OVERRIDES trong script rồi chạy lại.
// Mỗi mục: [đường dẫn ảnh sau https://upload.wikimedia.org/wikipedia/ (ảnh thu nhỏ: thumb.wikimedia.org), tác giả, giấy phép]
window.CHARACTER_IMAGES = {
${lines.join(',\n')}
};
`;
  fs.writeFileSync(OUT_FILE, out);
  if (reportPath) fs.writeFileSync(reportPath, report.join('\n') + '\n');

  let total = 0, withImage = 0;
  for (const [pack, s] of Object.entries(stats)) {
    total += s.total; withImage += s.withImage;
    console.log(`${pack.padEnd(14)} ${String(s.withImage).padStart(3)}/${String(s.total).padEnd(3)} có ảnh`);
  }
  console.log(`TỔNG           ${withImage}/${total} có ảnh — ghi ${path.relative(ROOT, OUT_FILE)} (${requestCount} yêu cầu mạng)`);
}

if (require.main === module) {
  main().catch(e => { console.error(e); process.exit(1); });
}
module.exports = { resolveEntries, parsePages, parseFiles };
