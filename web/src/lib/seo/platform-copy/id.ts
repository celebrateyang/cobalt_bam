import type { PlatformCopySet } from './types';

const copy: PlatformCopySet = {
    wx: {
        h: 'Download Video dari Artikel WeChat',
        d: 'Simpan video di artikel WeChat publik sebagai MP4. Tempel link mp.weixin.qq.com lalu pilih video yang kamu mau.',
        l: 'Tempel link artikel WeChat, lalu semua video di dalamnya muncul sebagai daftar. Tinggal centang yang ingin disimpan.',
        s: ['Buka artikel di WeChat, ketuk ⋯ di kanan atas, lalu salin tautannya.', 'Tempel di sini dan tunggu daftarnya muncul.', 'Pilih videonya dan simpan sebagai MP4.'],
        u: 'Bisa untuk artikel akun resmi (mp.weixin.qq.com/s/…) dan link dari WeChat Channels.',
        r: 'Setiap video menjadi satu file MP4. Link dari Channels menghasilkan satu video.',
        q: [
            ['Perlu akun WeChat?', 'Untuk mengunduh tidak perlu. Yang penting artikelnya bisa dibuka di browser tanpa login.'],
            ['Kenapa ada video yang tidak muncul?', 'Yang terbaca hanya video yang tertanam di artikel. Video yang sudah dihapus atau yang membuka aplikasi lain tidak akan muncul.'],
        ],
        g: {
            t: 'Cara menyimpan video dari artikel WeChat',
            d: 'Cara menyalin link artikel WeChat dengan benar, memilih dari beberapa video, dan yang perlu dicek kalau video tidak ditemukan.',
            p: [
                ['Salin link artikelnya', 'Menu ⋯ ada di kanan atas. Link yang benar diawali mp.weixin.qq.com/s. Tangkapan layar atau kartu yang diteruskan tidak bisa dipakai.'],
                ['Pastikan artikelnya publik', 'Buka link di jendela penyamaran. Kalau videonya bisa diputar di sana, berarti bisa disimpan juga.'],
            ],
        },
    },
    wb: {
        h: 'Download Video Weibo',
        d: 'Download video publik Weibo ke MP4 dari link weibo.com, m.weibo.cn, atau t.cn. Versi terbaik yang tersedia dipilih otomatis.',
        l: 'Tempel link postingan Weibo yang berisi video, lalu simpan sebagai MP4. Link pendek t.cn juga bisa.',
        s: ['Buka postingan Weibo dan salin linknya dari menu bagikan.', 'Tempel di sini. Link pendek akan diarahkan ke postingan aslinya.', 'Simpan file MP4.'],
        u: 'Postingan dan halaman video di weibo.com, versi seluler m.weibo.cn, serta link pendek t.cn.',
        r: 'Weibo biasanya punya beberapa versi dari video yang sama. Yang dipilih adalah versi dengan resolusi atau bitrate lebih tinggi.',
        q: [
            ['Saya tidak bisa bahasa Mandarin. Linknya di mana?', 'Di pemutar ada tulisan “复制视频地址”, artinya “salin alamat video”. Bisa juga menyalin alamat dari browser.'],
            ['Kemarin linknya bisa, sekarang tidak.', 'Alamat video Weibo punya masa berlaku. Buka lagi postingannya dan salin link baru.'],
        ],
        g: {
            t: 'Cara download video dari Weibo',
            d: 'Letak link video di Weibo walau tidak bisa bahasa Mandarin, dan solusi kalau link sudah kedaluwarsa.',
            p: [
                ['Tombol yang dicari', 'Di komputer, arahkan kursor ke video lalu klik “复制视频地址”. Di HP, ketuk bagikan dan pilih ikon rantai.'],
                ['Link yang tidak menuju video', 'Profil, kolom komentar, dan hasil pencarian tidak menunjukkan video tertentu. Buka postingannya dulu.'],
            ],
        },
    },
    tt: {
        h: 'Download Video Toutiao',
        d: 'Download video publik Toutiao (今日头条) ke MP4. Tempel link video atau link bagikan dari aplikasi.',
        l: 'Tempel link video dari Toutiao, portal berita dan video asal Tiongkok, lalu simpan sebagai MP4.',
        s: ['Buka videonya di Toutiao, lalu salin link dari browser atau tombol bagikan.', 'Tempel link di sini.', 'Simpan file MP4.'],
        u: 'Halaman satu video di toutiao.com dan link bagikan dari aplikasinya. Beranda dan halaman pencarian tidak bisa.',
        r: 'MP4 terbaik yang tersedia. Banyak video Toutiao memang hanya punya satu resolusi.',
        q: [
            ['Perlu akun Toutiao?', 'Tidak, selama videonya bisa ditonton di browser tanpa login.'],
            ['Kenapa linknya tidak menghasilkan apa-apa?', 'Bisa jadi videonya sudah dihapus, atau yang disalin adalah artikel tanpa video. Buka lagi dan pastikan videonya masih bisa diputar.'],
        ],
        g: {
            t: 'Cara download video dari Toutiao',
            d: 'Menyalin link video Toutiao dari situs atau aplikasi, lalu menyimpannya ke MP4.',
            p: [
                ['Buka videonya dulu', 'Beranda dan halaman kanal menampilkan banyak video sekaligus. Masuk ke video yang kamu mau, baru salin alamatnya.'],
                ['Tombol di aplikasi', 'Ketuk “分享” (bagikan), lalu pilih “复制链接” (salin link). Teks Mandarin yang ikut tersalin boleh ditempel sekalian.'],
            ],
        },
    },
    tk: {
        h: 'Download Video TikTok Tanpa Watermark',
        d: 'Download video TikTok ke MP4 tanpa logo jika versi bersihnya tersedia. Foto dari postingan slide juga bisa disimpan.',
        l: 'Tempel link TikTok dan simpan videonya. Kalau versi bersihnya ada, logo TikTok yang berpindah-pindah di layar tidak ikut.',
        s: ['Di TikTok, ketuk Bagikan lalu Salin tautan.', 'Tempel link di sini.', 'Simpan videonya. Kalau postingan foto, pilih foto yang kamu mau.'],
        u: 'Link video (/@nama/video/…), link pendek vm.tiktok.com dan vt.tiktok.com, serta postingan foto.',
        r: 'MP4 lengkap dengan suara. Untuk postingan foto, gambarnya disimpan satu per satu.',
        q: [
            ['Apakah watermark selalu hilang?', 'Logo dari TikTok tidak ada kalau versi bersihnya tersedia. Teks atau logo yang ditambahkan kreator saat mengedit tetap ada karena bagian dari gambar.'],
            ['Bisa download dari akun privat?', 'Tidak. Hanya video yang bisa ditonton siapa saja tanpa login.'],
        ],
        g: {
            t: 'Cara download video TikTok di HP dan laptop',
            d: 'Salin link TikTok, simpan videonya, lalu pindahkan ke galeri iPhone atau Android.',
            p: [
                ['Supaya muncul di galeri', 'Di Android biasanya langsung terlihat di album Download. Di iPhone, file masuk ke aplikasi File: buka videonya, ketuk bagikan, lalu pilih “Simpan Video”.'],
                ['Link ditempel tapi error', 'Cek apakah yang tersalin malah link profil. Untuk link pendek yang sudah lama, buka videonya dan salin ulang. Ada juga video yang hanya bisa dilihat di negara tertentu.'],
            ],
        },
    },
    tkl: {
        h: 'Download Playlist TikTok Sekaligus',
        d: 'Buka playlist atau koleksi TikTok publik, pilih videonya, lalu download berurutan.',
        l: 'Tempel link playlist TikTok publik dan pilih video yang kamu mau, tanpa menyalin link satu-satu.',
        s: ['Buka playlist di TikTok dan salin linknya.', 'Tempel di sini untuk melihat isinya.', 'Hapus centang yang tidak perlu, lalu mulai download.'],
        u: 'Playlist publik (/playlist/…) dan koleksi yang dibagikan. Bisa juga menempel banyak link video, satu per baris.',
        r: 'Tiap video jadi file sendiri dengan judulnya. Kalau ada yang gagal, cukup ulangi yang itu.',
        q: [
            ['Bisa download semua video satu akun?', 'Tidak lewat link profil. Pakai playlist dari akun itu atau kumpulkan link videonya.'],
            ['Kenapa jumlahnya kurang dari yang tertulis?', 'Video yang dihapus, privat, atau dibatasi wilayah tidak muncul walau masih dihitung TikTok.'],
        ],
        g: {
            t: 'Cara download banyak video TikTok sekaligus',
            d: 'Dua cara menyimpan banyak TikTok: lewat link playlist atau menempel banyak link.',
            p: [
                ['Mencari playlist kreator', 'Letaknya di halaman profil, di atas deretan video. Tidak semua kreator membuatnya. Buka playlist lalu salin link dari tombol bagikan.'],
                ['Kalau tidak ada playlist', 'Kumpulkan link video di catatan, satu per baris, lalu tempel semuanya. Coba dua atau tiga dulu untuk melihat kualitasnya.'],
            ],
        },
    },
    tka: {
        h: 'Download Sound TikTok',
        d: 'Ambil musik atau suara dari video TikTok saja. Pilih mode audio lalu tempel link videonya.',
        l: 'Pilih mode audio, tempel link TikTok, dan simpan suaranya saja.',
        s: ['Salin link video di TikTok.', 'Pilih audio di pengaturan, lalu tempel linknya.', 'Simpan file audionya.'],
        u: 'Yang dibutuhkan link video. Halaman sound (/music/…) tidak bisa, jadi buka salah satu video yang memakainya.',
        r: 'Formatnya mengikuti TikTok, biasanya M4A atau MP3. Mengonversinya nanti tidak membuat suara lebih bagus.',
        q: [
            ['Dapat lagu lengkapnya?', 'Tidak, hanya potongan yang terdengar di video itu.'],
            ['Kenapa filenya tidak ada suaranya?', 'TikTok mematikan suara beberapa video karena hak cipta. Kalau di aplikasi tidak terdengar, di file juga tidak ada.'],
        ],
        g: {
            t: 'Cara mengambil sound dari TikTok',
            d: 'Beda suara asli dan lagu, cara menyimpan audionya, dan menjadikannya nada dering.',
            p: [
                ['Suara asli atau lagu?', 'Kalau tertulis “suara asli”, suara kreator dan bunyi di sekitarnya ikut tersimpan. Kalau memakai lagu dari katalog, yang didapat potongan yang dipakai di video.'],
                ['Jadi nada dering', 'Di Android, pilih filenya dari pengaturan suara. Di iPhone, buka dulu lewat GarageBand lalu ekspor sebagai nada dering.'],
            ],
        },
    },
    dy: {
        h: 'Download Video Douyin Tanpa Watermark',
        d: 'Download video Douyin, TikTok versi Tiongkok, tanpa pasang aplikasi. Tempel link v.douyin.com dan simpan MP4.',
        l: 'Tempel link Douyin, yaitu TikTok versi Tiongkok, lalu simpan videonya sebagai MP4. Tidak perlu aplikasi atau nomor Tiongkok.',
        s: ['Ketuk tombol bagikan di Douyin dan salin linknya. Teks Mandarin yang ikut tersalin tidak masalah.', 'Tempel semuanya di sini.', 'Simpan video sebagai MP4.'],
        u: 'Link pendek v.douyin.com dan halaman video atau foto (/video/…, /note/…).',
        r: 'MP4 tanpa logo Douyin kalau versinya ada. Teks yang dibuat kreator tetap ada karena bagian dari gambar.',
        q: [
            ['Bisa pakai link TikTok di sini?', 'Douyin dan TikTok adalah dua platform terpisah. Untuk TikTok, pakai halaman TikTok.'],
            ['Bisa dipakai dari Indonesia?', 'Umumnya bisa. Beberapa video dibatasi wilayah atau hanya untuk teman.'],
        ],
        g: {
            t: 'Cara download video Douyin tanpa bisa bahasa Mandarin',
            d: 'Tombol mana yang harus ditekan di Douyin dan halaman mana yang tidak bisa dipakai.',
            p: [
                ['Yang harus ditekan', 'Panah di sisi kanan membuka menu bagikan. Pilih “复制链接” (salin link). Di komputer, klik videonya sampai alamat berisi /video/ dan angka.'],
                ['Alamat yang tidak bisa dipakai', 'Kalau ada kata “search” atau “jingxuan”, itu halaman pencarian atau rekomendasi. Buka videonya dulu, lalu salin lagi.'],
            ],
        },
    },
    dya: {
        h: 'Download Audio dari Video Douyin',
        d: 'Ambil musik atau suara dari video Douyin jadi file audio, langsung di browser.',
        l: 'Pilih mode audio, tempel link video Douyin, dan simpan suaranya saja.',
        s: ['Salin link video di Douyin.', 'Aktifkan mode audio lalu tempel linknya.', 'Simpan filenya. Namanya mengikuti judul video.'],
        u: 'Sama seperti untuk video: v.douyin.com, /video/…, dan /note/….',
        r: 'Seluruh suara di video. Kalau ada orang bicara di atas musik, keduanya ada di file yang sama.',
        q: [
            ['Bisa memisahkan suara orang dan musik?', 'Di sini tidak bisa. Suaranya disimpan seperti yang ada di video.'],
            ['Bisa pakai link lagu dari Douyin?', 'Tidak. Buka video yang memakai lagu itu lalu salin link videonya.'],
        ],
        g: {
            t: 'Cara menyimpan lagu dari video Douyin',
            d: 'Ambil suara dari video Douyin dan cari tahu judul lagunya.',
            p: [
                ['Mencari judul lagu', 'Judulnya berjalan di dekat piringan yang berputar di kanan bawah. “原声” berarti suara asli kreator, bukan lagu yang dirilis.'],
                ['Pilih video tanpa orang bicara', 'Satu lagu biasanya dipakai ratusan video. Cari yang tidak ada suara orangnya, hasilnya jauh lebih bersih.'],
            ],
        },
    },
    dyl: {
        h: 'Download Koleksi Video Douyin',
        d: 'Buka koleksi (合集) Douyin, pilih episodenya, lalu download sekaligus ke MP4.',
        l: 'Drama pendek di Douyin sering dikumpulkan dalam satu koleksi. Tempel linknya dan pilih episode yang ingin disimpan.',
        s: ['Salin link koleksi atau salah satu episodenya.', 'Tempel di sini dan lihat daftarnya.', 'Pilih episode lalu mulai.'],
        u: 'Link koleksi, atau link video di dalamnya kalau Douyin menyertakan data koleksinya.',
        r: 'Satu MP4 per episode. Episode yang gagal bisa diulang sendiri.',
        q: [
            ['Apakah selalu lengkap?', 'Yang didapat adalah episode yang sedang ditampilkan Douyin. Episode berbayar atau yang dihapus tidak ada.'],
            ['Bisa ambil beberapa episode saja?', 'Bisa, hapus centang yang lain sebelum mulai.'],
        ],
        g: {
            t: 'Cara download serial Douyin sampai tamat',
            d: 'Mengenali koleksi Douyin dan menyimpan episodenya berurutan.',
            p: [
                ['Mengenali koleksi', 'Di bawah video ada bilah “合集” dengan jumlah episode. Kalau tidak ada, berarti video tunggal.'],
                ['Supaya urutannya tidak kacau', 'Nama file mengikuti judul video, dan nomor episodenya kadang tidak ada. Untuk serial panjang, unduh sedikit-sedikit dan beri nomor.'],
            ],
        },
    },
    bl: {
        h: 'Download Video Bilibili',
        d: 'Download video publik Bilibili lewat link BV, b23.tv, atau bilibili.tv. Pilih bagian yang perlu saja.',
        l: 'Tempel link video Bilibili. Kalau videonya terdiri dari beberapa bagian, kamu bisa memilih yang mau disimpan.',
        s: ['Salin alamat halaman video atau link b23.tv dari aplikasi.', 'Tempel di sini dan pilih bagiannya kalau lebih dari satu.', 'Pilih kualitas yang tersedia lalu simpan.'],
        u: 'bilibili.com/video/BV…, link pendek b23.tv, bilibili.tv, dan video beberapa bagian (?p=2).',
        r: 'Satu file berisi gambar dan suara. Bilibili menyimpannya terpisah, jadi digabung dulu sebelum disimpan.',
        q: [
            ['Kenapa tidak ada 1080p atau 4K?', 'Sebagian kualitas hanya diberikan Bilibili kepada anggota yang login atau membayar. Yang muncul di sini adalah yang bisa ditonton tanpa akun.'],
            ['Komentar yang lewat di layar ikut tersimpan?', 'Tidak. Komentar itu ditampilkan oleh pemutarnya, bukan bagian dari video.'],
        ],
        g: {
            t: 'Cara download video dari Bilibili',
            d: 'Beda video tunggal, bagian, dan koleksi di Bilibili, serta cara tahu video yang butuh akun.',
            p: [
                ['Bagian dan koleksi', 'Daftarnya ada di kanan pemutar. “视频选集” adalah bagian dari satu video, “合集” adalah beberapa video yang dikumpulkan. Keduanya bisa dipilih.'],
                ['Yang tidak bisa disimpan', 'Kursus berbayar, anime khusus anggota, dan video terkunci perlu akun. Coba buka di jendela penyamaran untuk memastikan.'],
            ],
        },
    },
    bll: {
        h: 'Download Playlist dan Koleksi Bilibili',
        d: 'Download video beberapa bagian, koleksi, atau daftar publik Bilibili sekaligus. Tempel link dan centang videonya.',
        l: 'Tempel link koleksi, daftar, atau video beberapa bagian, lalu download yang kamu centang saja.',
        s: ['Salin link koleksi atau salah satu videonya.', 'Tempel di sini untuk memuat daftarnya.', 'Centang videonya dan masukkan ke antrean.'],
        u: 'Video beberapa bagian, koleksi (合集), dan daftar publik milik pengguna.',
        r: 'Tiap bagian diproses sendiri dengan judulnya. Satu bagian bisa diulang tanpa mengganggu yang lain.',
        q: [
            ['Harus mencari link koleksinya?', 'Biasanya tidak. Link salah satu video di dalamnya sudah cukup.'],
            ['Bisa untuk daftar favorit saya?', 'Hanya kalau foldernya publik dan bisa dilihat tanpa login.'],
        ],
    },
    iq: {
        h: 'Download Video Gratis iQIYI',
        d: 'Simpan video gratis iQIYI sebagai MP4 tanpa iklan dari pemutarnya. Konten VIP tidak didukung.',
        l: 'Tempel halaman video gratis iQIYI dan dapatkan satu MP4 tanpa iklan di tengahnya.',
        s: ['Pastikan videonya bisa ditonton sampai habis tanpa login.', 'Salin alamat iqiyi.com/v_….html atau halaman putar di iq.com, lalu tempel di sini.', 'Tunggu filenya digabung, lalu simpan.'],
        u: 'Halaman satu video dengan “v_” di alamatnya, atau halaman putar di iq.com.',
        r: 'MP4 berisi tayangannya. iQIYI mengirim video dalam potongan kecil yang disambung tanpa dikompres ulang.',
        q: [
            ['Bisa download drama VIP?', 'Tidak. Konten VIP, berbayar, atau yang dilindungi DRM tidak bisa disimpan.'],
            ['Katanya tidak tersedia di wilayah saya.', 'Banyak judul iQIYI hanya punya izin tayang di negara tertentu. Kalau tidak bisa diputar, tidak bisa diunduh juga.'],
        ],
        g: {
            t: 'Cara download video dari iQIYI',
            d: 'Mengecek video iQIYI gratis atau tidak, halaman mana yang disalin, dan kenapa perlu menunggu.',
            p: [
                ['Gratis atau VIP?', 'Label “VIP” ada di sampul. Kalau hanya bisa menonton beberapa menit, sisanya dilindungi.'],
                ['Salin halaman episodenya', 'Halaman judul memuat semua episode. Putar dulu episode yang kamu mau, baru salin alamatnya.'],
            ],
        },
    },
    hk: {
        h: 'Download Video Haokan (Baidu)',
        d: 'Download video publik Haokan, platform video milik Baidu. Tempel link yang berisi vid dan simpan MP4.',
        l: 'Haokan adalah platform video pendek milik Baidu. Tempel alamat videonya untuk menyimpannya sebagai MP4.',
        s: ['Buka video di haokan.baidu.com.', 'Salin alamat lengkapnya termasuk nomor vid, lalu tempel di sini.', 'Simpan file MP4.'],
        u: 'Alamat seperti haokan.baidu.com/v?vid=…. Nomor vid menunjukkan videonya.',
        r: 'MP4 terbaik yang dimiliki Haokan untuk video itu.',
        q: [
            ['Bisa pakai link dari pencarian Baidu?', 'Tidak. Buka dulu, lalu salin alamat haokan.baidu.com.'],
            ['Perlu aplikasi Haokan?', 'Tidak, semuanya lewat browser.'],
        ],
        g: {
            t: 'Cara download video dari Haokan',
            d: 'Menemukan nomor vid di alamat Haokan dan menyimpan video Baidu ke MP4.',
            p: [
                ['Kuncinya nomor vid', 'Di haokan.baidu.com/v?vid=123…, angka itulah videonya. Kalau terpotong saat disalin, videonya tidak bisa dikenali.'],
                ['Videonya sudah hilang', 'Pencarian Baidu masih menampilkan video yang sudah dihapus. Kalau halamannya terbuka tapi tidak bisa diputar, cari unggahan lain.'],
            ],
        },
    },
    ks: {
        h: 'Download Video Kuaishou',
        d: 'Download video Kuaishou dari link v.kuaishou.com ke MP4, tanpa watermark kalau versi bersihnya ada.',
        l: 'Tempel link bagikan dari Kuaishou dan simpan videonya sebagai MP4.',
        s: ['Ketuk panah bagikan di Kuaishou dan salin linknya.', 'Tempel semua teksnya di sini.', 'Simpan MP4 atau ambil suaranya saja.'],
        u: 'Link v.kuaishou.com dan halaman kuaishou.com/short-video/….',
        r: 'MP4 dengan nama sesuai judul video.',
        q: [
            ['Bisa untuk Kwai atau SnackVideo?', 'Halaman ini khusus Kuaishou. Aplikasi versi internasionalnya memakai alamat lain yang belum didukung di sini.'],
            ['Bisa menempel beberapa link?', 'Bisa, satu link per baris. Tiap video diunduh sendiri-sendiri.'],
        ],
        g: {
            t: 'Cara download video dari Kuaishou',
            d: 'Menyalin link dari menu berbahasa Mandarin di Kuaishou dan menyimpan video ke HP.',
            p: [
                ['Menu bagikan', 'Cari ikon rantai dengan tulisan “复制链接”. Ada kalimat Mandarin yang ikut tersalin. Tempel saja semuanya, tidak perlu dihapus.'],
                ['Muncul halaman login', 'Ada video yang hanya bisa dilihat dengan akun Kuaishou, jadi tidak bisa dibaca dari luar.'],
            ],
        },
    },
    nv: {
        h: 'Download Video NAVER',
        d: 'Download NAVER Shorts dan klip publik ke MP4 dengan link naver.me atau clip.naver.com.',
        l: 'Tempel link NAVER Shorts atau NAVER Clip dan simpan videonya sebagai MP4.',
        s: ['Buka video di NAVER dan ketuk bagikan (공유).', 'Salin URL-nya dan tempel di sini.', 'Pilih kualitas kalau ada beberapa, lalu simpan.'],
        u: 'Link pendek naver.me, m.naver.com/shorts dengan mediaId, dan clip.naver.com.',
        r: 'MP4 dengan kualitas terbaik yang disediakan NAVER.',
        q: [
            ['Kenapa link NAVER Shorts saya gagal?', 'Kalau berakhir di /shorts, itu halaman depannya. Link video berisi mediaId atau diawali naver.me.'],
            ['Bisa untuk NAVER TV atau siaran langsung?', 'Tidak, halaman ini untuk Shorts dan klip.'],
        ],
        g: {
            t: 'Cara download video dari NAVER',
            d: 'Menemukan tombol bagikan berbahasa Korea, menyalin link klip, dan menyimpannya.',
            p: [
                ['Tombol bagikan dalam bahasa Korea', '“공유” berarti bagikan dan “URL 복사” berarti salin URL. Hasilnya link pendek naver.me.'],
                ['Klip di dalam blog', 'Buka klipnya layar penuh dulu, lalu bagikan dari sana. Link tulisan blog tidak selalu menunjukkan klip mana yang dimaksud.'],
            ],
        },
    },
    xhs: {
        h: 'Download Video dan Foto Xiaohongshu (RedNote)',
        d: 'Simpan video dan album foto dari Xiaohongshu alias RedNote. Mendukung link xhslink.com.',
        l: 'Tempel link postingan Xiaohongshu (RedNote) untuk menyimpan video atau foto pilihanmu.',
        s: ['Ketuk bagikan di postingan dan salin linknya.', 'Tempel seluruh teksnya, linknya dikenali otomatis.', 'Simpan video atau centang fotonya.'],
        u: 'xhslink.com, xiaohongshu.com/explore/…, dan rednote.com. Jangan hapus xsec_token dari alamatnya.',
        r: 'Video berupa MP4, foto berupa JPG. Live Photo disimpan sebagai klip kalau ada di postingannya.',
        q: [
            ['Xiaohongshu dan RedNote itu sama?', 'Ya. RedNote adalah nama internasional dari aplikasi yang sama.'],
            ['Kenapa link lama tidak bisa lagi?', 'Di dalam link ada kode yang bisa kedaluwarsa. Buka postingannya dan salin link baru.'],
        ],
        g: {
            t: 'Cara menyimpan video dan foto dari Xiaohongshu',
            d: 'Mendapatkan link RedNote yang berfungsi dan mengunduh video atau satu album foto.',
            p: [
                ['Bagikan dari aplikasinya', 'Kalau menyalin dari browser, kode aksesnya sering hilang. Tombol bagikan di aplikasi menghasilkan link lengkap.'],
                ['Video atau foto dengan musik?', 'Banyak postingan yang bergeser sendiri sebenarnya foto dengan musik latar. Yang didapat adalah gambar, bukan MP4.'],
            ],
        },
    },
    ig: {
        h: 'Download Video dan Foto Instagram',
        d: 'Download video, foto, dan carousel dari postingan Instagram publik. Tempel link lalu pilih, tanpa login Instagram.',
        l: 'Tempel link postingan publik untuk menyimpan video atau fotonya. Dari carousel bisa ambil satu slide atau semuanya.',
        s: ['Ketuk ikon pesawat kertas di postingan dan pilih Salin tautan.', 'Tempel di sini.', 'Kalau carousel, centang yang kamu mau lalu simpan.'],
        u: 'Postingan (/p/), Reels (/reel/), dan video IGTV lama (/tv/). Link profil tidak menunjukkan postingan mana yang kamu maksud.',
        r: 'Video berupa MP4 dengan suara, foto berupa JPG.',
        q: [
            ['Bisa download dari akun privat yang saya ikuti?', 'Tidak. Akunmu tidak dipakai di sini, jadi hanya postingan yang bisa dilihat semua orang.'],
            ['Tadinya bisa, sekarang gagal.', 'Instagram membatasi jumlah akses. Tunggu beberapa menit lalu coba lagi link yang sama.'],
        ],
        g: {
            t: 'Cara download video dan foto dari Instagram',
            d: 'Menyalin link postingan IG di iPhone, Android, dan laptop, lalu menemukan filenya.',
            p: [
                ['Di laptop', 'Klik tanggal postingan. Di bilah alamat akan muncul link berisi /p/ atau /reel/ yang bisa disalin.'],
                ['Pindah ke aplikasi Foto di iPhone', 'Safari menyimpannya di aplikasi File, folder Unduhan. Buka videonya, ketuk bagikan, lalu pilih “Simpan Video”.'],
            ],
        },
    },
    igr: {
        h: 'Download Reels Instagram',
        d: 'Download Reels Instagram publik ke MP4 lengkap dengan suaranya. Cukup link, tanpa aplikasi atau akun Instagram.',
        l: 'Tempel link Reels dan simpan video vertikalnya beserta musik dan suaranya.',
        s: ['Di Reels, ketuk pesawat kertas lalu Salin tautan.', 'Tempel di sini.', 'Simpan MP4, atau pilih audio kalau hanya perlu suaranya.'],
        u: 'instagram.com/reel/… dan link /share/reel/… dari aplikasi.',
        r: 'Satu MP4 vertikal. Teks dan stiker yang ditambahkan di Instagram tetap menjadi bagian gambar.',
        q: [
            ['Musiknya ikut tersimpan?', 'Ya, kalau Reels itu bersuara untuk semua orang. Beberapa lagu dibisukan di negara tertentu.'],
            ['Bisa download semua Reels satu akun?', 'Tidak sekaligus. Tempel beberapa link Reels, satu per baris.'],
        ],
    },
    yt: {
        h: 'Download Video YouTube',
        d: 'Cari di YouTube atau tempel link, lalu simpan videonya sebagai MP4 atau suaranya saja sebagai MP3. Bisa untuk video biasa, Shorts, dan playlist publik.',
        l: 'Cari judulnya atau tempel link, pilih kualitas, lalu simpan videonya atau suaranya saja.',
        s: ['Ketik judul di kolom pencarian atau tempel link YouTube.', 'Pilih video atau audio, lalu kualitasnya.', 'Mulai unduhan dan biarkan halaman tetap terbuka sampai file tersimpan.'],
        u: 'Pakai link satu video: youtube.com/watch, youtu.be, Shorts, atau siaran langsung yang sudah selesai. Kalau yang ditempel link playlist publik, daftar videonya akan muncul dan kamu tinggal mencentang. Link halaman channel tidak bisa karena tidak jelas video mana yang dimaksud.',
        r: 'Video berupa MP4 dengan suara. Untuk audio, pilihannya MP3, M4A, Opus, atau WAV. YouTube menyimpan gambar kualitas tinggi dan suara secara terpisah, jadi keduanya digabung dulu. Untuk video panjang, tunggu sebentar.',
        q: [
            ['Kenapa tidak ada 1080p atau 4K?', 'Yang bisa disimpan hanya kualitas yang ada di YouTube. Video yang baru diunggah biasanya masih kualitas rendah dan baru tajam beberapa jam kemudian.'],
            ['Bisa ambil musiknya saja?', 'Bisa, ganti ke audio sebelum mulai. File MP3 bisa diputar di hampir semua perangkat.'],
            ['Filenya ada di mana di HP?', 'Di Android biasanya di folder Download. Di iPhone ada di aplikasi File; ketuk Bagikan lalu “Simpan Video” untuk memindahkannya ke Foto.'],
            ['Perlu akun?', 'Video publik tidak butuh akun YouTube. FreeSaveVideo mungkin meminta kamu masuk sebelum mengunduh.'],
        ],
        g: {
            t: 'Cara download video YouTube',
            d: 'Memilih video atau audio, menentukan kualitas, dan mengatasi link YouTube yang gagal.',
            p: [
                ['Pilih kualitas berapa?', 'Untuk HP, 720p sudah cukup dan jauh lebih hemat ruang. Untuk layar besar, pilih 1080p ke atas. Di kualitas tinggi, YouTube memisahkan gambar dan suara, jadi perlu waktu sebentar untuk menggabungkannya.'],
                ['Link berisi playlist', 'Kalau alamat disalin saat menonton playlist, akan ada &list=. Kamu bisa mengambil video itu saja atau membuka seluruh daftarnya.'],
                ['Yang tidak bisa diunduh', 'Video privat, video khusus anggota channel, dan siaran langsung yang belum selesai.'],
            ],
        },
    },
    yts: {
        h: 'Download YouTube Shorts',
        d: 'Download YouTube Shorts ke MP4 vertikal atau ambil audionya saja. Bisa pakai link /shorts/ atau youtu.be.',
        l: 'Tempel link Shorts, pilih video atau audio, lalu simpan.',
        s: ['Di Shorts, ketuk Bagikan lalu Salin link.', 'Tempel di sini dan pilih kualitas atau audio saja.', 'Simpan filenya setelah siap.'],
        u: 'youtube.com/shorts/… serta link youtu.be atau watch dari video yang sama.',
        r: 'MP4 vertikal dengan suara. Kalau gambar dan suara terpisah, keduanya digabung dulu.',
        q: [
            ['Kenapa tidak ada 1080p?', 'Yang muncul adalah kualitas yang ada di YouTube. Banyak Shorts diunggah dengan resolusi lebih rendah, dan yang baru tayang mungkin masih diproses.'],
            ['Bisa simpan lagunya saja?', 'Bisa menyimpan seluruh suara Shorts. Kalau ada yang bicara di atas lagu, suaranya ikut.'],
        ],
        g: {
            t: 'Cara download Shorts dari YouTube',
            d: 'Menyalin link Shorts dari aplikasi atau browser dan menyimpannya ke HP.',
            p: [
                ['Salin sebelum menggeser', 'Di browser, alamatnya berubah setiap pindah Shorts. Salin saat video yang kamu mau sedang tampil.'],
                ['Sebelum mengunggah ulang', 'Mengunduh Shorts orang lain tidak berarti boleh mengunggahnya di tempat lain. Minta izin dulu ke pembuatnya.'],
            ],
        },
    },
    ytl: {
        h: 'Download Playlist YouTube',
        d: 'Tempel playlist YouTube publik, centang videonya, dan download ke MP4 atau audio tanpa menyalin link satu-satu.',
        l: 'Tempel link playlist publik dan pilih video yang ingin disimpan.',
        s: ['Buka playlist dan salin alamatnya yang berisi list=.', 'Tempel di sini dan periksa video yang ditemukan.', 'Centang videonya, pilih format, lalu mulai.'],
        u: 'youtube.com/playlist?list=… dan video yang dibuka dari playlist (watch?v=…&list=…).',
        r: 'Satu file per video. Kalau ada yang tidak tersedia, sisanya tetap jalan.',
        q: [
            ['Bisa untuk “Tonton Nanti” atau playlist privat?', 'Tidak, karena hanya kamu yang bisa melihatnya. Ubah dulu ke Publik atau Tidak publik, lalu salin ulang linknya.'],
            ['Bisa download satu channel?', 'Tidak lewat link channel. Cari daftarnya di tab “Playlist”.'],
        ],
    },
    fb: {
        h: 'Download Video Facebook',
        d: 'Download video dan Reels publik Facebook ke MP4, versi HD kalau ada. Bisa link fb.watch, tanpa akun Facebook.',
        l: 'Tempel link video atau Reels publik dari Facebook dan simpan sebagai MP4.',
        s: ['Di Facebook, ketuk Bagikan lalu Salin tautan.', 'Tempel di sini, link fb.watch juga bisa.', 'Simpan file MP4.'],
        u: 'Video dari halaman dan profil, Reels, serta link facebook.com/share/…, asalkan postingannya publik.',
        r: 'Versi HD kalau Facebook punya, kalau tidak ya satu-satunya versi yang ada.',
        q: [
            ['Bisa download video dari grup privat?', 'Tidak. Untuk menontonnya perlu akunmu, sedangkan di sini tidak ada login atas namamu.'],
            ['Bagaimana tahu videonya publik?', 'Buka di jendela penyamaran. Kalau bisa diputar tanpa diminta login, berarti bisa diunduh.'],
        ],
        g: {
            t: 'Cara download video dari Facebook',
            d: 'Mengecek apakah video FB publik, menyalin linknya di HP atau laptop, lalu menyimpannya.',
            p: [
                ['Lihat ikon di samping tanggal', 'Ikon bola dunia berarti publik. Ikon orang atau gembok berarti penontonnya dibatasi.'],
                ['Mengambil link di laptop', 'Klik tanggal postingan. Alamatnya harus berisi /videos/, /reel/, atau /share/. Kalau hanya facebook.com, kamu masih di beranda.'],
            ],
        },
    },
    x: {
        h: 'Download Video dan GIF dari X (Twitter)',
        d: 'Download video, GIF, dan gambar dari postingan X (Twitter). Kalau isinya beberapa, pilih yang kamu mau.',
        l: 'Tempel link postingan X untuk menyimpan video, GIF, atau gambarnya.',
        s: ['Ketuk ikon bagikan di postingan dan salin linknya.', 'Tempel link x.com atau twitter.com di sini.', 'Kalau ada beberapa media, pilih lalu simpan.'],
        u: 'Link satu postingan yang berisi /status/ dan angka. Profil dan hasil pencarian tidak bisa.',
        r: 'MP4 dengan bitrate tertinggi yang disediakan X. “GIF” di X sebenarnya video pendek tanpa suara.',
        q: [
            ['Kenapa postingan sensitif gagal?', 'Sebagian postingan seperti itu hanya ditampilkan X untuk yang sudah login. Kalau tidak terlihat di jendela penyamaran, di sini juga mungkin tidak terbaca.'],
            ['Bagaimana dengan akun yang digembok?', 'Tidak bisa. Hanya pengikut yang disetujui yang bisa melihatnya.'],
        ],
        g: {
            t: 'Cara download video dari X (Twitter)',
            d: 'Mengambil link postingan asli, memilih dari beberapa video, dan menyimpan GIF.',
            p: [
                ['Buka postingan aslinya', 'Kalau videonya ada di postingan yang dikutip, buka dulu postingan itu. Link dari pengutipnya bisa menghasilkan gambar lain.'],
                ['Kalau butuh file GIF asli', 'X menyimpan GIF sebagai MP4, jadi yang didapat video. Kebanyakan aplikasi chat bisa mengirimnya langsung. Untuk .gif, perlu alat konversi.'],
            ],
        },
    },
    pin: { g: {
        t: 'Cara menyimpan video Pinterest ke perangkat',
        d: 'Membedakan Pin video dan Pin gambar, lalu menyimpan filenya ke galeri.',
        p: [
            ['Ada tombol putarnya?', 'Pin video menampilkan durasi di pojok. Kalau hanya gambar yang mengarah ke situs lain, buka situs itu dan salin link videonya di sana.'],
            ['“Simpan” bukan berarti mengunduh', 'Tombol merah Pinterest hanya memasukkan Pin ke papan. Untuk mendapatkan filenya, salin link Pin lalu tempel di sini.'],
        ],
    } },
    rd: { g: {
        t: 'Cara download video Reddit dengan suara',
        d: 'Kenapa video Reddit yang disimpan sering bisu dan link mana yang harus disalin.',
        p: [
            ['Kenapa suaranya hilang', 'Reddit menyimpan gambar dan suara di file terpisah. Kalau videonya disimpan langsung, yang didapat hanya gambar. Dengan link postingan, keduanya digabung.'],
            ['Link yang harus disalin', 'Ketuk Share di postingan lalu Copy link. Alamat v.redd.it saja tidak menuju ke suaranya.'],
        ],
    } },
    sn: {
        h: 'Download Spotlight dan Story Snapchat',
        d: 'Simpan video Spotlight dan Story publik Snapchat sebagai MP4 atau JPG. Cukup dengan linknya.',
        l: 'Tempel link Spotlight atau Story publik Snapchat dan simpan yang kamu suka.',
        s: ['Di Snapchat, ketuk bagikan dan salin linknya.', 'Tempel di sini.', 'Kalau Story, centang Snap yang ingin disimpan.'],
        u: 'Spotlight, profil publik yang punya Story (snapchat.com/add/…), dan link t.snapchat.com.',
        r: 'Video berupa MP4, foto berupa JPG.',
        q: [
            ['Bisa menyimpan Snap kiriman teman?', 'Tidak. Snap pribadi dan chat tidak punya link publik.'],
            ['Kenapa Story-nya kosong?', 'Story hilang setelah beberapa waktu. Yang bisa disimpan hanya Snap yang masih tayang.'],
        ],
        g: {
            t: 'Cara download video dari Snapchat',
            d: 'Apa saja yang publik di Snapchat dan cara menyimpannya sebelum hilang.',
            p: [
                ['Yang termasuk publik', 'Spotlight dan Story dari profil publik bisa dibuka di browser apa pun. Story khusus teman tidak bisa.'],
                ['Jangan ditunda', 'Link Story menampilkan apa yang sedang tayang saat itu. Kalau suka satu Snap, simpan di hari yang sama.'],
            ],
        },
    },
    vm: {
        h: 'Download Video Vimeo',
        d: 'Download video Vimeo dari vimeo.com, pemutar yang disematkan, atau link tidak terdaftar. Pilih kualitasnya lalu simpan.',
        l: 'Tempel link video Vimeo dan simpan untuk ditonton offline.',
        s: ['Salin alamat video atau pakai tombol bagikan.', 'Tempel di sini dan lihat pilihan kualitasnya.', 'Pilih salah satu lalu simpan.'],
        u: 'vimeo.com/angka, player.vimeo.com/video/angka, dan link tidak terdaftar dengan kode lengkapnya.',
        r: 'MP4 langsung kalau ada. Kalau hanya ada streaming, gambar dan suaranya digabung jadi satu file.',
        q: [
            ['Di situs lain bisa diputar, di sini gagal.', 'Pemiliknya mungkin hanya mengizinkan pemutaran di situsnya sendiri. Di tempat lain Vimeo akan menolaknya.'],
            ['Bagaimana dengan video berkata sandi atau sewaan?', 'Tidak bisa diunduh di sini.'],
        ],
        g: {
            t: 'Cara download video dari Vimeo',
            d: 'Menemukan link video Vimeo yang disematkan di situs lain dan menjaga kode link tidak terdaftar.',
            p: [
                ['Video yang disematkan di situs lain', 'Klik ikon pesawat kertas di pemutarnya. Kalau diizinkan pemiliknya, link vimeo.com akan muncul.'],
                ['Kode di ujung link', 'Pada vimeo.com/123456789/abcdef, bagian terakhir wajib ada. Tanpa itu, Vimeo menjawab videonya tidak ada.'],
            ],
        },
    },
    sc: {
        h: 'Download Lagu SoundCloud',
        d: 'Download lagu publik SoundCloud sebagai file audio. Bisa untuk link privat dan on.soundcloud.com.',
        l: 'Tempel link lagu SoundCloud dan simpan sebagai file audio.',
        s: ['Buka lagunya, ketuk Share, lalu salin link.', 'Tempel di sini.', 'Simpan filenya.'],
        u: 'soundcloud.com/artis/lagu, link on.soundcloud.com, dan link privat dengan kode s-. Playlist dan album tidak didukung.',
        r: 'MP3 kalau disediakan SoundCloud. Kalau tidak, streaming audionya digabung menjadi satu file.',
        q: [
            ['Kenapa hanya 30 detik?', 'Lagu itu khusus pelanggan SoundCloud Go+. Tanpa langganan hanya ada cuplikan, di sini pun sama.'],
            ['Bisa download satu playlist?', 'Tidak lewat link playlist. Tempel link lagunya, satu per baris.'],
        ],
        g: {
            t: 'Cara download lagu dari SoundCloud',
            d: 'Mengecek apakah artisnya menyediakan download dan memakai link privat dengan benar.',
            p: [
                ['Mungkin bisa langsung diunduh', 'Beberapa artis mengaktifkan “Download file” di menu “More”. Kalau ada, pakai itu karena kamu mendapat file aslinya.'],
                ['Link privat', 'Berakhir dengan s- dan sebuah kode. Tempel sampai lengkap, kalau tidak SoundCloud bilang lagunya tidak ditemukan.'],
            ],
        },
    },
    mg: {
        h: 'Download Gambar Gratis dari Magnific',
        d: 'Simpan foto, gambar AI, dan pratinjau video yang dibagikan gratis di Magnific (dulu Freepik). Cukup tempel link halamannya. File Premium tidak termasuk.',
        l: 'Menemukan foto atau klip gratis di Magnific? Tempel link halamannya, lalu simpan gambar atau pratinjau videonya.',
        s: ['Buka file yang ditandai gratis. Alamatnya memuat “free-”.', 'Tempel link halaman itu di sini.', 'Kalau Magnific memblokir akses, buka halamannya di Chrome atau Edge dan pakai ekstensi FreeSaveVideo. Untuk video, putar dulu.', 'Simpan gambar atau pratinjaunya, dan cek apakah nama pembuatnya harus dicantumkan.'],
        u: 'Halaman foto, gambar AI, vektor, PSD, dan video gratis di magnific.com. Link langsung ke gambar atau video Magnific dan link magnific.ai yang lama juga bisa.',
        r: 'Kamu mendapat apa yang tampil di halaman: satu gambar atau klip pratinjau. Untuk vektor dan PSD, yang tersimpan adalah gambar pratinjau, bukan file yang bisa diedit.',
        q: [
            ['Apakah Magnific sama dengan Freepik?', 'Ya, Freepik berganti nama menjadi Magnific. Alat pembesar gambar yang lama di magnific.ai masih berjalan terpisah untuk pengguna lamanya.'],
            ['Bisa unduh file Premium?', 'Tidak. File yang butuh langganan, kredit, atau login tidak bisa diunduh.'],
            ['Harus mencantumkan nama pembuat?', 'Sering kali ya. Ketentuannya tertulis di halaman file dan tidak berubah walaupun disimpan lewat sini.'],
        ],
    },
};

export default copy;
