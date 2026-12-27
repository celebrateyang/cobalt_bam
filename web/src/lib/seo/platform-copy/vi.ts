import type { PlatformCopySet } from './types';

const copy: PlatformCopySet = {
    wx: {
        h: 'Tải video từ bài viết WeChat',
        d: 'Lưu video trong bài viết WeChat công khai thành MP4. Dán link mp.weixin.qq.com rồi chọn đúng những video bạn cần.',
        l: 'Dán link bài viết WeChat, các video trong bài sẽ hiện thành danh sách để bạn chọn.',
        s: ['Mở bài viết trong WeChat, bấm ⋯ ở góc trên bên phải và chọn sao chép liên kết.', 'Dán link vào đây và chờ danh sách hiện ra.', 'Chọn video cần lưu rồi tải về dạng MP4.'],
        u: 'Dùng được với bài viết của tài khoản chính thức (mp.weixin.qq.com/s/…) và link chia sẻ từ WeChat Channels.',
        r: 'Mỗi video là một file MP4 riêng. Link từ Channels cho một video.',
        q: [
            ['Có cần tài khoản WeChat không?', 'Để tải thì không. Chỉ cần bài viết mở được trên trình duyệt mà không phải đăng nhập.'],
            ['Sao thiếu một video trong bài?', 'Chỉ nhận ra video nhúng ngay trong bài. Video đã bị tác giả xóa hoặc phải mở bằng ứng dụng khác sẽ không hiện.'],
        ],
        g: {
            t: 'Cách lưu video trong bài viết WeChat',
            d: 'Cách lấy đúng link bài viết WeChat, chọn giữa nhiều video và việc cần kiểm tra khi không thấy video.',
            p: [
                ['Sao chép link của bài viết', 'Menu ⋯ nằm ở góc trên bên phải. Link đúng bắt đầu bằng mp.weixin.qq.com/s. Ảnh chụp màn hình hay thẻ được chuyển tiếp thì không dùng được.'],
                ['Kiểm tra bài có công khai không', 'Mở link trong cửa sổ ẩn danh. Nếu video phát được ở đó thì cũng tải được.'],
            ],
        },
    },
    wb: {
        h: 'Tải video Weibo',
        d: 'Tải video công khai trên Weibo về MP4 từ link weibo.com, m.weibo.cn hoặc t.cn, lấy bản tốt nhất đang có.',
        l: 'Dán link bài đăng Weibo có video để lưu thành MP4. Link rút gọn t.cn cũng dùng được.',
        s: ['Mở bài đăng Weibo và sao chép link từ menu chia sẻ.', 'Dán vào đây. Link rút gọn sẽ tự dẫn về bài gốc.', 'Lưu file MP4.'],
        u: 'Bài đăng và trang video trên weibo.com, bản di động m.weibo.cn và link rút gọn t.cn.',
        r: 'Weibo thường có nhiều bản của cùng một video. Bản có độ phân giải hoặc bitrate cao hơn sẽ được chọn.',
        q: [
            ['Tôi không biết tiếng Trung, lấy link ở đâu?', 'Trên trình phát có dòng “复制视频地址”, nghĩa là “sao chép địa chỉ video”. Bạn cũng có thể copy địa chỉ trên thanh trình duyệt.'],
            ['Hôm qua link còn dùng được, hôm nay thì không.', 'Địa chỉ video của Weibo có thời hạn. Mở lại bài đăng và sao chép link mới.'],
        ],
        g: {
            t: 'Cách tải video từ Weibo',
            d: 'Chỗ lấy link video trên Weibo dù không đọc được tiếng Trung, và cách xử lý khi link hết hạn.',
            p: [
                ['Nút cần bấm', 'Trên máy tính, rê chuột vào video và bấm “复制视频地址”. Trên điện thoại, bấm chia sẻ rồi chọn biểu tượng mắt xích.'],
                ['Những link không dẫn tới video', 'Trang cá nhân, phần bình luận và kết quả tìm kiếm không cho biết bạn muốn video nào. Hãy mở bài đăng trước.'],
            ],
        },
    },
    tt: {
        h: 'Tải video Toutiao',
        d: 'Lưu video công khai trên Toutiao (今日头条), ứng dụng tin tức của Trung Quốc, thành MP4. Dùng link từ trình duyệt hoặc ứng dụng đều được.',
        l: 'Dán link video Toutiao, trang tin tức và video của Trung Quốc, rồi lưu thành MP4.',
        s: ['Mở video trên Toutiao và sao chép link.', 'Dán link vào đây.', 'Lưu file MP4.'],
        u: 'Trang chỉ có một video trên toutiao.com và m.toutiao.com. Trang chủ và trang tìm kiếm không dùng được.',
        r: 'File MP4 có tiếng, lấy bản tốt nhất mà Toutiao có. Nhiều video chỉ có một bản.',
        q: [
            ['Có cần tài khoản Toutiao không?', 'Không, miễn là video xem được trên trình duyệt mà không cần đăng nhập.'],
            ['Vì sao không tìm thấy video?', 'Có thể video đã bị xóa hoặc link là bài viết không có video. Hãy kiểm tra xem trang đó còn phát được không.'],
        ],
        g: {
            t: 'Cách tải video từ Toutiao',
            d: 'Sao chép link video Toutiao trên web hoặc ứng dụng rồi lưu về MP4.',
            p: [
                ['Mở video rồi mới copy', 'Trang chủ và các chuyên mục hiện nhiều video cùng lúc. Hãy mở đúng video, sau đó copy địa chỉ hoặc bấm chia sẻ trong ứng dụng.'],
                ['Chỉ có một mức chất lượng', 'Với Toutiao đây là chuyện thường, nhiều video chỉ được đăng ở một độ phân giải. Nếu có nhiều bản, bản tốt hơn sẽ được chọn.'],
            ],
        },
    },
    tk: {
        h: 'Tải video TikTok không logo',
        d: 'Tải video TikTok về MP4, không dính logo khi TikTok có bản sạch. Lưu được cả ảnh trong bài đăng dạng ảnh.',
        l: 'Dán link TikTok để tải video. Nếu có bản sạch, file sẽ không có logo chạy trên màn hình.',
        s: ['Trong TikTok, bấm Chia sẻ rồi Sao chép liên kết.', 'Dán link vào đây.', 'Lưu video. Nếu là bài ảnh, chọn những ảnh bạn muốn.'],
        u: 'Link video (/@tên/video/…), link rút gọn vm.tiktok.com và vt.tiktok.com, bài đăng dạng ảnh.',
        r: 'File MP4 có tiếng. Với bài ảnh, từng ảnh được lưu riêng.',
        q: [
            ['Logo có luôn biến mất không?', 'Logo do TikTok gắn sẽ không có nếu tồn tại bản sạch. Chữ hoặc logo người đăng tự chèn khi dựng video là một phần của hình nên vẫn còn.'],
            ['Tải video của tài khoản riêng tư được không?', 'Không. Chỉ tải được video ai cũng xem được mà không cần đăng nhập.'],
        ],
        g: {
            t: 'Cách tải video TikTok về điện thoại và máy tính',
            d: 'Copy link TikTok, lưu video và đưa vào thư viện ảnh trên iPhone hoặc Android.',
            p: [
                ['Đưa video vào thư viện ảnh', 'Trên Android, video thường nằm trong album Tải xuống. Trên iPhone, file nằm trong ứng dụng Tệp: mở video, bấm chia sẻ và chọn “Lưu video”.'],
                ['Dán link mà báo lỗi', 'Xem lại có phải bạn copy nhầm trang cá nhân không. Với link rút gọn cũ, hãy mở video và copy lại. Có video chỉ xem được ở một số nước.'],
            ],
        },
    },
    tkl: {
        h: 'Tải cả danh sách phát TikTok',
        d: 'Mở danh sách phát hoặc bộ sưu tập TikTok công khai, chọn video rồi tải về lần lượt.',
        l: 'Dán link danh sách phát công khai để xem các video bên trong và chọn cái cần tải, khỏi copy từng link.',
        s: ['Mở danh sách phát trong TikTok và sao chép link.', 'Dán vào đây để hiện các video.', 'Bỏ chọn những video không cần rồi bắt đầu tải.'],
        u: 'Danh sách phát công khai (/playlist/…) và bộ sưu tập được chia sẻ. Bạn cũng có thể dán nhiều link video, mỗi dòng một link.',
        r: 'Mỗi video thành một file riêng, đặt tên theo tiêu đề. Video nào lỗi thì tải lại riêng video đó.',
        q: [
            ['Tải hết video của một kênh được không?', 'Không thể bằng link trang cá nhân. Hãy dùng danh sách phát của kênh hoặc gom link từng video.'],
            ['Sao số video ít hơn TikTok báo?', 'Video đã xóa, riêng tư hoặc bị chặn theo vùng không hiện ra, dù TikTok vẫn tính vào tổng số.'],
        ],
        g: {
            t: 'Cách tải nhiều video TikTok cùng lúc',
            d: 'Hai cách lưu nhiều video TikTok: dùng link danh sách phát hoặc dán nhiều link một lần.',
            p: [
                ['Tìm danh sách phát của kênh', 'Danh sách phát nằm trên trang cá nhân, phía trên các video. Không phải kênh nào cũng có. Mở ra và copy link từ nút chia sẻ.'],
                ['Kênh không có danh sách phát', 'Gom link video vào ghi chú, mỗi dòng một link, rồi dán tất cả. Thử trước hai ba video để xem chất lượng.'],
            ],
        },
    },
    tka: {
        h: 'Tải nhạc TikTok',
        d: 'Chỉ lấy nhạc hoặc giọng nói trong video TikTok. Chọn chế độ âm thanh rồi dán link video.',
        l: 'Chuyển sang chế độ âm thanh, dán link TikTok và chỉ lưu phần tiếng.',
        s: ['Sao chép link video trong TikTok.', 'Chọn âm thanh trong phần cài đặt rồi dán link.', 'Lưu file âm thanh.'],
        u: 'Cần link của một video. Trang âm thanh (/music/…) không dùng được, hãy mở một video có dùng âm thanh đó.',
        r: 'File giữ nguyên định dạng TikTok cung cấp, thường là M4A hoặc MP3. Chuyển đổi về sau không làm tiếng hay hơn.',
        q: [
            ['Có lấy được cả bài hát không?', 'Không, chỉ lấy được đoạn nhạc trong video đó.'],
            ['Sao file không có tiếng?', 'TikTok tắt tiếng một số video vì bản quyền. Trong ứng dụng không nghe thấy thì file cũng không có.'],
        ],
        g: {
            t: 'Cách lấy âm thanh từ video TikTok',
            d: 'Phân biệt âm thanh gốc với bài hát, lưu tiếng của video và đặt làm nhạc chuông.',
            p: [
                ['Âm thanh gốc hay bài hát?', 'Nếu video ghi “âm thanh gốc”, file sẽ có cả giọng người đăng và tạp âm. Nếu dùng bài hát có sẵn, bạn nhận được đoạn đã dùng trong video.'],
                ['Đặt làm nhạc chuông', 'Android cho chọn file ngay trong cài đặt âm thanh. Với iPhone, cần mở bằng GarageBand rồi xuất thành nhạc chuông.'],
            ],
        },
    },
    dy: {
        h: 'Tải video Douyin không logo',
        d: 'Tải video Douyin (TikTok Trung Quốc) mà không cần cài ứng dụng. Dán link v.douyin.com và lưu MP4.',
        l: 'Dán link Douyin, tức TikTok bản Trung Quốc, để lưu video thành MP4. Không cần ứng dụng hay số điện thoại Trung Quốc.',
        s: ['Bấm chia sẻ trong Douyin và sao chép link. Đoạn chữ Trung đi kèm không ảnh hưởng gì.', 'Dán nguyên cả đoạn vào đây.', 'Lưu video dạng MP4.'],
        u: 'Link rút gọn v.douyin.com và trang video hoặc bài ảnh (/video/…, /note/…).',
        r: 'File MP4 không có logo Douyin nếu có bản đó. Phụ đề do người đăng chèn vẫn còn vì là một phần của hình.',
        q: [
            ['Dùng link TikTok ở đây được không?', 'Douyin và TikTok là hai nền tảng riêng. Với TikTok, hãy dùng trang dành cho TikTok.'],
            ['Ở Việt Nam có dùng được không?', 'Phần lớn là được. Một số video bị giới hạn vùng hoặc chỉ dành cho bạn bè thì không đọc được.'],
        ],
        g: {
            t: 'Cách tải video Douyin khi không biết tiếng Trung',
            d: 'Nên bấm nút nào trong Douyin và những trang nào copy về không dùng được.',
            p: [
                ['Bấm ở đâu', 'Mũi tên bên phải là nút chia sẻ. Chọn “复制链接” (sao chép liên kết). Trên máy tính, bấm vào video tới khi địa chỉ có /video/ và một dãy số.'],
                ['Địa chỉ không dùng được', 'Có chữ “search” hoặc “jingxuan” nghĩa là trang tìm kiếm hoặc đề xuất. Hãy mở video rồi copy lại.'],
            ],
        },
    },
    dya: {
        h: 'Tải nhạc từ video Douyin',
        d: 'Lấy nhạc nền hoặc giọng nói trong video Douyin thành file âm thanh, ngay trên trình duyệt.',
        l: 'Chọn chế độ âm thanh, dán link video Douyin và chỉ lưu phần tiếng.',
        s: ['Sao chép link video trong Douyin.', 'Bật chế độ âm thanh rồi dán link.', 'Lưu file, tên file theo tiêu đề video.'],
        u: 'Dùng cùng loại link như khi tải video: v.douyin.com, /video/… và /note/….',
        r: 'Toàn bộ tiếng của video. Nếu có người nói đè lên nhạc thì cả hai đều nằm trong file.',
        q: [
            ['Tách giọng nói khỏi nhạc được không?', 'Ở đây thì không. Âm thanh giữ nguyên như trong video.'],
            ['Dùng link bài hát trên Douyin được không?', 'Không. Hãy mở một video có dùng bài đó và copy link video.'],
        ],
        g: {
            t: 'Cách lưu nhạc trong video Douyin',
            d: 'Lấy tiếng của video Douyin và tìm tên bài hát đang phát.',
            p: [
                ['Tìm tên bài hát', 'Tên bài chạy cạnh đĩa nhạc xoay ở góc dưới bên phải. Nếu ghi “原声” thì đó là tiếng do người đăng tự thu, không phải bài hát đã phát hành.'],
                ['Chọn video không có người nói', 'Một bài thường xuất hiện trong rất nhiều video. Chọn video không ai nói đè lên, tiếng sẽ sạch hơn hẳn.'],
            ],
        },
    },
    dyl: {
        h: 'Tải trọn bộ video Douyin',
        d: 'Mở tuyển tập (合集) Douyin, chọn các tập cần xem và tải về cùng lúc dạng MP4.',
        l: 'Phim ngắn trên Douyin thường được gom thành tuyển tập. Dán link rồi chọn tập muốn lưu.',
        s: ['Sao chép link tuyển tập hoặc link một tập bất kỳ.', 'Dán vào đây và xem danh sách.', 'Chọn tập rồi bắt đầu tải.'],
        u: 'Link tuyển tập, hoặc link một video nằm trong tuyển tập nếu Douyin có trả về thông tin đó.',
        r: 'Mỗi tập một file MP4. Tập nào lỗi thì tải lại riêng tập đó.',
        q: [
            ['Có luôn đủ tất cả các tập không?', 'Bạn nhận được những tập Douyin đang hiển thị. Tập trả phí hoặc đã xóa sẽ không có.'],
            ['Chỉ tải vài tập được không?', 'Được, bỏ chọn các tập còn lại trước khi bắt đầu.'],
        ],
        g: {
            t: 'Cách tải trọn bộ phim ngắn trên Douyin',
            d: 'Nhận biết tuyển tập Douyin và lưu các tập theo đúng thứ tự.',
            p: [
                ['Nhận biết tuyển tập', 'Dưới video có dải chữ “合集” kèm số tập. Không có dải này thì đó là video lẻ.'],
                ['Giữ đúng thứ tự', 'File đặt tên theo tiêu đề video, đôi khi không có số tập. Phim dài thì tải từng nhóm nhỏ và đánh số luôn.'],
            ],
        },
    },
    bl: {
        h: 'Tải video Bilibili',
        d: 'Tải video Bilibili công khai bằng link BV, b23.tv hoặc bilibili.tv. Video nhiều phần có thể chọn phần cần lấy.',
        l: 'Dán link video Bilibili. Nếu video chia nhiều phần, bạn chọn phần muốn lưu.',
        s: ['Copy địa chỉ trang video hoặc link b23.tv từ ứng dụng.', 'Dán vào đây và chọn phần, nếu có nhiều phần.', 'Chọn chất lượng đang có rồi lưu.'],
        u: 'bilibili.com/video/BV…, link rút gọn b23.tv, bilibili.tv và video nhiều phần (?p=2).',
        r: 'Một file có cả hình lẫn tiếng. Bilibili lưu hai thứ này riêng nên chúng được ghép lại trước khi bạn tải.',
        q: [
            ['Sao không có 1080p hoặc 4K?', 'Một số mức chất lượng Bilibili chỉ dành cho người đã đăng nhập hoặc trả phí. Ở đây chỉ có những mức xem được không cần tài khoản.'],
            ['Bình luận chạy trên màn hình có được lưu không?', 'Không. Phần đó do trình phát phủ lên, không nằm trong video.'],
        ],
        g: {
            t: 'Cách tải video từ Bilibili',
            d: 'Phân biệt video lẻ, video nhiều phần và tuyển tập, cùng cách nhận ra video cần tài khoản.',
            p: [
                ['Nhiều phần và tuyển tập', 'Danh sách nằm bên phải trình phát. “视频选集” là các phần của cùng một video, “合集” là nhiều video được gom lại. Cả hai đều chọn được.'],
                ['Những gì không lưu được', 'Khóa học trả phí, anime cho hội viên và video bị khóa đều cần tài khoản. Mở thử trong cửa sổ ẩn danh là biết ngay.'],
            ],
        },
    },
    bll: {
        h: 'Tải tuyển tập và danh sách Bilibili',
        d: 'Tải nhiều phần, tuyển tập hoặc danh sách Bilibili công khai trong một lần. Dán link và chọn video.',
        l: 'Dán link tuyển tập, danh sách hoặc video nhiều phần, rồi chỉ tải những gì bạn chọn.',
        s: ['Copy link tuyển tập hoặc một video trong đó.', 'Dán vào đây để tải danh sách.', 'Chọn video và thêm vào hàng đợi.'],
        u: 'Video nhiều phần, tuyển tập (合集) và danh sách công khai của người dùng.',
        r: 'Mỗi phần chạy riêng và có tên riêng. Có thể tải lại một phần mà không đụng tới phần khác.',
        q: [
            ['Có phải tìm link của tuyển tập không?', 'Thường thì không. Link của một video trong tuyển tập là đủ.'],
            ['Mục yêu thích của tôi có dùng được không?', 'Chỉ khi thư mục để công khai và xem được mà không cần đăng nhập.'],
        ],
    },
    iq: {
        h: 'Tải video miễn phí từ iQIYI',
        d: 'Lưu video miễn phí trên iQIYI thành MP4, không kèm quảng cáo của trình phát. Không hỗ trợ nội dung VIP.',
        l: 'Dán trang video miễn phí của iQIYI để nhận một file MP4 không có quảng cáo chèn giữa.',
        s: ['Kiểm tra video xem được trọn vẹn khi chưa đăng nhập.', 'Copy địa chỉ iqiyi.com/v_….html hoặc trang phát trên iq.com rồi dán vào đây.', 'Chờ ghép file xong rồi lưu.'],
        u: 'Trang của một video cụ thể, có “v_” trong địa chỉ, hoặc trang phát trên iq.com.',
        r: 'File MP4 của chương trình. iQIYI gửi video thành nhiều đoạn nhỏ, chúng được nối lại mà không nén thêm.',
        q: [
            ['Tải phim VIP được không?', 'Không. Nội dung VIP, trả phí hoặc có bảo vệ DRM đều không lưu được.'],
            ['Báo video không có ở khu vực của tôi.', 'Nhiều phim trên iQIYI chỉ có bản quyền ở một số nước. Không xem được thì cũng không tải được.'],
        ],
        g: {
            t: 'Cách tải video từ iQIYI',
            d: 'Nhận biết video iQIYI miễn phí, nên copy trang nào và vì sao phải chờ.',
            p: [
                ['Miễn phí hay VIP?', 'Nhãn “VIP” nằm trên ảnh bìa. Nếu chỉ xem thử được vài phút thì phần còn lại đã được bảo vệ.'],
                ['Copy trang của tập phim', 'Trang giới thiệu phim gom tất cả các tập. Hãy bấm phát đúng tập rồi mới copy địa chỉ.'],
            ],
        },
    },
    hk: {
        h: 'Tải video Haokan (Baidu)',
        d: 'Tải video công khai trên Haokan, nền tảng video của Baidu. Dán link có vid và lưu MP4.',
        l: 'Haokan là nền tảng video ngắn của Baidu. Dán địa chỉ video để lưu thành MP4.',
        s: ['Mở video trên haokan.baidu.com.', 'Copy toàn bộ địa chỉ, gồm cả số vid, rồi dán vào đây.', 'Lưu file MP4.'],
        u: 'Địa chỉ dạng haokan.baidu.com/v?vid=…. Số vid cho biết đó là video nào.',
        r: 'File MP4 tốt nhất mà Haokan có cho video đó.',
        q: [
            ['Dùng link từ kết quả tìm kiếm Baidu được không?', 'Không. Hãy mở link rồi copy địa chỉ haokan.baidu.com.'],
            ['Có cần ứng dụng Haokan không?', 'Không, làm hết trên trình duyệt.'],
        ],
        g: {
            t: 'Cách tải video từ Haokan',
            d: 'Tìm số vid trong địa chỉ Haokan và lưu video Baidu thành MP4.',
            p: [
                ['Quan trọng là số vid', 'Trong haokan.baidu.com/v?vid=123…, dãy số đó chính là video. Nếu copy bị cắt mất thì không biết là video nào.'],
                ['Video đã biến mất', 'Kết quả tìm kiếm của Baidu vẫn giữ cả video đã gỡ. Trang mở được mà không phát thì hãy tìm bài đăng khác.'],
            ],
        },
    },
    ks: {
        h: 'Tải video Kuaishou',
        d: 'Tải video Kuaishou từ link v.kuaishou.com về MP4, không logo nếu có bản sạch.',
        l: 'Dán link chia sẻ của Kuaishou để lưu video thành MP4.',
        s: ['Bấm mũi tên chia sẻ trong Kuaishou và sao chép link.', 'Dán cả đoạn chữ vào đây.', 'Lưu MP4 hoặc chỉ lấy tiếng.'],
        u: 'Link v.kuaishou.com và trang kuaishou.com/short-video/….',
        r: 'File MP4 đặt tên theo tiêu đề video.',
        q: [
            ['Có dùng được với Kwai không?', 'Trang này dành cho Kuaishou. Ứng dụng quốc tế Kwai dùng địa chỉ khác và chưa được hỗ trợ.'],
            ['Dán nhiều link được không?', 'Được, mỗi dòng một link. Từng video sẽ tải riêng.'],
        ],
        g: {
            t: 'Cách tải video từ Kuaishou',
            d: 'Copy link Kuaishou trong menu tiếng Trung và lưu video về điện thoại.',
            p: [
                ['Menu chia sẻ', 'Tìm biểu tượng mắt xích có chữ “复制链接”. Một câu tiếng Trung sẽ được copy kèm, cứ dán hết, không cần xóa.'],
                ['Hiện trang đăng nhập', 'Có video chỉ xem được khi có tài khoản Kuaishou nên không đọc được từ bên ngoài.'],
            ],
        },
    },
    nv: {
        h: 'Tải video NAVER',
        d: 'Tải NAVER Shorts và clip công khai về MP4 bằng link naver.me hoặc clip.naver.com.',
        l: 'Dán link NAVER Shorts hoặc NAVER Clip để lưu video thành MP4.',
        s: ['Mở video trong NAVER và bấm chia sẻ (공유).', 'Copy URL rồi dán vào đây.', 'Chọn chất lượng nếu có nhiều mức rồi lưu.'],
        u: 'Link rút gọn naver.me, m.naver.com/shorts có mediaId và clip.naver.com.',
        r: 'File MP4 ở chất lượng tốt nhất NAVER cung cấp.',
        q: [
            ['Sao link NAVER Shorts không dùng được?', 'Nếu link kết thúc bằng /shorts thì đó là trang chủ. Link của video có mediaId hoặc bắt đầu bằng naver.me.'],
            ['Có tải được NAVER TV hay livestream không?', 'Không, trang này dành cho Shorts và clip.'],
        ],
        g: {
            t: 'Cách tải video từ NAVER',
            d: 'Tìm nút chia sẻ trong giao diện tiếng Hàn, copy link clip và lưu lại.',
            p: [
                ['Nút chia sẻ bằng tiếng Hàn', '“공유” là chia sẻ, “URL 복사” là sao chép URL. Bạn sẽ có link rút gọn naver.me.'],
                ['Clip nằm trong blog', 'Mở clip toàn màn hình trước rồi chia sẻ từ đó. Link bài blog không phải lúc nào cũng cho biết bạn cần clip nào.'],
            ],
        },
    },
    xhs: {
        h: 'Tải video và ảnh Xiaohongshu (RedNote)',
        d: 'Lưu video và cả bộ ảnh từ Xiaohongshu, còn gọi là Tiểu Hồng Thư hay RedNote. Dùng được link xhslink.com.',
        l: 'Dán link bài đăng Tiểu Hồng Thư (Xiaohongshu, RedNote) để lưu video hoặc những ảnh bạn chọn.',
        s: ['Bấm chia sẻ ở bài đăng và sao chép link.', 'Dán cả đoạn chữ, link sẽ tự được nhận ra.', 'Lưu video hoặc chọn ảnh.'],
        u: 'xhslink.com, xiaohongshu.com/explore/… và rednote.com. Nếu địa chỉ có xsec_token thì đừng xóa.',
        r: 'Video là MP4, ảnh là JPG. Ảnh động Live Photo được lưu thành clip nếu bài đăng có.',
        q: [
            ['Xiaohongshu và RedNote có phải là một không?', 'Đúng vậy. RedNote là tên quốc tế của cùng ứng dụng.'],
            ['Sao link cũ không dùng được nữa?', 'Trong link có mã hết hạn theo thời gian. Mở bài đăng và copy link mới.'],
        ],
        g: {
            t: 'Cách lưu video và ảnh từ Tiểu Hồng Thư',
            d: 'Lấy link RedNote dùng được và tải video hoặc cả bộ ảnh.',
            p: [
                ['Chia sẻ từ ứng dụng', 'Copy từ thanh địa chỉ trình duyệt rất dễ làm mất mã truy cập. Nút chia sẻ trong ứng dụng cho link đầy đủ.'],
                ['Video hay ảnh ghép nhạc?', 'Nhiều bài tự chuyển hình thực ra là ảnh có nhạc nền. Khi đó bạn nhận được ảnh, không phải MP4.'],
            ],
        },
    },
    ig: {
        h: 'Tải video và ảnh Instagram',
        d: 'Tải video, ảnh và bài nhiều ảnh từ Instagram công khai. Dán link rồi chọn, không cần đăng nhập Instagram.',
        l: 'Dán link bài đăng công khai để lưu video hoặc ảnh. Với bài nhiều ảnh, bạn lấy một tấm hay tất cả đều được.',
        s: ['Bấm biểu tượng máy bay giấy ở bài đăng và chọn Sao chép liên kết.', 'Dán vào đây.', 'Với bài nhiều ảnh, chọn những mục cần lấy rồi lưu.'],
        u: 'Bài đăng (/p/), Reels (/reel/) và video IGTV cũ (/tv/). Link trang cá nhân không cho biết bạn cần bài nào.',
        r: 'Video là MP4 có tiếng, ảnh là JPG.',
        q: [
            ['Tải từ tài khoản riêng tư tôi đang theo dõi được không?', 'Không. Tài khoản của bạn không được dùng ở đây, nên chỉ có bài ai cũng xem được.'],
            ['Trước dùng được, giờ lại lỗi.', 'Instagram giới hạn số lần truy cập. Chờ vài phút rồi thử lại đúng link đó.'],
        ],
        g: {
            t: 'Cách tải video và ảnh từ Instagram',
            d: 'Copy link bài đăng trên iPhone, Android, máy tính và tìm lại file đã lưu.',
            p: [
                ['Trên máy tính', 'Bấm vào ngày đăng của bài. Thanh địa chỉ sẽ hiện link có /p/ hoặc /reel/ để bạn copy.'],
                ['Đưa vào ứng dụng Ảnh trên iPhone', 'Safari lưu vào ứng dụng Tệp, thư mục Tải về. Mở video, bấm chia sẻ rồi chọn “Lưu video”.'],
            ],
        },
    },
    igr: {
        h: 'Tải Reels Instagram',
        d: 'Tải Reels Instagram công khai về MP4 kèm tiếng. Chỉ cần link, không cần ứng dụng hay tài khoản Instagram.',
        l: 'Dán link Reels để lưu video dọc kèm nhạc và giọng nói.',
        s: ['Trong Reels, bấm máy bay giấy rồi Sao chép liên kết.', 'Dán vào đây.', 'Lưu MP4, hoặc chọn âm thanh nếu chỉ cần tiếng.'],
        u: 'instagram.com/reel/… và link /share/reel/… do ứng dụng tạo ra.',
        r: 'Một file MP4 dọc. Chữ và nhãn dán thêm trong Instagram là một phần của hình.',
        q: [
            ['Có giữ được nhạc nền không?', 'Có, nếu ai mở Reels cũng nghe được tiếng. Một số bài hát bị tắt tiếng ở vài nước.'],
            ['Tải hết Reels của một tài khoản được không?', 'Không thể một lần. Hãy dán nhiều link Reels, mỗi dòng một link.'],
        ],
    },
    yt: {
        h: 'Tải video YouTube',
        d: 'Tìm trên YouTube hoặc dán link, rồi lưu video dạng MP4 hoặc chỉ lấy tiếng dạng MP3. Dùng được với video thường, Shorts và danh sách phát công khai.',
        l: 'Tìm theo tên hoặc dán link, chọn chất lượng rồi lưu video, hoặc chỉ lưu phần tiếng.',
        s: ['Gõ tên video vào ô tìm kiếm hoặc dán link YouTube.', 'Chọn video hay âm thanh, rồi chọn chất lượng.', 'Bấm tải và giữ trang mở cho đến khi lưu xong.'],
        u: 'Dùng link của một video cụ thể: youtube.com/watch, youtu.be, Shorts hoặc buổi phát trực tiếp đã kết thúc. Dán link danh sách phát công khai thì sẽ hiện các video để bạn đánh dấu. Link trang kênh không dùng được vì không rõ bạn muốn video nào.',
        r: 'Video là file MP4 có tiếng. Nếu chỉ lấy âm thanh, bạn chọn được MP3, M4A, Opus hoặc WAV. YouTube lưu hình chất lượng cao và tiếng riêng nhau nên phải ghép lại trước khi lưu, video dài sẽ lâu hơn một chút.',
        q: [
            ['Sao không thấy 1080p hay 4K?', 'Chỉ lưu được những mức chất lượng mà YouTube đang có. Video mới đăng thường chỉ có bản thấp, vài giờ sau mới có bản nét.'],
            ['Tôi chỉ cần nhạc thì sao?', 'Chuyển sang âm thanh trước khi bắt đầu. File MP3 mở được trên hầu hết thiết bị.'],
            ['File nằm ở đâu trên điện thoại?', 'Trên Android thường ở thư mục Tải xuống. Trên iPhone, mở ứng dụng Tệp, bấm Chia sẻ rồi chọn “Lưu video” để đưa vào Ảnh.'],
            ['Có cần tài khoản không?', 'Video công khai không cần tài khoản YouTube. FreeSaveVideo có thể yêu cầu bạn đăng nhập trước khi tải.'],
        ],
        g: {
            t: 'Cách tải video YouTube',
            d: 'Chọn video hay chỉ lấy tiếng, nên lấy chất lượng nào và cách xử lý link YouTube bị lỗi.',
            p: [
                ['Nên chọn chất lượng nào?', 'Xem trên điện thoại thì 720p là đủ và nhẹ hơn nhiều. Màn hình lớn thì chọn 1080p trở lên. Ở mức cao, YouTube để hình và tiếng riêng nên phải chờ ghép một chút.'],
                ['Link có kèm danh sách phát', 'Nếu copy địa chỉ lúc đang xem danh sách phát, link sẽ có &list=. Bạn có thể tải riêng video đó hoặc mở cả danh sách.'],
                ['Video không tải được', 'Video riêng tư, video cho hội viên kênh và buổi phát trực tiếp chưa kết thúc đều không tải được.'],
            ],
        },
    },
    yts: {
        h: 'Tải YouTube Shorts',
        d: 'Tải YouTube Shorts về MP4 dọc hoặc chỉ lấy tiếng. Dùng link /shorts/ hoặc youtu.be.',
        l: 'Dán link Shorts, chọn video hoặc âm thanh rồi lưu.',
        s: ['Ở Shorts, bấm Chia sẻ rồi Sao chép đường liên kết.', 'Dán vào đây và chọn chất lượng hoặc chỉ âm thanh.', 'Lưu file khi đã sẵn sàng.'],
        u: 'youtube.com/shorts/… và link youtu.be hoặc watch của cùng video.',
        r: 'File MP4 dọc có tiếng. Nếu hình và tiếng tách riêng, chúng được ghép trước khi lưu.',
        q: [
            ['Sao không có 1080p?', 'Danh sách cho thấy những mức YouTube đang có. Nhiều Shorts được đăng ở độ phân giải thấp hơn, còn video mới đăng có thể vẫn đang xử lý.'],
            ['Chỉ lưu bài hát được không?', 'Bạn lưu được toàn bộ tiếng của Shorts. Nếu có người nói đè lên nhạc thì vẫn nghe thấy.'],
        ],
        g: {
            t: 'Cách tải Shorts từ YouTube',
            d: 'Copy link Shorts trong ứng dụng hoặc trình duyệt và lưu về điện thoại.',
            p: [
                ['Copy trước khi lướt tiếp', 'Trên trình duyệt, địa chỉ đổi theo từng Shorts. Hãy copy khi đúng video đang ở trên màn hình.'],
                ['Trước khi đăng lại', 'Tải Shorts của người khác không có nghĩa là được đăng lại ở nơi khác. Hãy xin phép tác giả trước.'],
            ],
        },
    },
    ytl: {
        h: 'Tải danh sách phát YouTube',
        d: 'Dán danh sách phát YouTube công khai, chọn video và tải về MP4 hoặc âm thanh mà không phải copy từng link.',
        l: 'Dán link danh sách phát công khai và chọn video muốn lưu.',
        s: ['Mở danh sách phát và copy địa chỉ có list=.', 'Dán vào đây và xem các video tìm được.', 'Chọn video, chọn định dạng rồi bắt đầu.'],
        u: 'youtube.com/playlist?list=… và video mở từ danh sách phát (watch?v=…&list=…).',
        r: 'Mỗi video một file. Một video không xem được thì các video khác vẫn tải tiếp.',
        q: [
            ['“Xem sau” hoặc danh sách riêng tư có dùng được không?', 'Không, vì chỉ mình bạn xem được. Đổi sang công khai hoặc không công khai rồi copy lại link.'],
            ['Tải cả kênh được không?', 'Không thể bằng link kênh. Hãy tìm danh sách trong thẻ “Danh sách phát”.'],
        ],
    },
    fb: {
        h: 'Tải video Facebook',
        d: 'Tải video và Reels công khai trên Facebook về MP4, bản HD nếu có. Dùng được link fb.watch, không cần tài khoản Facebook.',
        l: 'Dán link video hoặc Reels công khai trên Facebook để lưu thành MP4.',
        s: ['Trong Facebook, bấm Chia sẻ rồi Sao chép liên kết.', 'Dán vào đây, link fb.watch cũng được.', 'Lưu file MP4.'],
        u: 'Video từ trang và trang cá nhân, Reels, link facebook.com/share/…, miễn là bài đăng để công khai.',
        r: 'Bản HD nếu Facebook có, không thì bản duy nhất hiện có.',
        q: [
            ['Tải video trong nhóm kín được không?', 'Không. Muốn xem phải có tài khoản của bạn, mà ở đây không đăng nhập thay bạn.'],
            ['Làm sao biết video có công khai?', 'Mở trong cửa sổ ẩn danh. Video phát mà không đòi đăng nhập thì tải được.'],
        ],
        g: {
            t: 'Cách tải video từ Facebook',
            d: 'Kiểm tra video có công khai không, copy link trên điện thoại hoặc máy tính rồi lưu.',
            p: [
                ['Nhìn biểu tượng cạnh ngày đăng', 'Hình quả địa cầu là công khai. Hình người hoặc ổ khóa nghĩa là người đăng đã giới hạn người xem.'],
                ['Lấy link trên máy tính', 'Bấm vào ngày đăng. Địa chỉ phải có /videos/, /reel/ hoặc /share/. Nếu chỉ thấy facebook.com thì bạn vẫn đang ở bảng tin.'],
            ],
        },
    },
    x: {
        h: 'Tải video và GIF từ X (Twitter)',
        d: 'Tải video, GIF và ảnh từ bài đăng trên X (Twitter). Bài có nhiều mục thì chọn cái cần lấy.',
        l: 'Dán link bài đăng trên X để lưu video, GIF hoặc ảnh.',
        s: ['Bấm biểu tượng chia sẻ dưới bài đăng và sao chép link.', 'Dán link x.com hoặc twitter.com vào đây.', 'Nếu có nhiều mục, chọn rồi lưu.'],
        u: 'Link của một bài đăng, có /status/ và dãy số. Trang cá nhân và kết quả tìm kiếm không dùng được.',
        r: 'File MP4 có bitrate cao nhất mà X cung cấp. “GIF” trên X thật ra là video ngắn không tiếng.',
        q: [
            ['Bài có nội dung nhạy cảm bị lỗi.', 'Một số bài như vậy X chỉ cho người đã đăng nhập xem. Nếu cửa sổ ẩn danh không thấy thì ở đây cũng có thể không đọc được.'],
            ['Còn tài khoản bị khóa thì sao?', 'Không tải được, vì chỉ người theo dõi được duyệt mới xem được.'],
        ],
        g: {
            t: 'Cách tải video từ X (Twitter)',
            d: 'Lấy link bài gốc, chọn giữa nhiều video và lưu cả GIF.',
            p: [
                ['Vào bài đăng gốc', 'Nếu video nằm trong bài được trích dẫn, hãy mở bài đó trước. Link của bài trích dẫn có thể cho ra hình khác.'],
                ['Cần file GIF thật', 'X lưu GIF dưới dạng MP4 nên bạn nhận được video. Đa số ứng dụng nhắn tin gửi được luôn. Muốn có .gif thì cần công cụ chuyển đổi.'],
            ],
        },
    },
    pin: { g: {
        t: 'Cách lưu video Pinterest về máy',
        d: 'Phân biệt ghim video với ghim ảnh và lưu file vào thư viện.',
        p: [
            ['Có nút phát không?', 'Ghim video hiện thời lượng ở góc. Nếu chỉ là ảnh dẫn sang trang khác, hãy mở trang đó và copy link video ở đấy.'],
            ['“Lưu” không phải là tải về', 'Nút đỏ của Pinterest chỉ thêm ghim vào bảng. Muốn có file, copy link của ghim rồi dán vào đây.'],
        ],
    } },
    rd: { g: {
        t: 'Cách tải video Reddit có tiếng',
        d: 'Vì sao video Reddit lưu về hay bị mất tiếng và nên copy link nào.',
        p: [
            ['Tiếng biến đi đâu?', 'Reddit để hình và tiếng ở hai file khác nhau. Lưu thẳng video thì chỉ có hình. Dùng link bài đăng thì hai file sẽ được ghép lại.'],
            ['Copy link nào?', 'Bấm Share ở bài đăng rồi Copy link. Chỉ có địa chỉ v.redd.it của video thì không tìm được phần tiếng.'],
        ],
    } },
    sn: {
        h: 'Tải Spotlight và tin Snapchat',
        d: 'Lưu video Spotlight và tin công khai trên Snapchat thành MP4 hoặc JPG. Chỉ cần link.',
        l: 'Dán link Spotlight hoặc tin công khai trên Snapchat và lưu phần bạn thích.',
        s: ['Trong Snapchat, bấm chia sẻ và sao chép link.', 'Dán vào đây.', 'Nếu là tin, chọn những Snap muốn lưu.'],
        u: 'Spotlight, hồ sơ công khai có tin (snapchat.com/add/…) và link t.snapchat.com.',
        r: 'Video là MP4, ảnh là JPG.',
        q: [
            ['Lưu Snap bạn bè gửi được không?', 'Không. Snap riêng và tin nhắn không có link công khai.'],
            ['Sao tin lại trống?', 'Tin tự biến mất sau một thời gian. Chỉ lưu được những Snap đang còn hiển thị.'],
        ],
        g: {
            t: 'Cách tải video từ Snapchat',
            d: 'Những gì trên Snapchat là công khai và cách lưu trước khi biến mất.',
            p: [
                ['Nội dung nào công khai?', 'Spotlight và tin của hồ sơ công khai mở được trên mọi trình duyệt. Tin chỉ dành cho bạn bè thì không.'],
                ['Đừng để đến mai', 'Link tin cho thấy những gì đang hiển thị lúc đó. Thích Snap nào thì nên lưu ngay trong ngày.'],
            ],
        },
    },
    vm: {
        h: 'Tải video Vimeo',
        d: 'Tải video Vimeo từ vimeo.com, trình phát nhúng hoặc link không công khai. Chọn chất lượng rồi lưu.',
        l: 'Dán link video Vimeo và lưu lại để xem khi không có mạng.',
        s: ['Copy địa chỉ video hoặc bấm nút chia sẻ.', 'Dán vào đây và xem các mức chất lượng.', 'Chọn một mức rồi lưu.'],
        u: 'vimeo.com/số, player.vimeo.com/video/số và link không công khai có đủ mã phía sau.',
        r: 'Có sẵn MP4 thì lấy luôn. Nếu chỉ có bản phát trực tuyến, hình và tiếng được ghép thành một file.',
        q: [
            ['Trang khác xem được mà ở đây lại lỗi.', 'Tác giả có thể chỉ cho phát trên trang của họ. Khi đó Vimeo từ chối ở mọi nơi khác.'],
            ['Video có mật khẩu hoặc phải thuê thì sao?', 'Không tải được ở đây.'],
        ],
        g: {
            t: 'Cách tải video từ Vimeo',
            d: 'Tìm link video Vimeo nhúng trên trang khác và giữ đủ mã của link không công khai.',
            p: [
                ['Video nhúng trên trang khác', 'Bấm biểu tượng máy bay giấy trong trình phát. Nếu tác giả cho phép, link vimeo.com sẽ hiện ra.'],
                ['Mã ở cuối link', 'Với vimeo.com/123456789/abcdef, phần cuối là bắt buộc. Thiếu nó, Vimeo sẽ báo video không tồn tại.'],
            ],
        },
    },
    sc: {
        h: 'Tải nhạc SoundCloud',
        d: 'Tải bài nhạc công khai trên SoundCloud thành file âm thanh. Dùng được link riêng tư và on.soundcloud.com.',
        l: 'Dán link bài nhạc SoundCloud để lưu thành file âm thanh.',
        s: ['Mở bài nhạc, bấm Share và sao chép link.', 'Dán vào đây.', 'Lưu file.'],
        u: 'soundcloud.com/nghệ-sĩ/bài-hát, link on.soundcloud.com và link riêng tư có mã s-. Không hỗ trợ danh sách phát và album.',
        r: 'Là MP3 nếu SoundCloud có sẵn. Nếu không, luồng âm thanh được ghép thành một file.',
        q: [
            ['Sao chỉ nghe được 30 giây?', 'Bài này dành cho người dùng SoundCloud Go+. Không đăng ký thì chỉ có đoạn nghe thử, ở đây cũng vậy.'],
            ['Tải cả danh sách phát được không?', 'Không thể bằng link danh sách. Hãy dán link từng bài, mỗi dòng một link.'],
        ],
        g: {
            t: 'Cách tải nhạc từ SoundCloud',
            d: 'Xem nghệ sĩ có cho tải sẵn không và dùng link riêng tư cho đúng.',
            p: [
                ['Có thể tải ngay trên SoundCloud', 'Một số nghệ sĩ bật “Download file” trong menu “More”. Có nút này thì nên dùng, vì bạn nhận được file gốc.'],
                ['Link riêng tư', 'Kết thúc bằng s- và một mã. Phải dán đủ, nếu không SoundCloud báo không tìm thấy bài.'],
            ],
        },
    },
    mg: {
        h: 'Tải ảnh miễn phí từ Magnific',
        d: 'Lưu ảnh chụp, ảnh AI và đoạn xem trước video mà Magnific (tên cũ là Freepik) cho dùng miễn phí. Chỉ cần dán link trang tài nguyên. Không gồm file Premium.',
        l: 'Bạn thấy một tấm ảnh hay đoạn video miễn phí trên Magnific? Dán link trang đó để lưu ảnh hoặc đoạn xem trước.',
        s: ['Mở một tài nguyên được ghi là miễn phí. Địa chỉ của nó có chữ “free-”.', 'Dán link trang đó vào đây.', 'Nếu Magnific chặn truy cập, mở trang bằng Chrome hoặc Edge rồi dùng tiện ích FreeSaveVideo. Với video, hãy bấm phát trước.', 'Lưu ảnh hoặc đoạn xem trước, và xem có cần ghi tên tác giả không.'],
        u: 'Các trang ảnh, ảnh AI, vector, PSD và video miễn phí trên magnific.com. Link trực tiếp tới ảnh hoặc video của Magnific và link magnific.ai cũ cũng dùng được.',
        r: 'Bạn nhận đúng thứ hiển thị trên trang: một tấm ảnh hoặc một đoạn video xem trước. Với vector và PSD, đó là ảnh xem trước chứ không phải file chỉnh sửa được.',
        q: [
            ['Magnific có phải là Freepik không?', 'Phải, Freepik đã đổi tên thành Magnific. Công cụ phóng to ảnh cũ ở magnific.ai vẫn chạy riêng cho người dùng trước đây.'],
            ['Tải được file Premium không?', 'Không. File cần gói đăng ký, tín dụng hoặc đăng nhập đều không tải được.'],
            ['Có phải ghi tên tác giả không?', 'Nhiều tài nguyên yêu cầu điều này. Giấy phép ghi trên trang tài nguyên và không thay đổi khi bạn lưu ở đây.'],
        ],
    },
};

export default copy;
