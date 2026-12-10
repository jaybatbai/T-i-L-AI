// ==========================================
// KHO NHÂN VẬT & GÓI CHỦ ĐỀ (PRESET THEMES)
// ==========================================
// Quy ước đặt tên:
//  - Dùng tên người Việt hay gọi; thêm (ngữ cảnh) khi tên dễ nhầm, vì khi trộn nhiều
//    gói, người chơi chỉ thấy tên chứ không biết nhân vật thuộc gói nào.
//  - Mỗi nhân vật chỉ nằm trong MỘT gói.
//  - Không đưa vào chính trị gia đương thời và nhân vật tôn giáo.
// Khi sửa danh sách, kiểm tra trùng lặp bằng: node scripts/check-characters.js
// Ảnh nhân vật nằm trong images.js (tự sinh). Sau khi thêm hoặc đổi tên nhân vật, chạy lại:
//   node scripts/build-images.js
const PRESET_THEMES = {
  SHOWBIZ: {
    id: 'SHOWBIZ',
    shortName: 'Sao Việt',
    name: '🌟 Sao Việt',
    list: [
      // Ca sĩ & rapper trẻ
      'Sơn Tùng M-TP', 'HIEUTHUHAI', 'Mono', 'Soobin Hoàng Sơn', 'Đen Vâu', 'Binz', 'Karik', 'JustaTee',
      'Rhymastic', 'Wowy', 'Andree Right Hand', 'B Ray', 'Suboi', 'tlinh', 'RPT MCK', 'Low G', 'Wren Evans',
      'Hòa Minzy', 'Đức Phúc', 'Erik', 'Rhyder', 'Isaac', 'Quang Hùng MasterD', 'Anh Tú Atus', 'Dương Domic',
      'Vũ. (ca sĩ)', 'Hà Anh Tuấn', 'Tóc Tiên', 'Đông Nhi', 'Bích Phương', 'Min', 'AMEE', 'Văn Mai Hương',
      'Tăng Duy Tân', 'Phan Mạnh Quỳnh', 'Jack - J97', 'Vũ Cát Tường', 'Trúc Nhân', 'Hương Tràm', 'Bảo Anh',
      'Miu Lê', 'Phương Mỹ Chi', 'Hoàng Thùy Linh', 'Noo Phước Thịnh', 'Chi Pu', 'Ngô Kiến Huy',
      'Thùy Chi', 'Bùi Anh Tuấn', 'Khởi My', 'Bảo Thy', 'Minh Hằng', 'Hồ Quang Hiếu', 'Khắc Việt', 'Hoài Lâm',
      // Ca sĩ gạo cội
      'Mỹ Tâm', 'Đàm Vĩnh Hưng', 'Hồ Ngọc Hà', 'Lam Trường', 'Đan Trường', 'Bằng Kiều', 'Tuấn Hưng',
      'Thanh Lam', 'Hồng Nhung', 'Mỹ Linh', 'Phương Thanh', 'Lệ Quyên', 'Cẩm Ly', 'Quang Lê', 'Ngọc Sơn',
      'Tùng Dương', 'Thu Minh', 'Như Quỳnh', 'Khánh Ly', 'Trịnh Công Sơn', 'Phi Nhung', 'Quang Linh',
      'Mạnh Quỳnh', 'Hồ Quỳnh Hương', 'Uyên Linh',
      // Danh hài, diễn viên, MC
      'Trấn Thành', 'Trường Giang', 'Hoài Linh', 'Việt Hương', 'Chí Tài', 'Thu Trang', 'Tiến Luật', 'Diệu Nhi',
      'Lê Dương Bảo Lâm', 'Ninh Dương Lan Ngọc', 'Hari Won', 'Xuân Bắc', 'Tự Long', 'Công Lý', 'Quang Thắng',
      'Vân Dung', 'Chí Trung', 'Kiều Minh Tuấn', 'Huỳnh Lập', 'Kaity Nguyễn', 'Thái Hòa', 'Tuấn Trần', 'Lý Hải',
      'Ngô Thanh Vân', 'Hồng Đào', 'Lại Văn Sâm', 'Thành Lộc', 'Hữu Châu', 'Hồng Vân', 'Mạc Văn Khoa',
      'Lâm Vỹ Dạ', 'Nhã Phương', 'Quyền Linh',
      // Hoa hậu & người mẫu
      'Thùy Tiên', "H'Hen Niê", 'Phạm Hương', 'Hương Giang', 'Đỗ Mỹ Linh', 'Thanh Hằng', 'Tiểu Vy', 'Kỳ Duyên (hoa hậu)',
      'Mai Phương Thúy', 'Lan Khuê', 'Minh Tú', 'Ngọc Trinh'
    ]
  },
  INTL_STARS: {
    id: 'INTL_STARS',
    shortName: 'Sao Âu Mỹ',
    name: '🌎 Sao Âu Mỹ',
    list: [
      // Ca sĩ & DJ
      'Taylor Swift', 'Justin Bieber', 'Michael Jackson', 'Bruno Mars', 'Lady Gaga', 'Billie Eilish', 'Ed Sheeran',
      'Rihanna', 'Beyoncé', 'Ariana Grande', 'Selena Gomez', 'Katy Perry', 'Adele', 'Eminem', 'Snoop Dogg',
      'Drake', 'The Weeknd', 'Shakira', 'Dua Lipa', 'Olivia Rodrigo', 'Sabrina Carpenter', 'Charlie Puth',
      'Shawn Mendes', 'Harry Styles', 'Mariah Carey', 'Whitney Houston', 'Madonna', 'Britney Spears',
      'Céline Dion', 'Elvis Presley', 'Freddie Mercury', 'John Lennon', 'Alan Walker', 'Marshmello', 'Avicii',
      'Elton John', 'Stevie Wonder', 'Bob Marley', 'Jennifer Lopez', 'Pitbull', 'Luis Fonsi', 'Nicki Minaj',
      'Cardi B', 'Post Malone', 'Miley Cyrus', 'Avril Lavigne', 'Sia', 'Camila Cabello', 'Lana Del Rey',
      'Kendrick Lamar', 'Doja Cat', 'Chris Martin (Coldplay)', 'Adam Levine (Maroon 5)', 'David Guetta',
      // Diễn viên & người nổi tiếng
      'Leonardo DiCaprio', 'Tom Cruise', 'Johnny Depp', 'Brad Pitt', 'Robert Downey Jr.', 'Dwayne Johnson (The Rock)',
      'Will Smith', 'Tom Holland', 'Angelina Jolie', 'Scarlett Johansson', 'Margot Robbie', 'Zendaya',
      'Timothée Chalamet', 'Chris Hemsworth', 'Ryan Reynolds', 'Hugh Jackman', 'Vin Diesel', 'Jason Statham',
      'Morgan Freeman', 'Arnold Schwarzenegger', 'Sylvester Stallone', 'Jim Carrey', 'Marilyn Monroe',
      'Charlie Chaplin (Vua Hề Sác-lô)', 'Kim Kardashian', 'Gordon Ramsay',
      'Tom Hanks', 'Denzel Washington', 'Al Pacino', 'Samuel L. Jackson', 'Nicolas Cage', 'Bruce Willis',
      'Christian Bale', 'Jack Black', 'Audrey Hepburn', 'Julia Roberts', 'Natalie Portman', 'Anne Hathaway',
      'Emma Watson', 'Daniel Radcliffe', 'Chris Evans', 'Mark Ruffalo', 'Chris Pratt', 'Benedict Cumberbatch',
      'Gal Gadot', 'Henry Cavill', 'Jason Momoa', 'Robert Pattinson', 'Jennifer Lawrence', 'Emma Stone',
      'Cillian Murphy', 'Pedro Pascal', 'Millie Bobby Brown', 'Jenna Ortega', 'Oprah Winfrey'
    ]
  },
  ASIAN_STARS: {
    id: 'ASIAN_STARS',
    shortName: 'Sao Châu Á',
    name: '🌸 Sao Hàn, Hoa, Thái',
    list: [
      // K-pop
      'G-Dragon', 'Lisa (BLACKPINK)', 'Jennie (BLACKPINK)', 'Rosé (BLACKPINK)', 'Jisoo (BLACKPINK)',
      'Jungkook (BTS)', 'V (BTS)', 'Jimin (BTS)', 'Jin (BTS)', 'IU', 'PSY', 'Taeyeon (SNSD)', 'Yoona (SNSD)',
      'Jang Wonyoung (IVE)', 'Karina (aespa)', 'Hanni (NewJeans)', 'Jackson Wang', 'Cha Eun-woo', 'Bi Rain',
      'RM (BTS)', 'Suga (BTS)', 'J-Hope (BTS)', 'Taeyang (BIGBANG)', 'T.O.P (BIGBANG)', 'Baekhyun (EXO)',
      'Sehun (EXO)', 'Irene (Red Velvet)', 'Tzuyu (TWICE)', 'Sana (TWICE)', 'Suzy', 'HyunA', 'BoA',
      // Diễn viên Hàn
      'Lee Min Ho', 'Song Joong-ki', 'Song Hye-kyo', 'Hyun Bin', 'Son Ye-jin', 'Jun Ji-hyun', 'Gong Yoo',
      'Park Seo-joon', 'Lee Jung-jae', 'Ma Dong-seok', 'Byeon Woo-seok', 'Kim Soo-hyun', 'Lee Jong-suk',
      'Ji Chang-wook', 'Park Bo-gum', 'Park Min-young', 'Kim Go-eun', 'Han So-hee', 'Kim Tae-hee',
      'Bae Yong-joon', 'Jang Dong-gun', 'Won Bin', 'Lee Byung-hun', 'Jung Ho-yeon',
      // Running Man
      'Yoo Jae-suk', 'Lee Kwang-soo', 'Song Ji-hyo', 'Kim Jong-kook', 'Haha (Running Man)',
      // Sao Hoa ngữ
      'Thành Long (Jackie Chan)', 'Châu Tinh Trì', 'Lý Tiểu Long', 'Lý Liên Kiệt', 'Chân Tử Đan',
      'Châu Nhuận Phát', 'Lưu Đức Hoa', 'Lương Triều Vỹ', 'Trương Quốc Vinh', 'Trương Học Hữu',
      'Châu Kiệt Luân', 'Đặng Tử Kỳ', 'Lưu Diệc Phi', 'Dương Mịch', 'Triệu Lệ Dĩnh', 'Địch Lệ Nhiệt Ba',
      'Tiêu Chiến', 'Vương Nhất Bác', 'Phạm Băng Băng', 'Củng Lợi', 'Triệu Vy', 'Lâm Tâm Như', 'Hồ Ca',
      'Lê Minh (Leon Lai)', 'Quách Phú Thành', 'Cổ Thiên Lạc', 'Trịnh Y Kiện', 'Tạ Đình Phong', 'Huỳnh Hiểu Minh',
      'Chương Tử Di', 'Trương Mạn Ngọc', 'Thư Kỳ', 'Lâm Chí Linh', 'Lâm Thanh Hà', 'Ngô Kinh',
      'Dương Tử (diễn viên)', 'Triệu Lộ Tư', 'Angelababy', 'Lộc Hàm', 'Vương Tuấn Khải', 'Dịch Dương Thiên Tỉ',
      // Sao Thái
      'Mario Maurer', 'Tony Jaa', 'Baifern Pimchanok', 'Bright Vachirawit'
    ]
  },
  STREAMER: {
    id: 'STREAMER',
    shortName: 'Streamer/Creator',
    name: '🎮 Streamer & Creator',
    list: [
      // Chỉ giữ những người đa số người chơi nhận ra, kể cả người không xem stream.
      // Việt Nam
      'Độ Mixi', 'PewPew', 'Cris Devil Gamer', 'Xemesis', 'MisThy', 'Linh Ngọc Đàm', 'Thầy Giáo Ba', 'ViruSs',
      'NTN Vlogs', 'Khoai Lang Thang', 'Chloe Nguyễn', 'Bà Tân Vlog', 'Duy Thẩm', 'Lê Bống',
      // Quốc tế
      'MrBeast', 'IShowSpeed', 'Khaby Lame', 'PewDiePie', 'Logan Paul', 'Jake Paul', 'Zach King', 'Bella Poarch'
    ]
  },
  MEME: {
    id: 'MEME',
    shortName: 'Internet Meme',
    name: '🐸 Internet Meme',
    list: [
      'Pepe The Frog', 'Doge (Chó Shiba)', 'Cheems', 'GigaChad', 'Wojak', 'Trollface', 'Stonks (Meme Man)',
      'Nyan Cat', 'Grumpy Cat (Mèo Quạu)', 'Smudge The Cat (Mèo Bàn Ăn)', 'Mèo Lắc Đầu (Cat Vibing)',
      'Mèo Chuối (Banana Cat)', 'Big Floppa', 'Bongo Cat', 'Hasbulla', 'Rick Astley (Rickroll)', 'Salt Bae',
      'Sad Keanu', 'Side-Eye Chloe (Bé Gái Liếc Mắt)', 'Hide The Pain Harold (Ông Chú Cười Gượng)',
      'Success Kid (Em Bé Nắm Tay)', 'Disaster Girl (Bé Gái Cười Bên Đám Cháy)',
      'This Is Fine (Chó Ngồi Trong Phòng Cháy)', 'Distracted Boyfriend (Bạn Trai Ngoái Nhìn)',
      'Coffin Dance (Đội Khiêng Quan Tài)', 'Chill Guy', 'Moo Deng (Hà Mã Lùn)', 'Pedro (Gấu Mèo Xoay)',
      'Skibidi Toilet', 'Tung Tung Tung Sahur', 'Tralalero Tralala', 'Ballerina Cappuccina',
      'Ếch Kermit', 'Thỏ Bảy Màu', 'Baby Shark'
    ]
  },
  GAME: {
    id: 'GAME',
    shortName: 'Nhân Vật Game',
    name: '🕹️ Nhân Vật Game',
    list: [
      'Mario', 'Luigi', 'Công Chúa Peach', 'Bowser', 'Yoshi', 'Donkey Kong', 'Sonic', 'Pac-Man', 'Kirby',
      'Link (Zelda)', 'Steve (Minecraft)', 'Creeper (Minecraft)', 'Kratos (God of War)', 'Lara Croft (Tomb Raider)',
      'Ryu (Street Fighter)', 'Chun-Li (Street Fighter)', 'Sub-Zero (Mortal Kombat)', 'Scorpion (Mortal Kombat)',
      'Chim Đỏ (Angry Birds)', 'Kẻ Mạo Danh (Among Us)', 'Flappy Bird', 'CJ (GTA San Andreas)',
      'Paimon (Genshin Impact)',
      'Yasuo (LMHT)', 'Teemo (LMHT)', 'Lee Sin (LMHT)', 'Ahri (LMHT)', 'Jinx (LMHT)', 'Zed (LMHT)',
      'Garen (LMHT)', 'Thresh (LMHT)',
      'Valhein (Liên Quân)', 'Violet (Liên Quân)', 'Butterfly (Liên Quân)', 'Nakroth (Liên Quân)',
      'Murad (Liên Quân)', 'Florentino (Liên Quân)', 'Krixi (Liên Quân)', 'Zuka (Liên Quân)'
    ]
  },
  CARTOON: {
    id: 'CARTOON',
    shortName: 'Hoạt Hình Âu Mỹ',
    name: '🏰 Hoạt Hình Âu Mỹ',
    list: [
      // Disney
      'Mickey Mouse', 'Minnie Mouse', 'Donald Duck', 'Goofy', 'Pluto',
      'Bạch Tuyết', 'Lọ Lem (Cinderella)', 'Ariel (Nàng Tiên Cá)', 'Belle (Người Đẹp Và Quái Vật)',
      'Quái Vật (Người Đẹp Và Quái Vật)', 'Aladdin', 'Công Chúa Jasmine (Aladdin)', 'Thần Đèn Genie (Aladdin)',
      'Mulan', 'Rapunzel (Công Chúa Tóc Mây)', 'Elsa (Nữ Hoàng Băng Giá)', 'Anna (Nữ Hoàng Băng Giá)',
      'Olaf (Nữ Hoàng Băng Giá)', 'Moana', 'Maui (Moana)', 'Mirabel (Encanto)',
      'Simba (Vua Sư Tử)', 'Mufasa (Vua Sư Tử)', 'Scar (Vua Sư Tử)', 'Timon (Vua Sư Tử)', 'Pumbaa (Vua Sư Tử)',
      'Pinocchio', 'Peter Pan', 'Thuyền Trưởng Hook (Peter Pan)', 'Tinker Bell', 'Dumbo', 'Bambi', 'Tarzan',
      'Hercules', 'Gấu Pooh (Winnie the Pooh)', 'Stitch (Lilo & Stitch)', 'Baymax (Big Hero 6)',
      'Judy Hopps (Zootopia)', 'Nick Wilde (Zootopia)', 'Con Lười Flash (Zootopia)', 'Ralph (Ráp-phờ Đập Phá)',
      // Pixar
      'Woody (Toy Story)', 'Buzz Lightyear', 'Jessie (Toy Story)', 'Nemo (Đi Tìm Nemo)', 'Dory (Đi Tìm Nemo)',
      'Mike Wazowski (Công Ty Quái Vật)', 'Sulley (Công Ty Quái Vật)', 'Lightning McQueen (Cars)',
      'Wall-E (Robot Biết Yêu)', 'Remy (Chú Chuột Đầu Bếp)', 'Mr. Incredible (Gia Đình Siêu Nhân)',
      'Ông Carl (Vút Bay)', 'Joy - Vui Vẻ (Những Mảnh Ghép Cảm Xúc)', 'Lo Âu (Những Mảnh Ghép Cảm Xúc 2)',
      'Miguel (Coco)', 'Merida (Công Chúa Tóc Xù)', 'Luca',
      // DreamWorks, Illumination & hãng khác
      'Shrek (Chàng Chằn Tinh)', 'Công Chúa Fiona (Shrek)', 'Lừa Donkey (Shrek)', 'Mèo Đi Hia (Puss in Boots)',
      'Po (Kung Fu Panda)', 'Sư Phụ Shifu (Kung Fu Panda)', 'Hiccup (Bí Kíp Luyện Rồng)',
      'Răng Sún (Bí Kíp Luyện Rồng)', 'Alex (Madagascar)', 'Vua Julien (Madagascar)',
      'Chim Cánh Cụt Skipper (Madagascar)', 'Nhóc Trùm (Boss Baby)', 'Gru (Kẻ Trộm Mặt Trăng)',
      'Minion (Kẻ Trộm Mặt Trăng)', 'Sid (Kỷ Băng Hà)', 'Sóc Scrat (Kỷ Băng Hà)', 'Voi Ma Mút Manny (Kỷ Băng Hà)',
      // Phim hoạt hình truyền hình
      'Tom (Tom & Jerry)', 'Jerry (Tom & Jerry)', 'SpongeBob', 'Patrick Star (SpongeBob)',
      'Squidward (SpongeBob)', 'Mr. Krabs (SpongeBob)', 'Plankton (SpongeBob)', 'Bugs Bunny', 'Tweety',
      'Scooby-Doo', 'Popeye', 'Báo Hồng (Pink Panther)', 'Garfield', 'Snoopy', 'Homer Simpson', 'Bart Simpson',
      'Peppa Pig', 'Masha (Masha Và Bạn Gấu)', 'Pororo', 'Chú Cừu Shaun', 'Ben 10', 'Dora (Dora the Explorer)',
      'Larva (Ấu Trùng Tinh Nghịch)'
    ]
  },
  ANIME: {
    id: 'ANIME',
    shortName: 'Anime/Manga',
    name: '⚔️ Anime & Manga',
    list: [
      // Doraemon & Conan
      'Doraemon', 'Nobita', 'Shizuka', 'Chaien', 'Suneo', 'Dekisugi (Doraemon)', 'Dorami (Doraemon)',
      'Conan', 'Ran Mori', 'Kaito Kid', 'Ai Haibara (Conan)', 'Kogoro Mori (Conan)', 'Heiji Hattori (Conan)',
      'Gin (Conan)',
      // Dragon Ball
      'Son Goku', 'Vegeta', 'Gohan (Dragon Ball)', 'Piccolo (Dragon Ball)', 'Frieza (Dragon Ball)',
      'Bulma (Dragon Ball)', 'Krillin (Dragon Ball)', 'Majin Buu (Dragon Ball)', 'Quy Lão Kame (Dragon Ball)',
      // Naruto
      'Naruto', 'Sasuke', 'Kakashi', 'Sakura (Naruto)', 'Hinata (Naruto)', 'Itachi (Naruto)', 'Jiraiya (Naruto)',
      'Gaara (Naruto)', 'Madara (Naruto)', 'Orochimaru (Naruto)',
      // One Piece
      'Luffy', 'Zoro', 'Sanji', 'Chopper', 'Nami (One Piece)', 'Usopp (One Piece)', 'Nico Robin (One Piece)',
      'Brook (One Piece)', 'Portgas D. Ace (One Piece)', 'Shanks Tóc Đỏ (One Piece)', 'Râu Trắng (One Piece)',
      'Trafalgar Law (One Piece)', 'Boa Hancock (One Piece)', 'Buggy (One Piece)',
      // Pokémon
      'Pikachu', 'Ash Ketchum (Pokémon)', 'Charizard (Pokémon)', 'Mewtwo (Pokémon)', 'Snorlax (Pokémon)',
      'Meowth (Pokémon)',
      // Anime mới
      'Tanjiro', 'Nezuko', 'Zenitsu (Thanh Gươm Diệt Quỷ)', 'Inosuke (Thanh Gươm Diệt Quỷ)',
      'Rengoku (Thanh Gươm Diệt Quỷ)', 'Muzan (Thanh Gươm Diệt Quỷ)', 'Gojo Satoru',
      'Itadori Yuji (Chú Thuật Hồi Chiến)', 'Sukuna (Chú Thuật Hồi Chiến)', 'Eren Yeager', 'Levi Ackerman',
      'Mikasa (Đại Chiến Titan)', 'Armin (Đại Chiến Titan)', 'L (Death Note)', 'Light Yagami (Death Note)',
      'Ryuk (Death Note)', 'Saitama', 'Genos (One Punch Man)', 'Anya (Spy x Family)', 'Loid Forger (Spy x Family)',
      'Yor Forger (Spy x Family)', 'Denji (Chainsaw Man)', 'Power (Chainsaw Man)', 'Makima (Chainsaw Man)',
      'Gon (Hunter x Hunter)', 'Killua (Hunter x Hunter)', 'Ichigo (Bleach)', 'Natsu (Fairy Tail)',
      'Deku (Học Viện Anh Hùng)', 'All Might (Học Viện Anh Hùng)', 'Edward Elric (Cang Giả Kim Thuật Sư)',
      'Kirito (Sword Art Online)', 'Frieren',
      // Kinh điển tuổi thơ
      'Inuyasha', 'Yugi (Yu-Gi-Oh!)', 'Tsubasa (Giấc Mơ Sân Cỏ)', 'Shin - Cậu Bé Bút Chì', 'Nhóc Maruko',
      'Hamtaro', 'Sailor Moon (Thủy Thủ Mặt Trăng)', 'Sakura (Thủ Lĩnh Thẻ Bài)', 'Totoro',
      'Vô Diện (Vùng Đất Linh Hồn)', 'Chihiro (Vùng Đất Linh Hồn)', 'Astro Boy (Tetsuwan Atom)'
    ]
  },
  HEROES: {
    id: 'HEROES',
    shortName: 'Siêu Anh Hùng',
    name: '🦸 Siêu Anh Hùng',
    list: [
      // Marvel
      'Spider-Man', 'Iron Man', 'Captain America', 'Thor', 'Hulk', 'Black Widow', 'Doctor Strange', 'Black Panther',
      'Ant-Man', 'Scarlet Witch', 'Hawkeye', 'Captain Marvel', 'Star-Lord', 'Groot', 'Gấu Mèo Rocket',
      'Nick Fury', 'Shang-Chi', 'Deadpool', 'Wolverine', 'Magneto', 'Giáo Sư X', 'Ghost Rider',
      'Thanos', 'Loki', 'Venom', 'Ultron', 'Green Goblin', 'Doctor Octopus', 'Doctor Doom',
      // DC
      'Batman', 'Superman', 'Wonder Woman', 'The Flash', 'Aquaman', 'Robin', 'Green Lantern', 'Shazam',
      'Joker', 'Harley Quinn', 'Catwoman', 'Lex Luthor', 'Bane',
      // Siêu nhân Nhật Bản
      'Ultraman', 'Kamen Rider (Hiệp Sĩ Mặt Nạ)', 'Siêu Nhân Gao'
    ]
  },
  MOVIES: {
    id: 'MOVIES',
    shortName: 'Phim & Series',
    name: '🎬 Phim & Series',
    list: [
      'Harry Potter', 'Hermione Granger', 'Ron Weasley', 'Chúa Tể Voldemort', 'Cụ Dumbledore', 'Giáo Sư Snape',
      'Bác Hagrid', 'Thuyền Trưởng Jack Sparrow', 'James Bond (Điệp Viên 007)', 'Darth Vader', 'Yoda',
      'Luke Skywalker', 'Pháp Sư Gandalf', 'Frodo (Chúa Tể Những Chiếc Nhẫn)', 'Gollum', 'Legolas',
      'Sherlock Holmes', 'Mr. Bean', 'Forrest Gump', 'Kẻ Hủy Diệt (Terminator)', 'Rocky Balboa', 'John Wick',
      'Neo (Ma Trận)', 'Jack (Titanic)', 'Rose (Titanic)', 'Godzilla', 'King Kong', 'Optimus Prime (Transformers)',
      'Bumblebee (Transformers)', 'Barbie', 'Ken (Barbie)', 'Wednesday Addams', 'Indiana Jones',
      'Ethan Hunt (Nhiệm Vụ Bất Khả Thi)', 'Dom Toretto (Fast & Furious)', 'Willy Wonka',
      'Edward Cullen (Chạng Vạng)', 'Katniss Everdeen (Đấu Trường Sinh Tử)', 'Jon Snow (Trò Chơi Vương Quyền)',
      'Eleven (Cậu Bé Mất Tích)', 'Người Chơi 456 (Trò Chơi Con Mực)', 'Búp Bê Younghee (Trò Chơi Con Mực)',
      'Giáo Sư (Phi Vụ Triệu Đô)', 'Walter White (Tập Làm Người Xấu)', 'Vito Corleone (Bố Già)',
      'Gã Hề Pennywise (It)', 'Búp Bê Annabelle', 'Ác Quỷ Ma Sơ Valak', 'Sadako (Vòng Tròn Định Mệnh)',
      'Chucky (Ma Búp Bê)', 'Bá Tước Dracula', 'Gấu Paddington'
    ]
  },
  WUXIA: {
    id: 'WUXIA',
    shortName: 'Kiếm Hiệp Cổ Trang',
    name: '🏯 Kiếm Hiệp Cổ Trang',
    list: [
      // Tây Du Ký & thần thoại
      'Tôn Ngộ Không', 'Trư Bát Giới', 'Đường Tăng', 'Sa Tăng', 'Bạch Cốt Tinh', 'Ngưu Ma Vương',
      'Thiết Phiến Công Chúa', 'Hồng Hài Nhi', 'Na Tra', 'Bạch Nương Tử (Bạch Xà Truyện)', 'Tế Công',
      'Đát Kỷ (Phong Thần)',
      // Phim cổ trang
      'Bao Công (Bao Thanh Thiên)', 'Triển Chiêu (Bao Thanh Thiên)', 'Tiểu Yến Tử (Hoàn Châu Cách Cách)',
      'Hạ Tử Vy (Hoàn Châu Cách Cách)', 'Dung Ma Ma (Hoàn Châu Cách Cách)', 'Vua Càn Long (Hoàn Châu Cách Cách)',
      'Tây Thi', 'Vương Chiêu Quân', 'Dương Quý Phi', 'Hạng Vũ',
      // Kim Dung
      'Quách Tĩnh', 'Hoàng Dung', 'Dương Quá', 'Tiểu Long Nữ', 'Lý Mạc Sầu', 'Âu Dương Phong', 'Hồng Thất Công',
      'Chu Bá Thông', 'Trương Vô Kỵ', 'Triệu Mẫn', 'Kiều Phong', 'Đoàn Dự', 'Hư Trúc', 'Vương Ngữ Yên',
      'Lệnh Hồ Xung', 'Nhạc Bất Quần', 'Đông Phương Bất Bại', 'Vi Tiểu Bảo',
      // Tam Quốc
      'Lưu Bị', 'Quan Vũ', 'Trương Phi', 'Tào Tháo', 'Gia Cát Lượng', 'Triệu Vân', 'Lữ Bố', 'Điêu Thuyền',
      'Chu Du', 'Tư Mã Ý', 'Tôn Quyền', 'Tôn Sách', 'Mã Siêu', 'Hoàng Trung', 'Đổng Trác', 'Hoa Đà',
      // Thủy Hử
      'Tống Giang (Thủy Hử)', 'Võ Tòng (Thủy Hử)', 'Lỗ Trí Thâm (Thủy Hử)', 'Lâm Xung (Thủy Hử)',
      'Phan Kim Liên (Thủy Hử)'
    ]
  },
  SPORTS: {
    id: 'SPORTS',
    shortName: 'Thể Thao',
    name: '⚽ Thể Thao',
    list: [
      // Việt Nam
      'Quang Hải', 'Công Phượng', 'Đoàn Văn Hậu', 'Tiến Linh', 'Văn Toàn', 'Hùng Dũng', 'Xuân Son',
      'Đặng Văn Lâm', 'Bùi Tiến Dũng (thủ môn)', 'Lê Công Vinh', 'Huỳnh Như', 'HLV Park Hang-seo',
      'HLV Kim Sang-sik', 'Ánh Viên', 'Hoàng Xuân Vinh', 'Lý Hoàng Nam', 'Nguyễn Thùy Linh (cầu lông)',
      'Lê Quang Liêm (cờ vua)', 'Nguyễn Thị Oanh (điền kinh)', 'Quế Ngọc Hải', 'Xuân Trường', 'Văn Quyết',
      'Hoàng Đức', 'Tuấn Hải', 'Đình Bắc', 'Filip Nguyễn', 'Lê Huỳnh Đức', 'Phạm Văn Quyến',
      'Nguyễn Tiến Minh (cầu lông)', 'Nguyễn Huy Hoàng (bơi)',
      // Bóng đá thế giới
      'Lionel Messi', 'Cristiano Ronaldo', 'Neymar', 'Kylian Mbappé', 'Erling Haaland', 'Son Heung-min',
      'Mohamed Salah', 'Lamine Yamal', 'Vinícius Júnior', 'Kevin De Bruyne', 'Luka Modrić', 'Robert Lewandowski',
      'Harry Kane', 'Zlatan Ibrahimović', 'David Beckham', 'Zinedine Zidane', 'Ronaldinho', 'Ronaldo Nazário (Rô Béo)',
      'Kaká', 'Pelé', 'Diego Maradona', 'Wayne Rooney', 'Steven Gerrard', 'Sergio Ramos', 'Gianluigi Buffon',
      'Pep Guardiola', 'José Mourinho', 'Sir Alex Ferguson', 'Jürgen Klopp',
      'Andrés Iniesta', 'Xavi', 'Thierry Henry', 'Didier Drogba', 'Gareth Bale', 'Karim Benzema',
      'Jude Bellingham', 'Bruno Fernandes', 'Virgil van Dijk', 'Manuel Neuer', 'Iker Casillas', 'Paolo Maldini',
      'Andrea Pirlo', 'Francesco Totti', 'Alessandro Del Piero', 'Roberto Baggio', 'Johan Cruyff',
      'Franz Beckenbauer', 'Eric Cantona', 'Frank Lampard', 'Fernando Torres', 'Luis Suárez', 'Antoine Griezmann',
      'Michael Owen', 'Luís Figo', 'Roberto Carlos', 'Andriy Shevchenko', 'Park Ji-sung', 'Chanathip Songkrasin',
      'Carlo Ancelotti', 'Arsène Wenger',
      // Môn khác
      'Michael Jordan', 'LeBron James', 'Kobe Bryant', 'Stephen Curry', "Shaquille O'Neal", 'Diêu Minh (Yao Ming)',
      'Roger Federer', 'Rafael Nadal', 'Novak Djokovic', 'Serena Williams', 'Carlos Alcaraz',
      'Muhammad Ali', 'Mike Tyson', 'Manny Pacquiao', 'Floyd Mayweather', 'Khabib Nurmagomedov',
      'Usain Bolt', 'Michael Phelps', 'Simone Biles', 'Lewis Hamilton', 'Michael Schumacher', 'Max Verstappen',
      'Valentino Rossi', 'Tiger Woods', 'Shohei Ohtani', 'Lâm Đan (cầu lông)', 'Lee Chong Wei (cầu lông)',
      'Faker (LMHT)', 'Kevin Durant', 'Luka Dončić', 'Victor Wembanyama', 'Magic Johnson', 'Maria Sharapova',
      'Andy Murray', 'Jannik Sinner', 'Naomi Osaka', 'Conor McGregor', 'Ayrton Senna', 'Marc Márquez',
      "Ronnie O'Sullivan", 'Magnus Carlsen', 'Kim Yuna', 'Yuzuru Hanyu', 'Viktor Axelsen', 'An Se-young'
    ]
  },
  HISTORY_VN: {
    id: 'HISTORY_VN',
    shortName: 'Lịch Sử Việt Nam',
    name: '📜 Lịch Sử Việt Nam',
    list: [
      'Vua Hùng', 'An Dương Vương', 'Hai Bà Trưng', 'Bà Triệu', 'Lý Nam Đế (Lý Bí)', 'Mai Hắc Đế', 'Phùng Hưng',
      'Khúc Thừa Dụ', 'Ngô Quyền', 'Đinh Bộ Lĩnh (Đinh Tiên Hoàng)', 'Dương Vân Nga', 'Lê Hoàn (Lê Đại Hành)',
      'Lý Công Uẩn (Lý Thái Tổ)', 'Lý Thường Kiệt', 'Ỷ Lan', 'Tô Hiến Thành', 'Lý Chiêu Hoàng', 'Trần Thủ Độ',
      'Trần Hưng Đạo', 'Trần Quang Khải', 'Trần Quốc Toản', 'Trần Bình Trọng', 'Yết Kiêu', 'Phạm Ngũ Lão',
      'Trần Nhân Tông', 'Huyền Trân Công Chúa', 'Mạc Đĩnh Chi', 'Chu Văn An', 'Tuệ Tĩnh', 'Hồ Quý Ly', 'Lê Lợi',
      'Lê Lai', 'Nguyễn Trãi', 'Lê Thánh Tông', 'Lương Thế Vinh', 'Nguyễn Bỉnh Khiêm (Trạng Trình)',
      'Nguyễn Hoàng (Chúa Tiên)', 'Đào Duy Từ', 'Nguyễn Hữu Cảnh', 'Quang Trung (Nguyễn Huệ)', 'Ngọc Hân Công Chúa',
      'Bùi Thị Xuân', 'Lê Quý Đôn', 'Hải Thượng Lãn Ông', 'Nguyễn Du', 'Hồ Xuân Hương', 'Bà Huyện Thanh Quan',
      'Gia Long (Nguyễn Ánh)', 'Lê Văn Duyệt', 'Vua Minh Mạng', 'Nguyễn Công Trứ', 'Cao Bá Quát', 'Vua Tự Đức',
      'Nguyễn Tri Phương', 'Hoàng Diệu', 'Nguyễn Đình Chiểu', 'Nguyễn Trung Trực', 'Trương Định',
      'Tôn Thất Thuyết', 'Vua Hàm Nghi', 'Phan Đình Phùng', 'Hoàng Hoa Thám (Đề Thám)', 'Nguyễn Khuyến',
      'Tú Xương', 'Vua Thành Thái', 'Vua Duy Tân', 'Vua Khải Định', 'Phan Bội Châu', 'Phan Châu Trinh',
      'Alexandre Yersin', 'Vua Bảo Đại', 'Nam Phương Hoàng Hậu'
    ]
  },
  FOLKLORE_VN: {
    id: 'FOLKLORE_VN',
    shortName: 'Truyện Dân Gian',
    name: '🐉 Truyện Dân Gian',
    list: [
      'Lạc Long Quân', 'Âu Cơ', 'Thánh Gióng', 'Sơn Tinh', 'Thủy Tinh', 'Mị Nương', 'Lang Liêu', 'Mai An Tiêm',
      'Chử Đồng Tử', 'Tiên Dung', 'Mị Châu', 'Trọng Thủy', 'Thần Kim Quy (Rùa Vàng)',
      'Tấm', 'Cám', 'Thạch Sanh', 'Lý Thông', 'Sọ Dừa', 'Chú Cuội', 'Chị Hằng', 'Từ Thức', 'Cóc (Cóc Kiện Trời)',
      'Ông Bụt', 'Ngọc Hoàng', 'Ông Táo', 'Thần Tài', 'Ông Địa', 'Trạng Quỳnh', 'Thằng Bờm', 'Thị Mầu', 'Thị Kính'
    ]
  },
  LITERATURE_VN: {
    id: 'LITERATURE_VN',
    shortName: 'Văn Học Việt Nam',
    name: '📚 Văn Học Việt Nam',
    list: [
      'Thúy Kiều', 'Thúy Vân', 'Kim Trọng', 'Từ Hải', 'Hoạn Thư', 'Tú Bà', 'Sở Khanh', 'Lục Vân Tiên',
      'Kiều Nguyệt Nga', 'Chí Phèo', 'Thị Nở', 'Bá Kiến', 'Lão Hạc', 'Xuân Tóc Đỏ', 'Chị Dậu (Tắt Đèn)',
      'Bé Hồng (Những Ngày Thơ Ấu)', 'Huấn Cao (Chữ Người Tử Tù)', 'Liên (Hai Đứa Trẻ)', 'Dế Mèn', 'Dế Choắt',
      'Mị (Vợ Chồng A Phủ)', 'A Phủ', 'Tràng (Vợ Nhặt)', 'Bà Cụ Tứ (Vợ Nhặt)', 'Tnú (Rừng Xà Nu)',
      'Ông Hai (Làng)', 'Anh Thanh Niên (Lặng Lẽ Sa Pa)', 'Bé Thu (Chiếc Lược Ngà)',
      'Phương Định (Những Ngôi Sao Xa Xôi)', 'Kiều Phương (Bức Tranh Của Em Gái Tôi)',
      'Trương Ba (Hồn Trương Ba, Da Hàng Thịt)', 'Ngạn (Mắt Biếc)', 'Hà Lan (Mắt Biếc)'
    ]
  },
  WORLD_TALES: {
    id: 'WORLD_TALES',
    shortName: 'Cổ Tích Thế Giới',
    name: '🧚 Cổ Tích & Thần Thoại',
    list: [
      // Truyện cổ tích (Grimm, Andersen, Nghìn Lẻ Một Đêm...). Bản Disney đã có ở gói Hoạt Hình.
      'Cô Bé Quàng Khăn Đỏ', 'Hansel Và Gretel', 'Công Chúa Ngủ Trong Rừng', 'Hoàng Tử Ếch', 'Jack (Cây Đậu Thần)',
      'Vịt Con Xấu Xí', 'Cô Bé Bán Diêm', 'Bà Chúa Tuyết', 'Nàng Công Chúa Và Hạt Đậu', 'Chú Lính Chì Dũng Cảm',
      'Ali Baba', 'Thủy Thủ Sinbad', 'Ông Già Noel',
      // Truyền thuyết & truyện kinh điển
      'Robin Hood', 'Vua Arthur', 'Pháp Sư Merlin', 'Romeo (Romeo Và Juliet)', 'Juliet (Romeo Và Juliet)',
      'Don Quixote (Đôn Ki-hô-tê)', 'Robinson Crusoe', 'Gulliver', "D'Artagnan (Ba Chàng Lính Ngự Lâm)",
      'Bá Tước Monte Cristo', 'Jean Valjean (Những Người Khốn Khổ)', 'Quasimodo (Thằng Gù Nhà Thờ Đức Bà)',
      'Quái Vật Frankenstein', 'Tom Sawyer', 'Alice (Xứ Sở Thần Tiên)', 'Dorothy (Phù Thủy Xứ Oz)',
      'Mowgli (Cậu Bé Rừng Xanh)', 'Zorro',
      // Thần thoại Hy Lạp
      'Thần Zeus', 'Thần Poseidon', 'Thần Hades', 'Nữ Thần Athena', 'Thần Vệ Nữ (Aphrodite)', 'Thần Tình Yêu Cupid',
      'Medusa', 'Achilles', 'Odysseus', 'Pandora', 'Prometheus'
    ]
  },
  WORLD_FAMOUS: {
    id: 'WORLD_FAMOUS',
    shortName: 'Danh Nhân Thế Giới',
    name: '🌍 Danh Nhân Thế Giới',
    list: [
      'Pythagoras (Pi-ta-go)', 'Archimedes (Ác-si-mét)', 'Khổng Tử', 'Tần Thủy Hoàng', 'Nữ Hoàng Cleopatra',
      'Julius Caesar', 'Alexander Đại Đế', 'Thành Cát Tư Hãn', 'Võ Tắc Thiên', 'Marco Polo', 'Christopher Columbus',
      'Leonardo da Vinci', 'William Shakespeare', 'Galileo Galilei', 'Isaac Newton', 'Mozart', 'Beethoven',
      'Napoléon Bonaparte', 'George Washington', 'Abraham Lincoln', 'Charles Darwin', 'Alfred Nobel',
      'Thomas Edison', 'Nikola Tesla', 'Alexander Graham Bell', 'Anh Em Nhà Wright', 'Marie Curie',
      'Albert Einstein', 'Vincent van Gogh', 'Pablo Picasso', 'Walt Disney', 'Coco Chanel', 'Mahatma Gandhi',
      'Mẹ Teresa', 'Martin Luther King Jr.', 'Nelson Mandela', 'Yuri Gagarin', 'Neil Armstrong',
      'Nữ Hoàng Elizabeth II', 'Công Nương Diana', 'Stephen Hawking', 'Steve Jobs', 'Bill Gates',
      'Warren Buffett', 'Jack Ma (Mã Vân)', 'Mark Zuckerberg', 'Elon Musk', 'Jensen Huang',
      // Triết gia, nhà thơ, vua chúa
      'Socrates (Xô-crát)', 'Aristotle (A-ri-xtốt)', 'Tôn Tử', 'Lý Bạch', 'Pharaoh Tutankhamun', 'Hốt Tất Liệt',
      'Pyotr Đại Đế', 'Nữ Hoàng Victoria', 'Marie Antoinette',
      // Nghệ sĩ & nhà văn
      'Michelangelo', 'Claude Monet', 'Salvador Dalí', 'Bach', 'Chopin', 'Tchaikovsky', 'Miguel de Cervantes',
      'Molière', 'Victor Hugo', 'Alexandre Dumas', 'Hans Christian Andersen', 'Anh Em Nhà Grimm', 'Charles Dickens',
      'Lev Tolstoy', 'Jules Verne', 'Mark Twain', 'Arthur Conan Doyle', 'O. Henry', 'Maxim Gorky', 'Lỗ Tấn',
      'Agatha Christie', 'Ernest Hemingway', 'Kim Dung (nhà văn)', 'Hayao Miyazaki',
      // Nhà khoa học, nhà phát minh, nhà thám hiểm
      'Johannes Gutenberg', 'Nicolaus Copernicus', 'Ferdinand Magellan', 'James Watt', 'Louis Pasteur',
      'Dmitri Mendeleev', 'Florence Nightingale', 'Alexander Fleming', 'Alan Turing', 'Robert Oppenheimer',
      'Helen Keller',
      // Doanh nhân
      'Henry Ford', 'Ông Già KFC (Colonel Sanders)', 'Lý Gia Thành', 'Jeff Bezos'
    ]
  },
  ANIMALS: {
    id: 'ANIMALS',
    shortName: 'Động Vật',
    name: '🐾 Động Vật',
    list: [
      // Vật nuôi
      'Con Mèo', 'Con Chó', 'Con Gà', 'Con Vịt', 'Con Ngỗng', 'Con Lợn', 'Con Bò', 'Con Trâu', 'Con Ngựa',
      'Con Lừa', 'Con Dê', 'Con Cừu', 'Con Thỏ', 'Con Chuột', 'Chuột Hamster',
      // Thú hoang
      'Con Voi', 'Hươu Cao Cổ', 'Ngựa Vằn', 'Con Nai', 'Tuần Lộc', 'Sư Tử', 'Con Hổ', 'Con Báo', 'Linh Cẩu',
      'Con Khỉ', 'Khỉ Đột', 'Tinh Tinh', 'Đười Ươi', 'Gấu Trúc', 'Gấu Bắc Cực', 'Gấu Koala', 'Gấu Mèo',
      'Chuột Túi Kangaroo', 'Lạc Đà', 'Alpaca (Lạc Đà Không Bướu)', 'Hà Mã', 'Tê Giác', 'Chó Sói', 'Con Cáo',
      'Chồn Hôi', 'Con Sóc', 'Con Nhím', 'Con Dơi', 'Con Lười', 'Thú Mỏ Vịt', 'Chuột Lang Nước (Capybara)',
      'Rái Cá',
      // Dưới nước
      'Hải Cẩu', 'Hải Mã (Con Moóc)', 'Cá Heo', 'Cá Mập', 'Cá Voi Xanh', 'Cá Đuối', 'Cá Ngựa', 'Cá Hề',
      'Cá Nóc', 'Cá Chép', 'Cá Vàng', 'Bạch Tuộc', 'Con Mực', 'Con Cua', 'Con Tôm', 'Con Sứa', 'Sao Biển',
      // Bò sát & lưỡng cư
      'Cá Sấu', 'Con Rắn', 'Con Rùa', 'Tắc Kè Hoa', 'Thằn Lằn', 'Rồng Komodo', 'Con Ếch',
      // Chim
      'Chim Cánh Cụt', 'Đại Bàng', 'Cú Mèo', 'Con Vẹt', 'Con Công', 'Hồng Hạc', 'Thiên Nga', 'Con Cò',
      'Bồ Nông', 'Đà Điểu', 'Chim Bồ Câu', 'Chim Sẻ', 'Con Quạ', 'Chim Gõ Kiến', 'Chim Ruồi',
      // Côn trùng & loài nhỏ
      'Con Ong', 'Con Bướm', 'Chuồn Chuồn', 'Bọ Rùa', 'Đom Đóm', 'Châu Chấu', 'Bọ Ngựa', 'Ve Sầu', 'Con Kiến',
      'Con Muỗi', 'Con Gián', 'Ốc Sên', 'Con Nhện', 'Bọ Cạp',
      // Tiền sử & huyền thoại
      'Khủng Long', 'Con Rồng', 'Kỳ Lân', 'Phượng Hoàng'
    ]
  }
};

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
window.QUESTION_SUGGESTIONS = QUESTION_SUGGESTIONS;
