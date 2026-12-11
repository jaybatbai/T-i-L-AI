// ==========================================
// KHO NHÂN VẬT & GÓI CHỦ ĐỀ (PRESET THEMES)
// ==========================================
// Quy ước đặt tên:
//  - Dùng tên người Việt hay gọi; thêm (ngữ cảnh) khi tên dễ nhầm, vì khi trộn nhiều
//    gói, người chơi chỉ thấy tên chứ không biết nhân vật thuộc gói nào.
//  - Mỗi nhân vật chỉ nằm trong MỘT gói.
//  - Không đưa vào chính trị gia đương thời và nhân vật tôn giáo.
//  - Mỗi gói chia tên làm 3 mức:
//      easy   (Dễ): gần như ai cũng biết, kể cả người không theo dõi lĩnh vực đó;
//      medium (Trung bình): khá nổi tiếng, đa số người chơi biết;
//      hard   (Khó): chỉ người hâm mộ hoặc người rành lĩnh vực đó mới biết.
//    Tên mà phần lớn người chơi Việt Nam không biết thì đừng thêm, kể cả vào mức Khó.
// Khi sửa danh sách, kiểm tra trùng lặp bằng: node scripts/check-characters.js
// Ảnh nhân vật nằm trong images.js (tự sinh). Sau khi thêm hoặc đổi tên nhân vật, chạy lại:
//   node scripts/build-images.js
// Tên không có ảnh tự do thì thêm hình tự tạo (emoji trên nền màu) vào icons.js.
const PRESET_THEMES = {
  SHOWBIZ: {
    id: 'SHOWBIZ',
    shortName: 'Sao Việt',
    name: '🌟 Sao Việt',
    easy: [
      // Ca sĩ & rapper trẻ
      'Sơn Tùng M-TP', 'HIEUTHUHAI', 'Soobin Hoàng Sơn', 'Đen Vâu', 'Binz', 'Hòa Minzy', 'Đức Phúc', 'Tóc Tiên',
      'Đông Nhi', 'Jack - J97', 'Hoàng Thùy Linh', 'Noo Phước Thịnh', 'Chi Pu',
      // Ca sĩ gạo cội
      'Mỹ Tâm', 'Đàm Vĩnh Hưng', 'Hồ Ngọc Hà',
      // Danh hài, diễn viên, MC
      'Trấn Thành', 'Trường Giang', 'Hoài Linh', 'Việt Hương', 'Hari Won', 'Xuân Bắc'
    ],
    medium: [
      // Ca sĩ & rapper trẻ
      'Mono', 'Karik', 'JustaTee', 'Rhymastic', 'Andree Right Hand', 'Suboi', 'tlinh', 'RPT MCK', 'Erik', 'Rhyder',
      'Isaac', 'Quang Hùng MasterD', 'Anh Tú Atus', 'Dương Domic', 'Vũ. (ca sĩ)', 'Hà Anh Tuấn', 'Bích Phương', 'Min',
      'AMEE', 'Văn Mai Hương', 'Tăng Duy Tân', 'Phan Mạnh Quỳnh', 'Vũ Cát Tường', 'Trúc Nhân', 'Hương Tràm',
      'Bảo Anh', 'Miu Lê', 'Phương Mỹ Chi', 'Ngô Kiến Huy', 'Thùy Chi', 'Bùi Anh Tuấn', 'Khởi My', 'Bảo Thy',
      'Minh Hằng',
      // Ca sĩ gạo cội
      'Lam Trường', 'Đan Trường', 'Bằng Kiều', 'Tuấn Hưng', 'Thanh Lam', 'Hồng Nhung', 'Mỹ Linh', 'Phương Thanh',
      'Lệ Quyên', 'Cẩm Ly', 'Quang Lê', 'Ngọc Sơn', 'Thu Minh', 'Trịnh Công Sơn', 'Phi Nhung',
      // Danh hài, diễn viên, MC
      'Chí Tài', 'Thu Trang', 'Tiến Luật', 'Diệu Nhi', 'Lê Dương Bảo Lâm', 'Ninh Dương Lan Ngọc', 'Tự Long',
      'Công Lý', 'Quang Thắng', 'Vân Dung', 'Chí Trung', 'Thái Hòa', 'Lý Hải', 'Ngô Thanh Vân', 'Hồng Đào',
      'Lại Văn Sâm', 'Thành Lộc', 'Mạc Văn Khoa', 'Lâm Vỹ Dạ', 'Nhã Phương', 'Quyền Linh',
      // Hoa hậu & người mẫu
      'Thùy Tiên', "H'Hen Niê", 'Phạm Hương', 'Hương Giang', 'Đỗ Mỹ Linh', 'Thanh Hằng', 'Tiểu Vy',
      'Kỳ Duyên (hoa hậu)', 'Mai Phương Thúy', 'Ngọc Trinh'
    ],
    hard: [
      // Ca sĩ & rapper trẻ
      'Wowy', 'B Ray', 'Low G', 'Wren Evans', 'Hồ Quang Hiếu', 'Hoài Lâm',
      // Ca sĩ gạo cội
      'Tùng Dương', 'Như Quỳnh', 'Khánh Ly', 'Quang Linh', 'Hồ Quỳnh Hương', 'Uyên Linh',
      // Danh hài, diễn viên, MC
      'Kiều Minh Tuấn', 'Huỳnh Lập', 'Kaity Nguyễn', 'Tuấn Trần', 'Hữu Châu',
      // Hoa hậu & người mẫu
      'Lan Khuê', 'Minh Tú'
    ]
  },
  INTL_STARS: {
    id: 'INTL_STARS',
    shortName: 'Sao Âu Mỹ',
    name: '🌎 Sao Âu Mỹ',
    easy: [
      // Ca sĩ & DJ
      'Taylor Swift', 'Justin Bieber', 'Michael Jackson', 'Bruno Mars', 'Lady Gaga',
      // Diễn viên & người nổi tiếng
      'Leonardo DiCaprio', 'Tom Cruise', 'Johnny Depp', 'Robert Downey Jr.', 'Dwayne Johnson (The Rock)',
      'Will Smith', 'Angelina Jolie', 'Charlie Chaplin (Vua Hề Sác-lô)'
    ],
    medium: [
      // Ca sĩ & DJ
      'Billie Eilish', 'Ed Sheeran', 'Rihanna', 'Beyoncé', 'Ariana Grande', 'Selena Gomez', 'Katy Perry', 'Adele',
      'Eminem', 'Snoop Dogg', 'The Weeknd', 'Shakira', 'Dua Lipa', 'Charlie Puth', 'Shawn Mendes', 'Harry Styles',
      'Mariah Carey', 'Whitney Houston', 'Madonna', 'Britney Spears', 'Céline Dion', 'Elvis Presley',
      'Freddie Mercury', 'John Lennon', 'Alan Walker', 'Marshmello', 'Jennifer Lopez', 'Miley Cyrus', 'Avril Lavigne',
      // Diễn viên & người nổi tiếng
      'Brad Pitt', 'Tom Holland', 'Scarlett Johansson', 'Margot Robbie', 'Zendaya', 'Chris Hemsworth',
      'Ryan Reynolds', 'Hugh Jackman', 'Vin Diesel', 'Jason Statham', 'Morgan Freeman', 'Arnold Schwarzenegger',
      'Sylvester Stallone', 'Jim Carrey', 'Marilyn Monroe', 'Kim Kardashian', 'Gordon Ramsay', 'Tom Hanks',
      'Emma Watson', 'Daniel Radcliffe', 'Chris Evans', 'Gal Gadot'
    ],
    hard: [
      // Ca sĩ & DJ
      'Drake', 'Olivia Rodrigo', 'Sabrina Carpenter', 'Avicii', 'Elton John', 'Stevie Wonder', 'Bob Marley',
      'Pitbull', 'Luis Fonsi', 'Nicki Minaj', 'Post Malone', 'Sia', 'Camila Cabello', 'Chris Martin (Coldplay)',
      'Adam Levine (Maroon 5)', 'David Guetta',
      // Diễn viên & người nổi tiếng
      'Timothée Chalamet', 'Denzel Washington', 'Al Pacino', 'Samuel L. Jackson', 'Nicolas Cage', 'Bruce Willis',
      'Christian Bale', 'Jack Black', 'Audrey Hepburn', 'Julia Roberts', 'Natalie Portman', 'Anne Hathaway',
      'Mark Ruffalo', 'Chris Pratt', 'Benedict Cumberbatch', 'Henry Cavill', 'Jason Momoa', 'Robert Pattinson',
      'Jennifer Lawrence', 'Emma Stone', 'Cillian Murphy', 'Millie Bobby Brown', 'Oprah Winfrey'
    ]
  },
  ASIAN_STARS: {
    id: 'ASIAN_STARS',
    shortName: 'Sao Châu Á',
    name: '🌸 Sao Hàn, Hoa, Thái',
    easy: [
      // K-pop
      'G-Dragon', 'Lisa (BLACKPINK)', 'Jennie (BLACKPINK)', 'Rosé (BLACKPINK)', 'Jisoo (BLACKPINK)', 'Jungkook (BTS)',
      'V (BTS)', 'PSY',
      // Diễn viên Hàn
      'Lee Min Ho',
      // Sao Hoa ngữ
      'Thành Long (Jackie Chan)', 'Châu Tinh Trì', 'Lý Tiểu Long'
    ],
    medium: [
      // K-pop
      'Jimin (BTS)', 'Jin (BTS)', 'IU', 'Yoona (SNSD)', 'Cha Eun-woo', 'Bi Rain', 'RM (BTS)', 'Suga (BTS)',
      'J-Hope (BTS)',
      // Diễn viên Hàn
      'Song Joong-ki', 'Song Hye-kyo', 'Hyun Bin', 'Son Ye-jin', 'Jun Ji-hyun', 'Gong Yoo', 'Park Seo-joon',
      'Lee Jung-jae', 'Ma Dong-seok', 'Kim Soo-hyun', 'Lee Jong-suk',
      // Running Man
      'Yoo Jae-suk', 'Lee Kwang-soo', 'Song Ji-hyo', 'Kim Jong-kook',
      // Sao Hoa ngữ
      'Lý Liên Kiệt', 'Chân Tử Đan', 'Châu Nhuận Phát', 'Lưu Đức Hoa', 'Lương Triều Vỹ', 'Châu Kiệt Luân',
      'Đặng Tử Kỳ', 'Lưu Diệc Phi', 'Dương Mịch', 'Triệu Lệ Dĩnh', 'Địch Lệ Nhiệt Ba', 'Tiêu Chiến', 'Vương Nhất Bác',
      'Phạm Băng Băng', 'Triệu Vy', 'Lâm Tâm Như', 'Hồ Ca', 'Cổ Thiên Lạc',
      // Sao Thái
      'Mario Maurer'
    ],
    hard: [
      // K-pop
      'Taeyeon (SNSD)', 'Jang Wonyoung (IVE)', 'Karina (aespa)', 'Hanni (NewJeans)', 'Jackson Wang',
      'Taeyang (BIGBANG)', 'T.O.P (BIGBANG)', 'Baekhyun (EXO)', 'Sehun (EXO)', 'Irene (Red Velvet)', 'Tzuyu (TWICE)',
      'Sana (TWICE)', 'Suzy', 'HyunA',
      // Diễn viên Hàn
      'Byeon Woo-seok', 'Ji Chang-wook', 'Park Bo-gum', 'Park Min-young', 'Kim Go-eun', 'Han So-hee', 'Kim Tae-hee',
      'Bae Yong-joon', 'Jang Dong-gun', 'Won Bin', 'Lee Byung-hun', 'Jung Ho-yeon',
      // Running Man
      'Haha (Running Man)',
      // Sao Hoa ngữ
      'Trương Quốc Vinh', 'Trương Học Hữu', 'Củng Lợi', 'Lê Minh (Leon Lai)', 'Quách Phú Thành', 'Trịnh Y Kiện',
      'Tạ Đình Phong', 'Huỳnh Hiểu Minh', 'Chương Tử Di', 'Trương Mạn Ngọc', 'Thư Kỳ', 'Lâm Thanh Hà', 'Ngô Kinh',
      'Dương Tử (diễn viên)', 'Triệu Lộ Tư', 'Angelababy', 'Lộc Hàm', 'Vương Tuấn Khải',
      // Sao Thái
      'Tony Jaa'
    ]
  },
  STREAMER: {
    id: 'STREAMER',
    shortName: 'Streamer/Creator',
    name: '🎮 Streamer & Creator',
    easy: [
      'Độ Mixi', 'Bà Tân Vlog'
    ],
    medium: [
      // Việt Nam
      'PewPew', 'Cris Devil Gamer', 'Xemesis', 'MisThy', 'Linh Ngọc Đàm', 'ViruSs', 'NTN Vlogs', 'Khoai Lang Thang',
      'Duy Thẩm', 'Lê Bống',
      // Quốc tế
      'MrBeast', 'IShowSpeed', 'Khaby Lame', 'PewDiePie'
    ],
    hard: [
      // Việt Nam
      'Thầy Giáo Ba', 'Chloe Nguyễn',
      // Quốc tế
      'Logan Paul', 'Jake Paul', 'Zach King', 'Bella Poarch'
    ]
  },
  MEME: {
    id: 'MEME',
    shortName: 'Internet Meme',
    name: '🐸 Internet Meme',
    easy: [
      'Doge (Chó Shiba)', 'Thỏ Bảy Màu', 'Baby Shark'
    ],
    medium: [
      'Pepe The Frog', 'Cheems', 'GigaChad', 'Trollface', 'Stonks (Meme Man)', 'Nyan Cat', 'Grumpy Cat (Mèo Quạu)',
      'Smudge The Cat (Mèo Bàn Ăn)', 'Mèo Lắc Đầu (Cat Vibing)', 'Mèo Chuối (Banana Cat)', 'Salt Bae',
      'Hide The Pain Harold (Ông Chú Cười Gượng)', 'Distracted Boyfriend (Bạn Trai Ngoái Nhìn)',
      'Coffin Dance (Đội Khiêng Quan Tài)', 'Chill Guy', 'Moo Deng (Hà Mã Lùn)', 'Skibidi Toilet',
      'Tung Tung Tung Sahur', 'Tralalero Tralala', 'Ếch Kermit'
    ],
    hard: [
      'Wojak', 'Big Floppa', 'Bongo Cat', 'Hasbulla', 'Rick Astley (Rickroll)', 'Sad Keanu',
      'Side-Eye Chloe (Bé Gái Liếc Mắt)', 'Success Kid (Em Bé Nắm Tay)', 'Disaster Girl (Bé Gái Cười Bên Đám Cháy)',
      'This Is Fine (Chó Ngồi Trong Phòng Cháy)', 'Pedro (Gấu Mèo Xoay)', 'Ballerina Cappuccina'
    ]
  },
  GAME: {
    id: 'GAME',
    shortName: 'Nhân Vật Game',
    name: '🕹️ Nhân Vật Game',
    easy: [
      'Mario', 'Sonic', 'Pac-Man', 'Chim Đỏ (Angry Birds)', 'Flappy Bird'
    ],
    medium: [
      'Luigi', 'Công Chúa Peach', 'Bowser', 'Donkey Kong', 'Steve (Minecraft)', 'Creeper (Minecraft)',
      'Kẻ Mạo Danh (Among Us)', 'CJ (GTA San Andreas)', 'Yasuo (LMHT)', 'Teemo (LMHT)', 'Lee Sin (LMHT)',
      'Valhein (Liên Quân)', 'Violet (Liên Quân)'
    ],
    hard: [
      'Yoshi', 'Kirby', 'Link (Zelda)', 'Kratos (God of War)', 'Lara Croft (Tomb Raider)', 'Ryu (Street Fighter)',
      'Chun-Li (Street Fighter)', 'Sub-Zero (Mortal Kombat)', 'Scorpion (Mortal Kombat)', 'Paimon (Genshin Impact)',
      'Ahri (LMHT)', 'Jinx (LMHT)', 'Zed (LMHT)', 'Garen (LMHT)', 'Thresh (LMHT)', 'Butterfly (Liên Quân)',
      'Nakroth (Liên Quân)', 'Murad (Liên Quân)', 'Florentino (Liên Quân)', 'Krixi (Liên Quân)', 'Zuka (Liên Quân)'
    ]
  },
  CARTOON: {
    id: 'CARTOON',
    shortName: 'Hoạt Hình Âu Mỹ',
    name: '🏰 Hoạt Hình Âu Mỹ',
    easy: [
      // Disney
      'Mickey Mouse', 'Minnie Mouse', 'Donald Duck', 'Bạch Tuyết', 'Lọ Lem (Cinderella)', 'Ariel (Nàng Tiên Cá)',
      'Aladdin', 'Mulan', 'Rapunzel (Công Chúa Tóc Mây)', 'Elsa (Nữ Hoàng Băng Giá)', 'Simba (Vua Sư Tử)',
      'Pinocchio', 'Gấu Pooh (Winnie the Pooh)',
      // Pixar
      'Nemo (Đi Tìm Nemo)',
      // DreamWorks, Illumination & hãng khác
      'Shrek (Chàng Chằn Tinh)', 'Po (Kung Fu Panda)', 'Minion (Kẻ Trộm Mặt Trăng)',
      // Phim hoạt hình truyền hình
      'Tom (Tom & Jerry)', 'Jerry (Tom & Jerry)', 'SpongeBob'
    ],
    medium: [
      // Disney
      'Goofy', 'Pluto', 'Belle (Người Đẹp Và Quái Vật)', 'Quái Vật (Người Đẹp Và Quái Vật)',
      'Công Chúa Jasmine (Aladdin)', 'Thần Đèn Genie (Aladdin)', 'Anna (Nữ Hoàng Băng Giá)',
      'Olaf (Nữ Hoàng Băng Giá)', 'Moana', 'Maui (Moana)', 'Mufasa (Vua Sư Tử)', 'Scar (Vua Sư Tử)',
      'Timon (Vua Sư Tử)', 'Pumbaa (Vua Sư Tử)', 'Peter Pan', 'Thuyền Trưởng Hook (Peter Pan)', 'Tinker Bell',
      'Dumbo', 'Tarzan', 'Hercules', 'Stitch (Lilo & Stitch)', 'Baymax (Big Hero 6)', 'Judy Hopps (Zootopia)',
      'Nick Wilde (Zootopia)', 'Con Lười Flash (Zootopia)',
      // Pixar
      'Woody (Toy Story)', 'Buzz Lightyear', 'Dory (Đi Tìm Nemo)', 'Mike Wazowski (Công Ty Quái Vật)',
      'Sulley (Công Ty Quái Vật)', 'Lightning McQueen (Cars)', 'Wall-E (Robot Biết Yêu)',
      'Mr. Incredible (Gia Đình Siêu Nhân)',
      // DreamWorks, Illumination & hãng khác
      'Công Chúa Fiona (Shrek)', 'Lừa Donkey (Shrek)', 'Mèo Đi Hia (Puss in Boots)', 'Sư Phụ Shifu (Kung Fu Panda)',
      'Răng Sún (Bí Kíp Luyện Rồng)', 'Vua Julien (Madagascar)', 'Chim Cánh Cụt Skipper (Madagascar)',
      'Nhóc Trùm (Boss Baby)', 'Gru (Kẻ Trộm Mặt Trăng)', 'Sid (Kỷ Băng Hà)', 'Sóc Scrat (Kỷ Băng Hà)',
      // Phim hoạt hình truyền hình
      'Patrick Star (SpongeBob)', 'Squidward (SpongeBob)', 'Mr. Krabs (SpongeBob)', 'Plankton (SpongeBob)',
      'Bugs Bunny', 'Tweety', 'Scooby-Doo', 'Popeye', 'Báo Hồng (Pink Panther)', 'Garfield', 'Snoopy',
      'Homer Simpson', 'Peppa Pig', 'Masha (Masha Và Bạn Gấu)', 'Chú Cừu Shaun', 'Ben 10', 'Dora (Dora the Explorer)',
      'Larva (Ấu Trùng Tinh Nghịch)'
    ],
    hard: [
      // Disney
      'Mirabel (Encanto)', 'Bambi', 'Ralph (Ráp-phờ Đập Phá)',
      // Pixar
      'Jessie (Toy Story)', 'Remy (Chú Chuột Đầu Bếp)', 'Ông Carl (Vút Bay)',
      'Joy - Vui Vẻ (Những Mảnh Ghép Cảm Xúc)', 'Lo Âu (Những Mảnh Ghép Cảm Xúc 2)', 'Miguel (Coco)',
      'Merida (Công Chúa Tóc Xù)', 'Luca',
      // DreamWorks, Illumination & hãng khác
      'Hiccup (Bí Kíp Luyện Rồng)', 'Alex (Madagascar)', 'Voi Ma Mút Manny (Kỷ Băng Hà)',
      // Phim hoạt hình truyền hình
      'Bart Simpson', 'Pororo'
    ]
  },
  ANIME: {
    id: 'ANIME',
    shortName: 'Anime/Manga',
    name: '⚔️ Anime & Manga',
    easy: [
      // Doraemon & Conan
      'Doraemon', 'Nobita', 'Shizuka', 'Chaien', 'Suneo', 'Conan',
      // Dragon Ball
      'Son Goku',
      // Naruto
      'Naruto',
      // One Piece
      'Luffy',
      // Pokémon
      'Pikachu',
      // Kinh điển tuổi thơ
      'Shin - Cậu Bé Bút Chì'
    ],
    medium: [
      // Doraemon & Conan
      'Dekisugi (Doraemon)', 'Dorami (Doraemon)', 'Ran Mori', 'Kaito Kid', 'Ai Haibara (Conan)',
      'Kogoro Mori (Conan)', 'Heiji Hattori (Conan)', 'Gin (Conan)',
      // Dragon Ball
      'Vegeta', 'Gohan (Dragon Ball)', 'Piccolo (Dragon Ball)', 'Frieza (Dragon Ball)', 'Bulma (Dragon Ball)',
      'Krillin (Dragon Ball)', 'Majin Buu (Dragon Ball)', 'Quy Lão Kame (Dragon Ball)',
      // Naruto
      'Sasuke', 'Kakashi', 'Sakura (Naruto)', 'Hinata (Naruto)', 'Itachi (Naruto)', 'Jiraiya (Naruto)',
      'Gaara (Naruto)',
      // One Piece
      'Zoro', 'Sanji', 'Chopper', 'Nami (One Piece)', 'Usopp (One Piece)', 'Portgas D. Ace (One Piece)',
      'Shanks Tóc Đỏ (One Piece)',
      // Pokémon
      'Ash Ketchum (Pokémon)', 'Charizard (Pokémon)', 'Meowth (Pokémon)',
      // Anime mới
      'Tanjiro', 'Nezuko', 'Zenitsu (Thanh Gươm Diệt Quỷ)', 'Inosuke (Thanh Gươm Diệt Quỷ)',
      'Rengoku (Thanh Gươm Diệt Quỷ)', 'Gojo Satoru', 'Eren Yeager', 'L (Death Note)', 'Light Yagami (Death Note)',
      'Saitama', 'Anya (Spy x Family)',
      // Kinh điển tuổi thơ
      'Inuyasha', 'Yugi (Yu-Gi-Oh!)', 'Tsubasa (Giấc Mơ Sân Cỏ)', 'Nhóc Maruko', 'Hamtaro',
      'Sailor Moon (Thủy Thủ Mặt Trăng)', 'Sakura (Thủ Lĩnh Thẻ Bài)', 'Totoro', 'Vô Diện (Vùng Đất Linh Hồn)',
      'Chihiro (Vùng Đất Linh Hồn)'
    ],
    hard: [
      // Naruto
      'Madara (Naruto)', 'Orochimaru (Naruto)',
      // One Piece
      'Nico Robin (One Piece)', 'Brook (One Piece)', 'Râu Trắng (One Piece)', 'Trafalgar Law (One Piece)',
      'Boa Hancock (One Piece)', 'Buggy (One Piece)',
      // Pokémon
      'Mewtwo (Pokémon)', 'Snorlax (Pokémon)',
      // Anime mới
      'Muzan (Thanh Gươm Diệt Quỷ)', 'Itadori Yuji (Chú Thuật Hồi Chiến)', 'Sukuna (Chú Thuật Hồi Chiến)',
      'Levi Ackerman', 'Mikasa (Đại Chiến Titan)', 'Armin (Đại Chiến Titan)', 'Ryuk (Death Note)',
      'Genos (One Punch Man)', 'Loid Forger (Spy x Family)', 'Yor Forger (Spy x Family)', 'Denji (Chainsaw Man)',
      'Power (Chainsaw Man)', 'Makima (Chainsaw Man)', 'Gon (Hunter x Hunter)', 'Killua (Hunter x Hunter)',
      'Ichigo (Bleach)', 'Natsu (Fairy Tail)', 'Deku (Học Viện Anh Hùng)', 'All Might (Học Viện Anh Hùng)',
      'Edward Elric (Cang Giả Kim Thuật Sư)', 'Kirito (Sword Art Online)', 'Frieren',
      // Kinh điển tuổi thơ
      'Astro Boy (Tetsuwan Atom)'
    ]
  },
  HEROES: {
    id: 'HEROES',
    shortName: 'Siêu Anh Hùng',
    name: '🦸 Siêu Anh Hùng',
    easy: [
      // Marvel
      'Spider-Man', 'Iron Man', 'Captain America', 'Thor', 'Hulk', 'Thanos',
      // DC
      'Batman', 'Superman', 'Joker',
      // Siêu nhân Nhật Bản
      'Ultraman'
    ],
    medium: [
      // Marvel
      'Black Widow', 'Doctor Strange', 'Black Panther', 'Ant-Man', 'Scarlet Witch', 'Hawkeye', 'Captain Marvel',
      'Groot', 'Gấu Mèo Rocket', 'Nick Fury', 'Deadpool', 'Wolverine', 'Magneto', 'Loki', 'Venom',
      // DC
      'Wonder Woman', 'The Flash', 'Aquaman', 'Robin', 'Harley Quinn', 'Catwoman',
      // Siêu nhân Nhật Bản
      'Kamen Rider (Hiệp Sĩ Mặt Nạ)', 'Siêu Nhân Gao'
    ],
    hard: [
      // Marvel
      'Star-Lord', 'Shang-Chi', 'Giáo Sư X', 'Ghost Rider', 'Ultron', 'Green Goblin', 'Doctor Octopus', 'Doctor Doom',
      // DC
      'Green Lantern', 'Shazam', 'Lex Luthor', 'Bane'
    ]
  },
  MOVIES: {
    id: 'MOVIES',
    shortName: 'Phim & Series',
    name: '🎬 Phim & Series',
    easy: [
      'Harry Potter', 'Thuyền Trưởng Jack Sparrow', 'Sherlock Holmes', 'Mr. Bean', 'Godzilla', 'King Kong', 'Barbie'
    ],
    medium: [
      'Hermione Granger', 'Ron Weasley', 'Chúa Tể Voldemort', 'Cụ Dumbledore', 'Giáo Sư Snape', 'Bác Hagrid',
      'James Bond (Điệp Viên 007)', 'Darth Vader', 'Yoda', 'Gollum', 'Kẻ Hủy Diệt (Terminator)', 'John Wick',
      'Jack (Titanic)', 'Rose (Titanic)', 'Optimus Prime (Transformers)', 'Bumblebee (Transformers)', 'Ken (Barbie)',
      'Wednesday Addams', 'Người Chơi 456 (Trò Chơi Con Mực)', 'Búp Bê Younghee (Trò Chơi Con Mực)',
      'Gã Hề Pennywise (It)', 'Búp Bê Annabelle', 'Ác Quỷ Ma Sơ Valak', 'Sadako (Vòng Tròn Định Mệnh)',
      'Bá Tước Dracula'
    ],
    hard: [
      'Luke Skywalker', 'Pháp Sư Gandalf', 'Frodo (Chúa Tể Những Chiếc Nhẫn)', 'Legolas', 'Forrest Gump',
      'Rocky Balboa', 'Neo (Ma Trận)', 'Indiana Jones', 'Ethan Hunt (Nhiệm Vụ Bất Khả Thi)',
      'Dom Toretto (Fast & Furious)', 'Willy Wonka', 'Edward Cullen (Chạng Vạng)',
      'Katniss Everdeen (Đấu Trường Sinh Tử)', 'Jon Snow (Trò Chơi Vương Quyền)', 'Eleven (Cậu Bé Mất Tích)',
      'Giáo Sư (Phi Vụ Triệu Đô)', 'Walter White (Tập Làm Người Xấu)', 'Vito Corleone (Bố Già)', 'Chucky (Ma Búp Bê)',
      'Gấu Paddington'
    ]
  },
  WUXIA: {
    id: 'WUXIA',
    shortName: 'Kiếm Hiệp Cổ Trang',
    name: '🏯 Kiếm Hiệp Cổ Trang',
    easy: [
      // Tây Du Ký & thần thoại
      'Tôn Ngộ Không', 'Trư Bát Giới', 'Đường Tăng', 'Sa Tăng',
      // Phim cổ trang
      'Bao Công (Bao Thanh Thiên)', 'Tiểu Yến Tử (Hoàn Châu Cách Cách)',
      // Tam Quốc
      'Lưu Bị', 'Quan Vũ', 'Trương Phi', 'Tào Tháo', 'Gia Cát Lượng'
    ],
    medium: [
      // Tây Du Ký & thần thoại
      'Bạch Cốt Tinh', 'Ngưu Ma Vương', 'Thiết Phiến Công Chúa', 'Hồng Hài Nhi', 'Na Tra',
      'Bạch Nương Tử (Bạch Xà Truyện)', 'Tế Công', 'Đát Kỷ (Phong Thần)',
      // Phim cổ trang
      'Triển Chiêu (Bao Thanh Thiên)', 'Hạ Tử Vy (Hoàn Châu Cách Cách)', 'Dung Ma Ma (Hoàn Châu Cách Cách)',
      'Vua Càn Long (Hoàn Châu Cách Cách)', 'Tây Thi',
      // Kim Dung
      'Quách Tĩnh', 'Hoàng Dung', 'Dương Quá', 'Tiểu Long Nữ', 'Trương Vô Kỵ', 'Đông Phương Bất Bại', 'Vi Tiểu Bảo',
      // Tam Quốc
      'Triệu Vân', 'Lữ Bố', 'Điêu Thuyền', 'Chu Du', 'Tư Mã Ý', 'Hoa Đà'
    ],
    hard: [
      // Phim cổ trang
      'Vương Chiêu Quân', 'Dương Quý Phi', 'Hạng Vũ',
      // Kim Dung
      'Lý Mạc Sầu', 'Âu Dương Phong', 'Hồng Thất Công', 'Chu Bá Thông', 'Triệu Mẫn', 'Kiều Phong', 'Đoàn Dự',
      'Hư Trúc', 'Vương Ngữ Yên', 'Lệnh Hồ Xung', 'Nhạc Bất Quần',
      // Tam Quốc
      'Tôn Quyền', 'Tôn Sách', 'Mã Siêu', 'Hoàng Trung', 'Đổng Trác',
      // Thủy Hử
      'Tống Giang (Thủy Hử)', 'Võ Tòng (Thủy Hử)', 'Lỗ Trí Thâm (Thủy Hử)', 'Lâm Xung (Thủy Hử)',
      'Phan Kim Liên (Thủy Hử)'
    ]
  },
  SPORTS: {
    id: 'SPORTS',
    shortName: 'Thể Thao',
    name: '⚽ Thể Thao',
    easy: [
      // Việt Nam
      'Quang Hải', 'Công Phượng', 'HLV Park Hang-seo',
      // Bóng đá thế giới
      'Lionel Messi', 'Cristiano Ronaldo', 'Neymar', 'Kylian Mbappé', 'David Beckham', 'Pelé',
      // Môn khác
      'Michael Jordan'
    ],
    medium: [
      // Việt Nam
      'Đoàn Văn Hậu', 'Tiến Linh', 'Văn Toàn', 'Hùng Dũng', 'Xuân Son', 'Đặng Văn Lâm', 'Bùi Tiến Dũng (thủ môn)',
      'Lê Công Vinh', 'Huỳnh Như', 'HLV Kim Sang-sik', 'Ánh Viên', 'Hoàng Xuân Vinh', 'Quế Ngọc Hải', 'Xuân Trường',
      'Văn Quyết', 'Hoàng Đức',
      // Bóng đá thế giới
      'Erling Haaland', 'Son Heung-min', 'Mohamed Salah', 'Lamine Yamal', 'Vinícius Júnior', 'Kevin De Bruyne',
      'Luka Modrić', 'Robert Lewandowski', 'Harry Kane', 'Zlatan Ibrahimović', 'Zinedine Zidane', 'Ronaldinho',
      'Ronaldo Nazário (Rô Béo)', 'Kaká', 'Diego Maradona', 'Wayne Rooney', 'Steven Gerrard', 'Sergio Ramos',
      'Gianluigi Buffon', 'Pep Guardiola', 'José Mourinho', 'Sir Alex Ferguson', 'Jürgen Klopp', 'Andrés Iniesta',
      'Thierry Henry', 'Didier Drogba', 'Gareth Bale', 'Karim Benzema', 'Iker Casillas', 'Fernando Torres',
      'Luis Suárez', 'Roberto Carlos',
      // Môn khác
      'LeBron James', 'Kobe Bryant', 'Stephen Curry', 'Diêu Minh (Yao Ming)', 'Roger Federer', 'Rafael Nadal',
      'Novak Djokovic', 'Serena Williams', 'Muhammad Ali', 'Mike Tyson', 'Manny Pacquiao', 'Floyd Mayweather',
      'Usain Bolt', 'Michael Phelps', 'Valentino Rossi', 'Tiger Woods', 'Faker (LMHT)', 'Maria Sharapova'
    ],
    hard: [
      // Việt Nam
      'Lý Hoàng Nam', 'Nguyễn Thùy Linh (cầu lông)', 'Lê Quang Liêm (cờ vua)', 'Nguyễn Thị Oanh (điền kinh)',
      'Tuấn Hải', 'Đình Bắc', 'Filip Nguyễn', 'Lê Huỳnh Đức', 'Phạm Văn Quyến', 'Nguyễn Tiến Minh (cầu lông)',
      'Nguyễn Huy Hoàng (bơi)',
      // Bóng đá thế giới
      'Xavi', 'Jude Bellingham', 'Bruno Fernandes', 'Virgil van Dijk', 'Manuel Neuer', 'Paolo Maldini',
      'Andrea Pirlo', 'Francesco Totti', 'Alessandro Del Piero', 'Roberto Baggio', 'Johan Cruyff',
      'Franz Beckenbauer', 'Eric Cantona', 'Frank Lampard', 'Antoine Griezmann', 'Michael Owen', 'Luís Figo',
      'Andriy Shevchenko', 'Park Ji-sung', 'Chanathip Songkrasin', 'Carlo Ancelotti', 'Arsène Wenger',
      // Môn khác
      "Shaquille O'Neal", 'Carlos Alcaraz', 'Khabib Nurmagomedov', 'Simone Biles', 'Lewis Hamilton',
      'Michael Schumacher', 'Max Verstappen', 'Lâm Đan (cầu lông)', 'Lee Chong Wei (cầu lông)', 'Conor McGregor',
      'Marc Márquez', "Ronnie O'Sullivan", 'Magnus Carlsen'
    ]
  },
  HISTORY_VN: {
    id: 'HISTORY_VN',
    shortName: 'Lịch Sử Việt Nam',
    name: '📜 Lịch Sử Việt Nam',
    easy: [
      'Vua Hùng', 'An Dương Vương', 'Hai Bà Trưng', 'Bà Triệu', 'Ngô Quyền', 'Đinh Bộ Lĩnh (Đinh Tiên Hoàng)',
      'Lý Công Uẩn (Lý Thái Tổ)', 'Lý Thường Kiệt', 'Trần Hưng Đạo', 'Lê Lợi', 'Nguyễn Trãi',
      'Quang Trung (Nguyễn Huệ)', 'Nguyễn Du', 'Hồ Xuân Hương'
    ],
    medium: [
      'Lý Nam Đế (Lý Bí)', 'Mai Hắc Đế', 'Lê Hoàn (Lê Đại Hành)', 'Lý Chiêu Hoàng', 'Trần Thủ Độ', 'Trần Quốc Toản',
      'Trần Bình Trọng', 'Yết Kiêu', 'Phạm Ngũ Lão', 'Trần Nhân Tông', 'Chu Văn An', 'Hồ Quý Ly', 'Lê Lai',
      'Lê Thánh Tông', 'Lương Thế Vinh', 'Nguyễn Bỉnh Khiêm (Trạng Trình)', 'Bùi Thị Xuân', 'Lê Quý Đôn',
      'Hải Thượng Lãn Ông', 'Bà Huyện Thanh Quan', 'Gia Long (Nguyễn Ánh)', 'Vua Minh Mạng', 'Vua Tự Đức',
      'Nguyễn Đình Chiểu', 'Nguyễn Trung Trực', 'Vua Hàm Nghi', 'Hoàng Hoa Thám (Đề Thám)', 'Nguyễn Khuyến',
      'Phan Bội Châu', 'Phan Châu Trinh', 'Vua Bảo Đại'
    ],
    hard: [
      'Phùng Hưng', 'Khúc Thừa Dụ', 'Dương Vân Nga', 'Ỷ Lan', 'Tô Hiến Thành', 'Trần Quang Khải',
      'Huyền Trân Công Chúa', 'Mạc Đĩnh Chi', 'Tuệ Tĩnh', 'Nguyễn Hoàng (Chúa Tiên)', 'Đào Duy Từ', 'Nguyễn Hữu Cảnh',
      'Ngọc Hân Công Chúa', 'Lê Văn Duyệt', 'Nguyễn Công Trứ', 'Cao Bá Quát', 'Nguyễn Tri Phương', 'Hoàng Diệu',
      'Trương Định', 'Tôn Thất Thuyết', 'Phan Đình Phùng', 'Tú Xương', 'Vua Thành Thái', 'Vua Duy Tân',
      'Vua Khải Định', 'Alexandre Yersin', 'Nam Phương Hoàng Hậu'
    ]
  },
  FOLKLORE_VN: {
    id: 'FOLKLORE_VN',
    shortName: 'Truyện Dân Gian',
    name: '🐉 Truyện Dân Gian',
    easy: [
      'Lạc Long Quân', 'Âu Cơ', 'Thánh Gióng', 'Sơn Tinh', 'Thủy Tinh', 'Tấm', 'Cám', 'Thạch Sanh', 'Chú Cuội',
      'Chị Hằng', 'Ông Bụt', 'Ngọc Hoàng', 'Ông Táo', 'Thần Tài'
    ],
    medium: [
      'Mị Nương', 'Lang Liêu', 'Mai An Tiêm', 'Chử Đồng Tử', 'Tiên Dung', 'Mị Châu', 'Trọng Thủy',
      'Thần Kim Quy (Rùa Vàng)', 'Lý Thông', 'Sọ Dừa', 'Cóc (Cóc Kiện Trời)', 'Ông Địa', 'Trạng Quỳnh', 'Thằng Bờm',
      'Thị Kính'
    ],
    hard: [
      'Từ Thức', 'Thị Mầu'
    ]
  },
  LITERATURE_VN: {
    id: 'LITERATURE_VN',
    shortName: 'Văn Học Việt Nam',
    name: '📚 Văn Học Việt Nam',
    easy: [
      'Thúy Kiều', 'Chí Phèo', 'Thị Nở', 'Lão Hạc', 'Dế Mèn'
    ],
    medium: [
      'Thúy Vân', 'Kim Trọng', 'Từ Hải', 'Hoạn Thư', 'Tú Bà', 'Sở Khanh', 'Lục Vân Tiên', 'Bá Kiến', 'Xuân Tóc Đỏ',
      'Chị Dậu (Tắt Đèn)', 'Huấn Cao (Chữ Người Tử Tù)', 'Liên (Hai Đứa Trẻ)', 'Dế Choắt', 'Mị (Vợ Chồng A Phủ)',
      'A Phủ', 'Tràng (Vợ Nhặt)', 'Bà Cụ Tứ (Vợ Nhặt)', 'Ông Hai (Làng)', 'Bé Thu (Chiếc Lược Ngà)',
      'Trương Ba (Hồn Trương Ba, Da Hàng Thịt)', 'Ngạn (Mắt Biếc)', 'Hà Lan (Mắt Biếc)'
    ],
    hard: [
      'Kiều Nguyệt Nga', 'Bé Hồng (Những Ngày Thơ Ấu)', 'Tnú (Rừng Xà Nu)', 'Anh Thanh Niên (Lặng Lẽ Sa Pa)',
      'Phương Định (Những Ngôi Sao Xa Xôi)', 'Kiều Phương (Bức Tranh Của Em Gái Tôi)'
    ]
  },
  WORLD_TALES: {
    id: 'WORLD_TALES',
    shortName: 'Cổ Tích Thế Giới',
    name: '🧚 Cổ Tích & Thần Thoại',
    // Bản Disney của các truyện cổ tích đã có ở gói Hoạt Hình.
    easy: [
      // Truyện cổ tích (Grimm, Andersen, Nghìn Lẻ Một Đêm...)
      'Cô Bé Quàng Khăn Đỏ', 'Công Chúa Ngủ Trong Rừng', 'Vịt Con Xấu Xí', 'Cô Bé Bán Diêm', 'Ali Baba',
      'Ông Già Noel',
      // Truyền thuyết & truyện kinh điển
      'Romeo (Romeo Và Juliet)', 'Juliet (Romeo Và Juliet)',
      // Thần thoại Hy Lạp
      'Thần Zeus'
    ],
    medium: [
      // Truyện cổ tích (Grimm, Andersen, Nghìn Lẻ Một Đêm...)
      'Hansel Và Gretel', 'Hoàng Tử Ếch', 'Jack (Cây Đậu Thần)', 'Bà Chúa Tuyết', 'Nàng Công Chúa Và Hạt Đậu',
      'Chú Lính Chì Dũng Cảm', 'Thủy Thủ Sinbad',
      // Truyền thuyết & truyện kinh điển
      'Robin Hood', 'Vua Arthur', 'Don Quixote (Đôn Ki-hô-tê)', 'Robinson Crusoe', 'Gulliver',
      'Quái Vật Frankenstein', 'Alice (Xứ Sở Thần Tiên)', 'Mowgli (Cậu Bé Rừng Xanh)', 'Zorro',
      // Thần thoại Hy Lạp
      'Thần Poseidon', 'Thần Hades', 'Nữ Thần Athena', 'Thần Vệ Nữ (Aphrodite)', 'Thần Tình Yêu Cupid', 'Medusa',
      'Achilles', 'Pandora'
    ],
    hard: [
      // Truyền thuyết & truyện kinh điển
      'Pháp Sư Merlin', "D'Artagnan (Ba Chàng Lính Ngự Lâm)", 'Bá Tước Monte Cristo',
      'Jean Valjean (Những Người Khốn Khổ)', 'Quasimodo (Thằng Gù Nhà Thờ Đức Bà)', 'Tom Sawyer',
      'Dorothy (Phù Thủy Xứ Oz)',
      // Thần thoại Hy Lạp
      'Odysseus', 'Prometheus'
    ]
  },
  WORLD_FAMOUS: {
    id: 'WORLD_FAMOUS',
    shortName: 'Danh Nhân Thế Giới',
    name: '🌍 Danh Nhân Thế Giới',
    easy: [
      'Pythagoras (Pi-ta-go)', 'Tần Thủy Hoàng', 'Isaac Newton', 'Thomas Edison', 'Albert Einstein', 'Steve Jobs',
      'Bill Gates', 'Mark Zuckerberg', 'Elon Musk'
    ],
    medium: [
      'Archimedes (Ác-si-mét)', 'Khổng Tử', 'Nữ Hoàng Cleopatra', 'Julius Caesar', 'Alexander Đại Đế',
      'Thành Cát Tư Hãn', 'Võ Tắc Thiên', 'Marco Polo', 'Christopher Columbus', 'Leonardo da Vinci',
      'William Shakespeare', 'Galileo Galilei', 'Mozart', 'Beethoven', 'Napoléon Bonaparte', 'George Washington',
      'Abraham Lincoln', 'Charles Darwin', 'Alfred Nobel', 'Nikola Tesla', 'Alexander Graham Bell',
      'Anh Em Nhà Wright', 'Marie Curie', 'Vincent van Gogh', 'Pablo Picasso', 'Walt Disney', 'Coco Chanel',
      'Mahatma Gandhi', 'Mẹ Teresa', 'Yuri Gagarin', 'Neil Armstrong', 'Nữ Hoàng Elizabeth II', 'Công Nương Diana',
      'Stephen Hawking', 'Jack Ma (Mã Vân)',
      // Triết gia, nhà thơ, vua chúa
      'Tôn Tử', 'Lý Bạch',
      // Nghệ sĩ & nhà văn
      'Victor Hugo', 'Hans Christian Andersen', 'Anh Em Nhà Grimm', 'Lỗ Tấn', 'Kim Dung (nhà văn)',
      // Doanh nhân
      'Ông Già KFC (Colonel Sanders)', 'Jeff Bezos'
    ],
    hard: [
      'Martin Luther King Jr.', 'Nelson Mandela', 'Warren Buffett', 'Jensen Huang',
      // Triết gia, nhà thơ, vua chúa
      'Socrates (Xô-crát)', 'Aristotle (A-ri-xtốt)', 'Pharaoh Tutankhamun', 'Hốt Tất Liệt', 'Pyotr Đại Đế',
      'Nữ Hoàng Victoria', 'Marie Antoinette',
      // Nghệ sĩ & nhà văn
      'Michelangelo', 'Claude Monet', 'Salvador Dalí', 'Bach', 'Chopin', 'Tchaikovsky', 'Alexandre Dumas',
      'Charles Dickens', 'Lev Tolstoy', 'Jules Verne', 'Mark Twain', 'Arthur Conan Doyle', 'O. Henry', 'Maxim Gorky',
      'Agatha Christie', 'Ernest Hemingway', 'Hayao Miyazaki',
      // Nhà khoa học, nhà phát minh, nhà thám hiểm
      'Nicolaus Copernicus', 'Ferdinand Magellan', 'James Watt', 'Louis Pasteur', 'Dmitri Mendeleev',
      'Florence Nightingale', 'Alexander Fleming', 'Robert Oppenheimer', 'Helen Keller',
      // Doanh nhân
      'Henry Ford', 'Lý Gia Thành'
    ]
  },
  ANIMALS: {
    id: 'ANIMALS',
    shortName: 'Động Vật',
    name: '🐾 Động Vật',
    easy: [
      // Vật nuôi
      'Con Mèo', 'Con Chó', 'Con Gà', 'Con Vịt', 'Con Ngỗng', 'Con Lợn', 'Con Bò', 'Con Trâu', 'Con Ngựa', 'Con Dê',
      'Con Cừu', 'Con Thỏ', 'Con Chuột',
      // Thú hoang
      'Con Voi', 'Hươu Cao Cổ', 'Ngựa Vằn', 'Sư Tử', 'Con Hổ', 'Con Khỉ', 'Gấu Trúc', 'Chuột Túi Kangaroo', 'Lạc Đà',
      // Dưới nước
      'Cá Heo', 'Cá Mập', 'Bạch Tuộc', 'Con Cua', 'Con Tôm',
      // Bò sát & lưỡng cư
      'Cá Sấu', 'Con Rắn', 'Con Rùa', 'Con Ếch',
      // Chim
      'Chim Cánh Cụt',
      // Côn trùng & loài nhỏ
      'Con Ong', 'Con Bướm', 'Con Kiến', 'Con Muỗi', 'Con Gián', 'Con Nhện',
      // Tiền sử & huyền thoại
      'Khủng Long', 'Con Rồng'
    ],
    medium: [
      // Vật nuôi
      'Con Lừa', 'Chuột Hamster',
      // Thú hoang
      'Con Nai', 'Tuần Lộc', 'Con Báo', 'Linh Cẩu', 'Khỉ Đột', 'Tinh Tinh', 'Đười Ươi', 'Gấu Bắc Cực', 'Gấu Koala',
      'Gấu Mèo', 'Hà Mã', 'Tê Giác', 'Chó Sói', 'Con Cáo', 'Con Sóc', 'Con Nhím', 'Con Dơi',
      'Chuột Lang Nước (Capybara)', 'Rái Cá',
      // Dưới nước
      'Hải Cẩu', 'Cá Voi Xanh', 'Cá Ngựa', 'Cá Hề', 'Cá Nóc', 'Cá Chép', 'Cá Vàng', 'Con Mực', 'Con Sứa', 'Sao Biển',
      // Bò sát & lưỡng cư
      'Tắc Kè Hoa', 'Thằn Lằn',
      // Chim
      'Đại Bàng', 'Cú Mèo', 'Con Vẹt', 'Con Công', 'Hồng Hạc', 'Thiên Nga', 'Con Cò', 'Đà Điểu', 'Chim Bồ Câu',
      'Chim Sẻ', 'Con Quạ',
      // Côn trùng & loài nhỏ
      'Chuồn Chuồn', 'Bọ Rùa', 'Đom Đóm', 'Châu Chấu', 'Ốc Sên', 'Bọ Cạp',
      // Tiền sử & huyền thoại
      'Kỳ Lân', 'Phượng Hoàng'
    ],
    hard: [
      // Thú hoang
      'Alpaca (Lạc Đà Không Bướu)', 'Chồn Hôi', 'Con Lười', 'Thú Mỏ Vịt',
      // Dưới nước
      'Hải Mã (Con Moóc)', 'Cá Đuối',
      // Bò sát & lưỡng cư
      'Rồng Komodo',
      // Chim
      'Bồ Nông', 'Chim Gõ Kiến', 'Chim Ruồi',
      // Côn trùng & loài nhỏ
      'Bọ Ngựa', 'Ve Sầu'
    ]
  }
};

// ==========================================
// MỨC ĐỘ
// ==========================================
// Chủ phòng chọn một hay nhiều mức; chỉ tên của các gói có sẵn ở mức đã chọn mới vào kho.
// Tên tự thêm và gói Google Sheet không chia mức nên luôn được dùng.
const DIFFICULTY_LEVELS = [
  { key: 'easy', name: 'Dễ', short: 'Dễ', emoji: '😀', hint: 'ai cũng biết' },
  { key: 'medium', name: 'Trung bình', short: 'TB', emoji: '🤔', hint: 'khá nổi tiếng' },
  { key: 'hard', name: 'Khó', short: 'Khó', emoji: '🔥', hint: 'phải rành mới biết' }
];

// Mức được chọn khi mới dùng lần đầu
const DEFAULT_DIFFICULTY_KEYS = ['easy', 'medium'];

// list = tên của cả ba mức, dễ trước khó sau. Các phần khác của game (ảnh, biểu tượng gói...) đọc list.
// Gói chưa chia mức (chỉ có list) giữ nguyên list và luôn được dùng; check-characters.js sẽ nhắc chia mức.
Object.values(PRESET_THEMES).forEach(theme => {
  if (DIFFICULTY_LEVELS.some(level => Array.isArray(theme[level.key]))) {
    theme.list = DIFFICULTY_LEVELS.flatMap(level => theme[level.key] || []);
  }
});

// Gói được chọn khi mới dùng lần đầu (giống gói "Showbiz" cũ: sao Việt + quốc tế)
const DEFAULT_PRESET_KEYS = ['SHOWBIZ', 'INTL_STARS', 'ASIAN_STARS'];

// ==========================================
// KHO CÂU HỎI GỢI Ý CHIẾN THUẬT
// ==========================================
const QUESTION_SUGGESTIONS = {
  GENDER_APPEARANCE: {
    name: '👤 Giới tính & Ngoại hình',
    list: [
      'Tôi có phải là nam không?',
      'Tôi có phải là nữ không?',
      'Tôi có đeo kính không?',
      'Tôi có tóc dài không?',
      'Tôi có râu không?',
      'Tôi có tóc màu sáng (vàng, bạch kim, đỏ...) không?'
    ]
  },
  NATURE_REALITY: {
    name: '🌍 Nguồn gốc & Bản chất',
    list: [
      'Tôi có phải là người thật không?',
      'Tôi có phải là nhân vật hư cấu/hoạt hình không?',
      'Tôi có còn sống không?',
      'Tôi có sống trước năm 1900 không?',
      'Tôi có phải là người Việt Nam không?',
      'Tôi có phải là người Châu Á không?',
      'Tôi có phải là người phương Tây/Âu Mỹ không?',
      'Tôi có xuất hiện trong truyện cổ tích hoặc sách giáo khoa không?'
    ]
  },
  PROFESSION_ROLE: {
    name: '💼 Nghề nghiệp & Vai trò',
    list: [
      'Tôi có phải là ca sĩ không?',
      'Tôi có phải là diễn viên không?',
      'Tôi có phải là vận động viên không?',
      'Tôi có phải là streamer hoặc YouTuber/Tiktoker không?',
      'Tôi có phải là nhân vật trong game không?',
      'Tôi có siêu năng lực/phép thuật không?',
      'Tôi có thuộc giới giải trí/Showbiz không?'
    ]
  },
  CHARACTER_TRAIT: {
    name: '✨ Đặc điểm nhận diện',
    list: [
      'Tôi là nhân vật chính diện (người tốt) phải không?',
      'Tôi có phải là động vật/thú cưng không?',
      'Tôi có câu nói/câu cửa miệng nổi tiếng nào không?',
      'Tôi có mang theo vũ khí hoặc trang bị đặc biệt không?'
    ]
  }
};

window.PRESET_THEMES = PRESET_THEMES;
window.DEFAULT_PRESET_KEYS = DEFAULT_PRESET_KEYS;
window.DIFFICULTY_LEVELS = DIFFICULTY_LEVELS;
window.DEFAULT_DIFFICULTY_KEYS = DEFAULT_DIFFICULTY_KEYS;
window.QUESTION_SUGGESTIONS = QUESTION_SUGGESTIONS;
