import type { PlatformCopySet } from './types';

const copy: PlatformCopySet = {
    wx: {
        h: 'Télécharger les vidéos d’un article WeChat',
        d: 'Enregistrez en MP4 les vidéos d’un article WeChat public. Collez le lien mp.weixin.qq.com et choisissez celles qui vous intéressent.',
        l: 'Collez le lien d’un article WeChat : les vidéos qu’il contient s’affichent en liste, il ne reste qu’à cocher celles à garder.',
        s: ['Dans WeChat, ouvrez l’article, touchez ⋯ puis « Copier le lien ».', 'Collez le lien ici et attendez la liste des vidéos.', 'Cochez les vidéos voulues et enregistrez-les en MP4.'],
        u: 'Les articles de comptes officiels (mp.weixin.qq.com/s/…) et les liens de partage WeChat Channels.',
        r: 'Un fichier MP4 par vidéo. Un lien Channels correspond à une seule vidéo.',
        q: [
            ['Faut-il un compte WeChat ?', 'Pas pour télécharger. Il suffit que l’article s’ouvre dans un navigateur sans connexion.'],
            ['Pourquoi une vidéo de l’article manque-t-elle ?', 'Seules les vidéos intégrées à la page sont détectées. Celles que l’auteur a supprimées ou qui ouvrent une autre application n’apparaissent pas.'],
        ],
        g: {
            t: 'Comment enregistrer les vidéos d’un article WeChat',
            d: 'Copiez le bon lien d’article WeChat, choisissez parmi plusieurs vidéos et comprenez pourquoi l’une d’elles manque.',
            p: [
                ['Copier le lien de l’article', 'Le menu ⋯ se trouve en haut à droite. L’adresse copiée doit commencer par mp.weixin.qq.com/s. Une capture d’écran ou un message transféré ne suffit pas.'],
                ['Vérifier que l’article est public', 'Ouvrez le lien dans une fenêtre de navigation privée. Si la vidéo s’y lit, elle peut être enregistrée.'],
            ],
        },
    },
    wb: {
        h: 'Télécharger une vidéo Weibo',
        d: 'Téléchargez les vidéos publiques de Weibo à partir d’un lien weibo.com, m.weibo.cn ou t.cn, dans la meilleure version MP4 proposée.',
        l: 'Collez le lien d’une publication Weibo pour enregistrer sa vidéo en MP4. Les liens courts t.cn sont acceptés.',
        s: ['Ouvrez la publication et copiez son lien depuis le menu de partage.', 'Collez-le ici. Un lien court est suivi jusqu’à la publication d’origine.', 'Enregistrez le MP4.'],
        u: 'Publications et pages vidéo de weibo.com, version mobile m.weibo.cn et liens courts t.cn.',
        r: 'Weibo conserve souvent plusieurs versions d’une vidéo. La plus grande ou la mieux encodée est retenue.',
        q: [
            ['Je ne lis pas le chinois. Où est le lien ?', 'Sur le lecteur, cherchez « 复制视频地址 », qui signifie « copier l’adresse de la vidéo ». Vous pouvez aussi copier l’adresse affichée par le navigateur.'],
            ['Le lien marchait hier et plus aujourd’hui.', 'Les adresses vidéo de Weibo expirent. Rouvrez la publication et copiez un nouveau lien.'],
        ],
        g: {
            t: 'Comment télécharger une vidéo Weibo',
            d: 'Où trouver le lien d’une vidéo sur Weibo sans lire le chinois, et que faire quand il a expiré.',
            p: [
                ['Le bon bouton', 'Survolez la vidéo : « 复制视频地址 » copie son adresse. Sur mobile, touchez partager, puis l’icône en forme de maillon.'],
                ['Les liens qui ne mènent à aucune vidéo', 'Un profil, un fil de commentaires ou une recherche ne conviennent pas. Ouvrez d’abord la publication.'],
            ],
        },
    },
    tt: {
        h: 'Télécharger une vidéo Toutiao',
        d: 'Enregistrez en MP4 les vidéos publiques de Toutiao (今日头条), l’application d’actualités chinoise. Un lien du navigateur ou de l’app suffit.',
        l: 'Collez le lien d’une vidéo de Toutiao, le portail d’actualités chinois, et enregistrez-la en MP4.',
        s: ['Ouvrez la vidéo sur Toutiao et copiez le lien.', 'Collez-le ici.', 'Enregistrez le MP4.'],
        u: 'Les pages d’une seule vidéo sur toutiao.com et m.toutiao.com. La page d’accueil et les résultats de recherche ne conviennent pas.',
        r: 'Un MP4 avec le son, dans la meilleure version proposée par Toutiao. Beaucoup de vidéos n’en ont qu’une.',
        q: [
            ['Faut-il un compte Toutiao ?', 'Non, si la vidéo se lit dans le navigateur sans connexion.'],
            ['Pourquoi la vidéo est-elle introuvable ?', 'Elle a peut-être été supprimée, ou le lien mène à un article sans vidéo. Vérifiez qu’elle se lit encore sur la page.'],
        ],
        g: {
            t: 'Comment télécharger une vidéo Toutiao',
            d: 'Copiez le lien d’une vidéo Toutiao depuis le site ou l’application et enregistrez-la en MP4.',
            p: [
                ['Ouvrir la vidéo avant de copier', 'L’accueil et les rubriques de Toutiao affichent de nombreuses vidéos. Entrez dans celle qui vous intéresse, puis copiez l’adresse ou utilisez le bouton de partage.'],
                ['Une seule qualité proposée', 'C’est courant : beaucoup de vidéos ont été publiées dans une seule définition. S’il y en a plusieurs, la meilleure est choisie.'],
            ],
        },
    },
    tk: {
        h: 'Télécharger une vidéo TikTok sans filigrane',
        d: 'Téléchargez une vidéo TikTok en MP4 sans le logo quand une version propre existe. Fonctionne aussi avec les publications photo.',
        l: 'Collez le lien d’un TikTok pour l’enregistrer sans le logo qui se déplace à l’écran, dès lors que cette version existe.',
        s: ['Dans TikTok, touchez « Partager » puis « Copier le lien ».', 'Collez le lien ici.', 'Enregistrez la vidéo, ou choisissez les images s’il s’agit d’un diaporama.'],
        u: 'Liens de vidéos (/@nom/video/…), liens courts vm.tiktok.com et vt.tiktok.com, publications photo.',
        r: 'Un MP4 avec le son, ou les images séparées pour une publication photo.',
        q: [
            ['Le filigrane disparaît-il toujours ?', 'Celui de TikTok, oui, si une copie propre est disponible. Un logo ajouté par l’auteur au montage fait partie de l’image et reste.'],
            ['Peut-on télécharger un TikTok privé ?', 'Non. La vidéo doit être visible sans connexion.'],
        ],
        g: {
            t: 'Comment télécharger un TikTok sur téléphone ou ordinateur',
            d: 'Copiez le lien d’un TikTok, enregistrez-le et retrouvez-le dans votre galerie.',
            p: [
                ['Retrouver la vidéo dans la galerie', 'Sur Android, elle apparaît en général dans l’album Téléchargements. Sur iPhone, elle va dans Fichiers : ouvrez-la, touchez partager, puis « Enregistrer la vidéo ».'],
                ['Le lien renvoie une erreur', 'Vérifiez qu’il ne s’agit pas du lien du profil. Pour un ancien lien court, rouvrez la vidéo et recopiez-le. Certaines vidéos sont limitées à quelques pays.'],
            ],
        },
    },
    tkl: {
        h: 'Télécharger une playlist TikTok',
        d: 'Ouvrez une playlist ou une collection TikTok publique, choisissez les vidéos et téléchargez-les à la suite.',
        l: 'Collez le lien d’une playlist TikTok publique et cochez les vidéos à garder, sans copier chaque lien.',
        s: ['Ouvrez la playlist dans TikTok et copiez son lien.', 'Collez-le ici pour afficher les vidéos.', 'Décochez celles dont vous n’avez pas besoin et lancez le téléchargement.'],
        u: 'Playlists publiques (/playlist/…) et collections partagées. Vous pouvez aussi coller plusieurs liens de vidéos, un par ligne.',
        r: 'Chaque vidéo est téléchargée séparément, avec son titre. En cas d’échec, vous relancez seulement celle qui pose problème.',
        q: [
            ['Peut-on télécharger tout un profil ?', 'Pas avec le lien du profil, qui n’est pas une liste définie. Utilisez une playlist du créateur ou collez les liens des vidéos.'],
            ['Pourquoi manque-t-il des vidéos ?', 'Les vidéos supprimées, privées ou bloquées dans un pays n’apparaissent pas, même si TikTok les compte dans le total.'],
        ],
        g: {
            t: 'Comment télécharger plusieurs TikTok à la fois',
            d: 'Deux méthodes pour enregistrer une série de TikTok : le lien d’une playlist ou une liste de liens.',
            p: [
                ['Trouver les playlists d’un créateur', 'Elles sont affichées en haut du profil, au-dessus des vidéos. Tous les créateurs n’en ont pas. Ouvrez-en une et copiez le lien de partage.'],
                ['Pas de playlist ? Collez plusieurs liens', 'Rassemblez les liens dans une note, un par ligne, puis collez le tout. Essayez d’abord avec deux ou trois vidéos.'],
            ],
        },
    },
    tka: {
        h: 'Télécharger le son d’un TikTok',
        d: 'Gardez uniquement la musique ou la voix d’un TikTok. Collez le lien de la vidéo et choisissez l’audio.',
        l: 'Passez en mode audio, collez le lien d’un TikTok et enregistrez seulement le son.',
        s: ['Copiez le lien de la vidéo dans TikTok.', 'Choisissez le mode audio dans les réglages, puis collez le lien.', 'Enregistrez le fichier audio.'],
        u: 'Il faut le lien d’une vidéo. La page d’un son (/music/…) ne convient pas : ouvrez une vidéo qui l’utilise.',
        r: 'Le fichier garde le format fourni par TikTok, en général M4A ou MP3. Une conversion ultérieure n’améliore pas la qualité.',
        q: [
            ['Vais-je obtenir la chanson entière ?', 'Non, seulement l’extrait entendu dans la vidéo.'],
            ['Pourquoi le fichier est-il muet ?', 'TikTok coupe le son de certaines vidéos pour des raisons de droits. Si vous n’entendez rien dans l’application, le fichier sera muet aussi.'],
        ],
        g: {
            t: 'Comment récupérer le son d’un TikTok',
            d: 'Extrayez le son d’un TikTok, distinguez son original et musique, et utilisez-le comme sonnerie.',
            p: [
                ['Son original ou chanson ?', 'Avec un « son original », vous obtenez la voix et tout ce que l’on entend. Avec un titre du catalogue, vous obtenez l’extrait de la chanson.'],
                ['En faire une sonnerie', 'Sur Android, sélectionnez le fichier dans les réglages de son. Sur iPhone, il faut passer par GarageBand et l’exporter comme sonnerie.'],
            ],
        },
    },
    dy: {
        h: 'Télécharger une vidéo Douyin sans filigrane',
        d: 'Téléchargez des vidéos Douyin, le TikTok chinois, sans installer l’application. Collez un lien v.douyin.com et gardez le MP4.',
        l: 'Collez un lien Douyin, la version chinoise de TikTok, et enregistrez la vidéo en MP4. Ni application ni numéro chinois.',
        s: ['Copiez le lien avec le bouton de partage de Douyin. Le texte chinois autour ne gêne pas.', 'Collez l’ensemble ici.', 'Enregistrez la vidéo en MP4.'],
        u: 'Liens courts v.douyin.com et pages d’une vidéo ou d’une note (/video/…, /note/…).',
        r: 'Un MP4 sans le logo Douyin quand cette copie existe. Les sous-titres de l’auteur font partie de l’image.',
        q: [
            ['Un lien TikTok fonctionne-t-il ici ?', 'Douyin et TikTok sont deux plateformes distinctes. Pour TikTok, utilisez sa propre page.'],
            ['Est-ce que cela marche hors de Chine ?', 'En général oui. Certaines vidéos sont limitées à une région ou réservées aux amis.'],
        ],
        g: {
            t: 'Comment télécharger une vidéo Douyin sans parler chinois',
            d: 'Sur quel bouton appuyer dans Douyin et quelles pages éviter.',
            p: [
                ['Où appuyer', 'La flèche à droite ouvre le partage. Choisissez « 复制链接 » (copier le lien). Sur le site, cliquez sur la vidéo jusqu’à voir /video/ suivi d’un numéro dans l’adresse.'],
                ['Les adresses à éviter', 'Si l’adresse contient « search » ou « jingxuan », c’est une page de recherche ou de recommandations. Ouvrez la vidéo, puis copiez de nouveau.'],
            ],
        },
    },
    dya: {
        h: 'Télécharger le son d’une vidéo Douyin',
        d: 'Récupérez la musique ou la voix d’une vidéo Douyin dans un fichier audio, directement depuis le navigateur.',
        l: 'Passez en mode audio, collez le lien d’une vidéo Douyin et ne gardez que le son.',
        s: ['Copiez le lien de la vidéo dans Douyin.', 'Activez le mode audio et collez le lien.', 'Enregistrez le fichier, nommé d’après la vidéo.'],
        u: 'Les mêmes liens que pour la vidéo : v.douyin.com, /video/… et /note/….',
        r: 'Toute la bande-son. Si quelqu’un parle sur la musique, les deux restent dans le même fichier.',
        q: [
            ['Peut-on séparer la voix et la musique ?', 'Pas ici. Le son est conservé tel qu’il a été mixé.'],
            ['Le lien d’une chanson Douyin suffit-il ?', 'Non. Ouvrez une vidéo qui utilise cette chanson et copiez son lien.'],
        ],
        g: {
            t: 'Comment garder la musique d’une vidéo Douyin',
            d: 'Récupérez le son d’un Douyin et retrouvez le titre de la chanson.',
            p: [
                ['Identifier le morceau', 'Le titre défile près du disque qui tourne, en bas à droite. « 原声 » signifie qu’il s’agit du son original de l’auteur et non d’une chanson publiée.'],
                ['Choisir une vidéo sans commentaire', 'Le même morceau sert souvent dans des centaines de vidéos. Prenez-en une où personne ne parle : le résultat sera bien plus net.'],
            ],
        },
    },
    dyl: {
        h: 'Télécharger une collection Douyin',
        d: 'Ouvrez une collection (合集) Douyin, cochez les épisodes et téléchargez-les ensemble en MP4.',
        l: 'Les mini-séries Douyin sont souvent réunies dans une collection. Collez son lien et choisissez les épisodes à garder.',
        s: ['Copiez le lien de la collection ou d’un de ses épisodes.', 'Collez-le ici et parcourez la liste.', 'Cochez les épisodes et lancez le téléchargement.'],
        u: 'Liens de collection, ou vidéo qui en fait partie quand Douyin publie cette information.',
        r: 'Un MP4 par épisode. Un épisode en échec peut être relancé seul.',
        q: [
            ['Obtient-on toujours toute la collection ?', 'Vous obtenez les épisodes que Douyin affiche à ce moment-là. Les épisodes payants ou supprimés n’apparaissent pas.'],
            ['Puis-je ne prendre que quelques épisodes ?', 'Oui, décochez les autres avant de commencer.'],
        ],
        g: {
            t: 'Comment télécharger une série Douyin complète',
            d: 'Reconnaître une collection Douyin et enregistrer les épisodes dans l’ordre.',
            p: [
                ['Reconnaître une collection', 'Un bandeau « 合集 » avec le nombre d’épisodes s’affiche sous la vidéo. Sans ce bandeau, la vidéo est isolée.'],
                ['Garder le bon ordre', 'Les fichiers portent le titre de chaque vidéo, qui n’indique pas toujours le numéro. Pour une longue série, procédez par petits lots.'],
            ],
        },
    },
    bl: {
        h: 'Télécharger une vidéo Bilibili',
        d: 'Téléchargez des vidéos Bilibili publiques avec un lien BV ou b23.tv, une partie à la fois ou toute une collection.',
        l: 'Collez le lien d’une vidéo Bilibili. Si elle comporte plusieurs parties, vous choisissez celles à enregistrer.',
        s: ['Copiez l’adresse de la vidéo ou le lien b23.tv de l’application.', 'Collez-le ici et choisissez les parties, s’il y en a plusieurs.', 'Prenez une qualité disponible et enregistrez.'],
        u: 'bilibili.com/video/BV…, liens courts b23.tv et vidéos en plusieurs parties (?p=2).',
        r: 'Un fichier avec image et son réunis, car Bilibili les stocke séparément.',
        q: [
            ['Pourquoi pas de 1080p ou de 4K ?', 'Bilibili réserve certaines qualités aux membres connectés ou payants. Seules celles offertes sans compte sont proposées ici.'],
            ['Les commentaires qui défilent sont-ils enregistrés ?', 'Non. Les « danmaku » sont affichés par le lecteur et ne font pas partie de la vidéo.'],
        ],
        g: {
            t: 'Comment télécharger une vidéo Bilibili',
            d: 'Vidéo seule, parties ou collection : comment s’y retrouver sur Bilibili et repérer ce qui exige un compte.',
            p: [
                ['Parties et collections', 'La liste à droite du lecteur indique « 视频选集 » pour les parties d’une même vidéo et « 合集 » pour des vidéos regroupées. Vous pouvez choisir dans les deux cas.'],
                ['Ce qui ne peut pas être enregistré', 'Cours payants, animés réservés aux membres et vidéos verrouillées exigent un compte. Faites le test en navigation privée.'],
            ],
        },
    },
    bll: {
        h: 'Télécharger une collection ou une liste Bilibili',
        d: 'Téléchargez plusieurs parties, une collection ou une liste Bilibili publique en une fois. Collez un lien et cochez les vidéos.',
        l: 'Collez le lien d’une collection, d’une liste ou d’une vidéo en plusieurs parties et ne téléchargez que ce que vous cochez.',
        s: ['Copiez le lien de la collection ou d’une de ses vidéos.', 'Collez-le ici pour charger la liste.', 'Cochez les vidéos et ajoutez-les à la file.'],
        u: 'Vidéos en plusieurs parties, collections (合集) et listes publiques d’un utilisateur.',
        r: 'Chaque partie est une tâche distincte, avec son titre. Vous pouvez en relancer une sans toucher aux autres.',
        q: [
            ['Faut-il chercher le lien de la collection ?', 'Pas toujours. Le lien d’une vidéo qui en fait partie suffit souvent.'],
            ['Et mes favoris ?', 'Seulement si le dossier est public et lisible sans connexion.'],
        ],
    },
    iq: {
        h: 'Télécharger une vidéo gratuite iQIYI',
        d: 'Enregistrez en MP4 les vidéos gratuites d’iQIYI, sans les publicités du lecteur. Les contenus VIP ne sont pas pris en charge.',
        l: 'Collez la page d’une vidéo gratuite iQIYI et obtenez un seul MP4, sans les publicités insérées par le lecteur.',
        s: ['Vérifiez que la vidéo se lit en entier sans connexion.', 'Copiez l’adresse iqiyi.com/v_….html et collez-la ici.', 'Patientez pendant l’assemblage, puis enregistrez.'],
        u: 'Pages d’une vidéo précise, avec « v_ » dans l’adresse.',
        r: 'Un MP4 du programme. iQIYI l’envoie en petits morceaux, réunis ici sans recompresser l’image.',
        q: [
            ['Peut-on télécharger une série VIP ?', 'Non. Les contenus VIP, payants ou protégés par DRM ne peuvent pas être enregistrés.'],
            ['La vidéo n’est pas disponible dans mon pays.', 'Beaucoup de titres iQIYI ne sont autorisés que dans certains pays. Si la lecture est bloquée chez vous, le téléchargement le sera aussi.'],
        ],
        g: {
            t: 'Comment télécharger une vidéo iQIYI',
            d: 'Vérifier qu’une vidéo iQIYI est gratuite, copier la bonne page et comprendre le temps d’attente.',
            p: [
                ['Gratuite ou VIP ?', 'L’étiquette « VIP » figure sur la vignette. Si la lecture s’arrête après quelques minutes d’essai, la suite est protégée.'],
                ['Copier la page de l’épisode', 'La fiche d’une série regroupe tous les épisodes. Lancez celui que vous voulez, puis copiez l’adresse.'],
            ],
        },
    },
    hk: {
        h: 'Télécharger une vidéo Haokan (Baidu)',
        d: 'Téléchargez les vidéos publiques de Haokan, la plateforme vidéo de Baidu. Collez un lien contenant vid et gardez le MP4.',
        l: 'Haokan est la plateforme de vidéos courtes de Baidu. Collez l’adresse d’une vidéo pour l’enregistrer en MP4.',
        s: ['Ouvrez la vidéo sur haokan.baidu.com.', 'Copiez l’adresse entière, numéro vid compris, et collez-la ici.', 'Enregistrez le MP4.'],
        u: 'Adresses du type haokan.baidu.com/v?vid=…. Le numéro vid désigne la vidéo.',
        r: 'Le meilleur MP4 que Haokan propose pour cette vidéo.',
        q: [
            ['J’ai trouvé la vidéo dans Baidu. Ce lien suffit-il ?', 'Non, c’est un lien de recherche. Ouvrez-le, puis copiez l’adresse haokan.baidu.com.'],
            ['Faut-il l’application Haokan ?', 'Non, tout se fait dans le navigateur.'],
        ],
        g: {
            t: 'Comment télécharger une vidéo Haokan',
            d: 'Repérez le numéro vid dans une adresse Haokan et enregistrez la vidéo Baidu en MP4.',
            p: [
                ['Tout tient au numéro vid', 'Dans haokan.baidu.com/v?vid=123…, ce numéro est la vidéo. S’il est coupé à la copie, il devient impossible de la retrouver.'],
                ['La vidéo a disparu', 'Baidu garde dans ses résultats des vidéos retirées par leur auteur. Si la page s’ouvre sans rien lire, cherchez une autre copie.'],
            ],
        },
    },
    ks: {
        h: 'Télécharger une vidéo Kuaishou',
        d: 'Téléchargez des vidéos Kuaishou à partir d’un lien v.kuaishou.com, en MP4 et sans filigrane quand cette version existe.',
        l: 'Collez un lien de partage Kuaishou et enregistrez la vidéo en MP4.',
        s: ['Dans Kuaishou, touchez la flèche de partage et copiez le lien.', 'Collez ici le texte entier.', 'Enregistrez le MP4 ou choisissez seulement le son.'],
        u: 'Liens v.kuaishou.com et pages kuaishou.com/short-video/….',
        r: 'Un MP4 nommé d’après le titre de la vidéo.',
        q: [
            ['Cela marche-t-il avec Kwai ?', 'Cette page concerne Kuaishou. L’application internationale Kwai utilise d’autres adresses, qui ne sont pas prises en charge ici.'],
            ['Puis-je coller plusieurs liens ?', 'Oui, un par ligne. Chaque vidéo aura sa propre tâche.'],
        ],
        g: {
            t: 'Comment télécharger une vidéo Kuaishou',
            d: 'Copiez un lien Kuaishou malgré le menu en chinois et enregistrez la vidéo sur votre téléphone.',
            p: [
                ['Le menu de partage', 'Repérez l’icône de maillon avec « 复制链接 ». Une phrase en chinois est copiée avec le lien : collez tout, sans rien couper.'],
                ['Une page de connexion s’affiche', 'Certaines vidéos ne sont visibles qu’avec un compte Kuaishou. Elles ne peuvent pas être lues de l’extérieur.'],
            ],
        },
    },
    nv: {
        h: 'Télécharger une vidéo NAVER',
        d: 'Téléchargez les Shorts et clips publics de NAVER avec un lien naver.me ou clip.naver.com, au format MP4.',
        l: 'Collez un lien NAVER Shorts ou NAVER Clip et enregistrez la vidéo en MP4.',
        s: ['Ouvrez la vidéo dans NAVER et touchez le partage (공유).', 'Copiez l’URL et collez-la ici.', 'Choisissez la qualité s’il y en a plusieurs, puis enregistrez.'],
        u: 'Liens courts naver.me, m.naver.com/shorts avec mediaId et clip.naver.com.',
        r: 'Un MP4 dans la meilleure qualité proposée par NAVER.',
        q: [
            ['Pourquoi mon lien NAVER Shorts échoue-t-il ?', 'S’il s’arrête à /shorts, c’est la page d’accueil. Le lien d’une vidéo contient mediaId ou commence par naver.me.'],
            ['NAVER TV et les directs fonctionnent-ils ?', 'Non, cette page est prévue pour les Shorts et les clips.'],
        ],
        g: {
            t: 'Comment télécharger une vidéo NAVER',
            d: 'Trouvez le bouton de partage de NAVER, copiez le lien du clip et enregistrez-le.',
            p: [
                ['Le partage en coréen', 'Le bouton s’appelle « 공유 » et la copie « URL 복사 ». Vous obtenez un lien court naver.me.'],
                ['Un clip dans un blog', 'Ouvrez d’abord le clip en plein écran, puis partagez-le. Le lien de l’article ne précise pas toujours quel clip vous voulez.'],
            ],
        },
    },
    xhs: {
        h: 'Télécharger vidéos et photos Xiaohongshu (RedNote)',
        d: 'Enregistrez les vidéos et albums photo de Xiaohongshu, aussi appelé RedNote. Liens xhslink.com acceptés.',
        l: 'Collez le lien d’une note Xiaohongshu (RedNote) et enregistrez la vidéo ou les photos de votre choix.',
        s: ['Sur la note, touchez partager et copiez le lien.', 'Collez tout le texte ici, le lien est reconnu automatiquement.', 'Enregistrez la vidéo ou cochez les photos.'],
        u: 'xhslink.com, xiaohongshu.com/explore/… et rednote.com. Gardez le xsec_token présent dans l’adresse.',
        r: 'MP4 pour les vidéos, JPG pour les photos. Une photo animée est enregistrée en vidéo quand la note la contient.',
        q: [
            ['Xiaohongshu et RedNote, est-ce la même chose ?', 'Oui. RedNote est le nom international de la même application.'],
            ['Pourquoi un ancien lien ne marche-t-il plus ?', 'Les liens contiennent un code qui expire. Rouvrez la note et copiez-en un nouveau.'],
        ],
        g: {
            t: 'Comment enregistrer vidéos et photos de Xiaohongshu',
            d: 'Obtenez un lien RedNote valable et téléchargez la vidéo ou l’album entier.',
            p: [
                ['Partager depuis l’application', 'L’adresse copiée dans le navigateur perd souvent son code d’accès. Le bouton de partage, lui, crée un lien complet.'],
                ['Vidéo ou photos en musique ?', 'Beaucoup de notes qui défilent toutes seules sont des photos avec un fond musical. Vous obtenez alors les images, pas un MP4.'],
            ],
        },
    },
    ig: {
        h: 'Télécharger vidéos et photos Instagram',
        d: 'Téléchargez vidéos, photos et carrousels de publications Instagram publiques. Collez le lien et choisissez, sans vous connecter.',
        l: 'Collez le lien d’une publication publique pour enregistrer sa vidéo ou ses photos. Dans un carrousel, prenez une seule image ou toutes.',
        s: ['Touchez l’avion en papier sous la publication, puis « Copier le lien ».', 'Collez-le ici.', 'Pour un carrousel, cochez ce que vous voulez, puis enregistrez.'],
        u: 'Publications (/p/), Reels (/reel/) et anciennes vidéos IGTV (/tv/). Le lien d’un profil n’indique pas quelle publication vous voulez.',
        r: 'MP4 avec le son pour les vidéos, JPG pour les photos.',
        q: [
            ['Puis-je télécharger depuis un compte privé que je suis ?', 'Non. Votre compte n’est pas utilisé ici : seules les publications visibles par tous sont accessibles.'],
            ['Cela marchait et maintenant cela échoue.', 'Instagram limite le nombre de consultations. Attendez quelques minutes, puis réessayez le même lien.'],
        ],
        g: {
            t: 'Comment télécharger une vidéo ou une photo Instagram',
            d: 'Copiez le lien d’une publication sur iPhone, Android ou PC et retrouvez ensuite le fichier.',
            p: [
                ['Depuis un ordinateur', 'Cliquez sur la date de la publication. La barre d’adresse affiche alors un lien contenant /p/ ou /reel/.'],
                ['La mettre dans Photos sur iPhone', 'Safari la range dans Fichiers, dossier Téléchargements. Ouvrez-la, touchez partager, puis « Enregistrer la vidéo ».'],
            ],
        },
    },
    igr: {
        h: 'Télécharger un Reel Instagram',
        d: 'Téléchargez un Reel Instagram public en MP4 avec le son. Collez le lien, sans application ni compte Instagram.',
        l: 'Collez le lien d’un Reel et enregistrez-le au format vertical, musique et voix comprises.',
        s: ['Sur le Reel, touchez l’avion en papier, puis « Copier le lien ».', 'Collez-le ici.', 'Enregistrez le MP4, ou choisissez l’audio pour ne garder que le son.'],
        u: 'instagram.com/reel/… et les liens /share/reel/… créés par l’application.',
        r: 'Un MP4 vertical. Les textes et stickers ajoutés dans Instagram font partie de l’image.',
        q: [
            ['La musique est-elle conservée ?', 'Oui, si le Reel a du son pour tout le monde. Certaines chansons sont coupées selon les pays.'],
            ['Peut-on prendre tous les Reels d’un compte ?', 'Pas d’un coup. Vous pouvez coller plusieurs liens de Reels, un par ligne.'],
        ],
    },
    yt: {
        h: 'Télécharger une vidéo YouTube',
        d: 'Cherchez sur YouTube ou collez un lien, puis enregistrez la vidéo en MP4 ou seulement le son en MP3. Vidéos, Shorts et playlists publiques.',
        l: 'Cherchez un titre ou collez un lien, choisissez la qualité et enregistrez la vidéo ou seulement le son.',
        s: ['Tapez un titre dans la barre de recherche ou collez un lien YouTube.', 'Choisissez vidéo ou audio, puis la qualité.', 'Lancez le téléchargement et gardez la page ouverte jusqu’à la fin.'],
        u: 'Les liens vers une vidéo précise fonctionnent : youtube.com/watch, youtu.be, Shorts et directs terminés. Le lien d’une playlist publique affiche la liste de ses vidéos, à cocher selon vos besoins. La page d’une chaîne n’indique pas quelle vidéo vous voulez.',
        r: 'La vidéo arrive en MP4 avec le son. Pour l’audio, vous avez le choix entre MP3, M4A, Opus et WAV. En haute qualité, YouTube sépare l’image et le son ; il faut les réunir, ce qui prend un peu de temps pour les longues vidéos.',
        q: [
            ['Pourquoi le 1080p ou la 4K n’apparaît pas ?', 'Seules les qualités disponibles sur YouTube peuvent être enregistrées. Une vidéo tout juste publiée commence souvent en basse qualité, puis s’améliore en quelques heures.'],
            ['Puis-je garder seulement la musique ?', 'Oui, passez en mode audio avant de commencer. Le MP3 se lit presque partout.'],
            ['Où est le fichier sur mon téléphone ?', 'Sur Android, en général dans le dossier Téléchargements. Sur iPhone, dans l’app Fichiers ; de là, Partager puis « Enregistrer la vidéo » l’envoie dans Photos.'],
            ['Faut-il un compte ?', 'Pas de compte YouTube pour les vidéos publiques. FreeSaveVideo peut vous demander de vous connecter avant le téléchargement.'],
        ],
        g: {
            t: 'Comment télécharger une vidéo YouTube',
            d: 'Vidéo ou audio, quelle qualité choisir et que faire quand un lien YouTube échoue.',
            p: [
                ['Quelle qualité choisir ?', 'Le 720p suffit sur un téléphone et prend bien moins de place. Préférez le 1080p ou plus pour un grand écran. En haute qualité, YouTube sépare l’image et le son, d’où une courte attente.'],
                ['Le lien contient une playlist', 'Si vous copiez l’adresse pendant la lecture d’une playlist, elle contient &list=. Vous pourrez prendre cette vidéo seule ou ouvrir toute la liste.'],
                ['Les vidéos impossibles à enregistrer', 'Les vidéos privées, réservées aux membres et les directs en cours ne sont pas disponibles.'],
            ],
        },
    },
    yts: {
        h: 'Télécharger un Short YouTube',
        d: 'Téléchargez un Short YouTube en MP4 vertical ou gardez seulement le son. Collez un lien /shorts/ ou youtu.be.',
        l: 'Collez le lien d’un Short, choisissez vidéo ou audio, puis enregistrez.',
        s: ['Sur le Short, touchez « Partager », puis « Copier le lien ».', 'Collez-le ici et choisissez la qualité ou l’audio seul.', 'Enregistrez le fichier une fois prêt.'],
        u: 'youtube.com/shorts/… et les liens youtu.be ou watch de la même vidéo.',
        r: 'Un MP4 vertical avec le son. Quand l’image et le son sont séparés, ils sont réunis avant l’enregistrement.',
        q: [
            ['Pourquoi le 1080p n’est-il pas proposé ?', 'La liste montre ce que YouTube possède. Beaucoup de Shorts ont été publiés dans une définition plus basse, et les plus récents sont encore en traitement.'],
            ['Puis-je garder seulement la chanson ?', 'Vous pouvez garder tout le son du Short. Une voix par-dessus la musique restera audible.'],
        ],
        g: {
            t: 'Comment télécharger un Short YouTube',
            d: 'Copiez le lien d’un Short dans l’application ou le navigateur et enregistrez-le sur votre téléphone.',
            p: [
                ['Attention au défilement', 'Dans le navigateur, l’adresse change à chaque Short. Copiez-la pendant que la bonne vidéo est à l’écran.'],
                ['Avant de le republier', 'Télécharger le Short de quelqu’un ne vous autorise pas à le publier ailleurs. Demandez l’accord de l’auteur.'],
            ],
        },
    },
    ytl: {
        h: 'Télécharger une playlist YouTube',
        d: 'Collez une playlist YouTube publique, cochez les vidéos et téléchargez-les en MP4 ou en audio, sans copier chaque lien.',
        l: 'Collez le lien d’une playlist publique et choisissez les vidéos à enregistrer.',
        s: ['Ouvrez la playlist et copiez son adresse, qui doit contenir list=.', 'Collez-la ici et vérifiez les vidéos trouvées.', 'Cochez celles à garder, choisissez le format et lancez la file.'],
        u: 'youtube.com/playlist?list=… et vidéos ouvertes depuis une playlist (watch?v=…&list=…).',
        r: 'Un fichier par vidéo. Si l’une est indisponible, les autres continuent.',
        q: [
            ['Et « À regarder plus tard » ou mes playlists privées ?', 'Non, vous êtes seul à les voir. Passez la playlist en « Publique » ou « Non répertoriée », puis recopiez le lien.'],
            ['Peut-on télécharger toute une chaîne ?', 'Pas avec le lien de la chaîne. Cherchez une liste dans l’onglet « Playlists ».'],
        ],
    },
    fb: {
        h: 'Télécharger une vidéo Facebook',
        d: 'Téléchargez les vidéos et Reels publics de Facebook en MP4, en HD si possible. Liens fb.watch acceptés, sans compte Facebook.',
        l: 'Collez le lien d’une vidéo ou d’un Reel public de Facebook et enregistrez-le en MP4.',
        s: ['Sur Facebook, touchez « Partager », puis « Copier le lien ».', 'Collez-le ici, les liens fb.watch aussi.', 'Enregistrez le MP4.'],
        u: 'Vidéos de pages et de profils, Reels et liens facebook.com/share/…, à condition que la publication soit publique.',
        r: 'La version HD si Facebook la propose, sinon la seule disponible.',
        q: [
            ['Et les vidéos d’un groupe privé ?', 'Non. Il faut votre compte pour les voir, et cette page ne se connecte pas à votre place.'],
            ['Comment savoir si une vidéo est publique ?', 'Ouvrez-la en navigation privée. Si elle se lit sans demander de connexion, elle peut être téléchargée.'],
        ],
        g: {
            t: 'Comment télécharger une vidéo Facebook',
            d: 'Vérifiez que la vidéo est publique, copiez son lien sur mobile ou PC et enregistrez-la.',
            p: [
                ['Regardez l’icône près de la date', 'Un globe signifie « Public ». Des silhouettes ou un cadenas indiquent que l’auteur a limité l’audience.'],
                ['Le lien sur ordinateur', 'Cliquez sur la date de la publication. L’adresse doit contenir /videos/, /reel/ ou /share/. Si elle affiche seulement facebook.com, vous êtes encore sur le fil d’actualité.'],
            ],
        },
    },
    x: {
        h: 'Télécharger une vidéo ou un GIF de X (Twitter)',
        d: 'Téléchargez vidéos, GIF et images de publications X (Twitter). S’il y en a plusieurs dans un post, choisissez.',
        l: 'Collez le lien d’un post X et enregistrez sa vidéo, son GIF ou ses images.',
        s: ['Touchez l’icône de partage du post, puis « Copier le lien ».', 'Collez ici le lien x.com ou twitter.com.', 'S’il y a plusieurs médias, choisissez, puis enregistrez.'],
        u: 'Le lien d’un post précis, avec /status/ et un numéro. Profils et recherches ne conviennent pas.',
        r: 'Le MP4 au débit le plus élevé proposé par X. Les « GIF » de X sont en fait de courtes vidéos muettes.',
        q: [
            ['Pourquoi un post signalé comme sensible échoue-t-il ?', 'X masque une partie de ces posts aux personnes non connectées. S’il est invisible en navigation privée, il peut être illisible ici aussi.'],
            ['Et les comptes protégés ?', 'Leurs posts ne sont visibles que des abonnés approuvés. Ils ne peuvent pas être téléchargés.'],
        ],
        g: {
            t: 'Comment télécharger une vidéo de X (Twitter)',
            d: 'Copiez le lien du post d’origine, choisissez parmi plusieurs vidéos et enregistrez aussi les GIF.',
            p: [
                ['Revenir au post d’origine', 'Si la vidéo figure dans un post cité, ouvrez-le d’abord. Le lien de la citation peut mener à un autre média.'],
                ['Obtenir un vrai fichier GIF', 'X stocke les GIF en MP4, le fichier est donc une vidéo. La plupart des messageries l’acceptent. Pour un .gif, il faut un convertisseur.'],
            ],
        },
    },
    pin: { g: {
        t: 'Comment enregistrer une vidéo Pinterest sur son appareil',
        d: 'Distinguez une épingle vidéo d’une simple image et retrouvez le fichier dans votre galerie.',
        p: [
            ['Repérer le bouton de lecture', 'Une épingle vidéo affiche sa durée dans un coin. Si ce n’est qu’une image qui renvoie à un autre site, ouvrez ce site et copiez le lien là-bas.'],
            ['« Enregistrer » n’est pas télécharger', 'Le bouton rouge de Pinterest ajoute l’épingle à un tableau. Pour obtenir le fichier, copiez le lien de l’épingle et collez-le ici.'],
        ],
    } },
    rd: { g: {
        t: 'Comment télécharger une vidéo Reddit avec le son',
        d: 'Pourquoi tant de vidéos Reddit sont muettes une fois enregistrées, et quel lien utiliser.',
        p: [
            ['D’où vient le problème', 'Reddit range l’image et le son dans deux fichiers. En enregistrant directement la vidéo, vous n’avez que l’image. Avec le lien de la publication, les deux sont réunis.'],
            ['Quel lien copier', 'Utilisez « Partager », puis « Copier le lien » sur la publication. L’adresse v.redd.it de la vidéo seule ne mène pas au son.'],
        ],
    } },
    sn: {
        h: 'Télécharger un Spotlight ou une story Snapchat',
        d: 'Enregistrez les vidéos Spotlight et les stories publiques de Snapchat en MP4 ou JPG. Le lien suffit.',
        l: 'Collez le lien d’un Spotlight ou d’une story publique Snapchat et gardez ce qui vous intéresse.',
        s: ['Dans Snapchat, touchez partager et copiez le lien.', 'Collez-le ici.', 'Pour une story, cochez les Snaps à enregistrer.'],
        u: 'Spotlight, profils publics avec story (snapchat.com/add/…) et liens t.snapchat.com.',
        r: 'MP4 pour les vidéos, JPG pour les photos.',
        q: [
            ['Puis-je enregistrer un Snap reçu ?', 'Non. Les Snaps privés et les discussions n’ont pas de lien public.'],
            ['Pourquoi la story est-elle vide ?', 'Les stories expirent. Seuls les Snaps encore en ligne peuvent être enregistrés.'],
        ],
        g: {
            t: 'Comment télécharger un Spotlight ou une story Snapchat',
            d: 'Ce qui est public sur Snapchat et comment l’enregistrer avant sa disparition.',
            p: [
                ['Ce qui est public', 'Les Spotlight et les stories de profils publics s’ouvrent dans n’importe quel navigateur. Les stories entre amis, non.'],
                ['Ne pas attendre demain', 'Le lien d’une story montre ce qui est en ligne maintenant. Si un Snap vous intéresse, enregistrez-le le jour même.'],
            ],
        },
    },
    vm: {
        h: 'Télécharger une vidéo Vimeo',
        d: 'Téléchargez une vidéo Vimeo depuis vimeo.com, un lecteur intégré ou un lien non répertorié. Choisissez la qualité et enregistrez.',
        l: 'Collez le lien d’une vidéo Vimeo et gardez-la pour la regarder hors ligne.',
        s: ['Copiez l’adresse de la vidéo ou utilisez le bouton de partage.', 'Collez-la ici et consultez les qualités disponibles.', 'Choisissez-en une et enregistrez.'],
        u: 'vimeo.com/numéro, player.vimeo.com/video/numéro et vidéos non répertoriées avec leur code complet.',
        r: 'Un MP4 direct s’il existe. Sinon, l’image et le son du flux sont réunis dans un fichier.',
        q: [
            ['Elle se lit sur un autre site mais échoue ici.', 'L’auteur peut autoriser la lecture uniquement sur son site. Vimeo la refuse alors partout ailleurs.'],
            ['Et les vidéos avec mot de passe ou en location ?', 'Elles ne peuvent pas être téléchargées ici.'],
        ],
        g: {
            t: 'Comment télécharger une vidéo Vimeo',
            d: 'Trouvez le lien d’une vidéo Vimeo intégrée à un site et gardez le code des vidéos non répertoriées.',
            p: [
                ['Vidéo intégrée à une page', 'Cliquez sur l’avion en papier dans le lecteur. Si l’auteur l’autorise, le lien vimeo.com s’affiche.'],
                ['Le code des vidéos non répertoriées', 'Dans vimeo.com/123456789/abcdef, la dernière partie est indispensable. Sans elle, Vimeo répond que la vidéo n’existe pas.'],
            ],
        },
    },
    sc: {
        h: 'Télécharger un morceau SoundCloud',
        d: 'Téléchargez un titre SoundCloud public en fichier audio. Liens privés et on.soundcloud.com acceptés.',
        l: 'Collez le lien d’un titre SoundCloud et enregistrez-le en fichier audio.',
        s: ['Ouvrez le titre, touchez « Partager » et copiez le lien.', 'Collez-le ici.', 'Enregistrez le fichier.'],
        u: 'soundcloud.com/artiste/titre, liens on.soundcloud.com et liens privés avec un code s-. Playlists et albums ne sont pas pris en charge.',
        r: 'Un MP3 quand SoundCloud en fournit un. Sinon, le flux audio est réuni en un fichier.',
        q: [
            ['Pourquoi seulement 30 secondes ?', 'Le titre est réservé à SoundCloud Go+. Sans abonnement, seul un extrait existe, ici aussi.'],
            ['Puis-je télécharger une playlist ?', 'Pas avec son lien. Collez les liens des titres, un par ligne.'],
        ],
        g: {
            t: 'Comment télécharger un titre SoundCloud',
            d: 'Vérifiez d’abord si l’artiste propose le téléchargement et utilisez correctement les liens privés.',
            p: [
                ['Le titre est peut-être déjà téléchargeable', 'Certains artistes activent « Télécharger le fichier » dans le menu « Plus ». C’est le meilleur choix, car vous obtenez le fichier d’origine.'],
                ['Les liens privés', 'Ils se terminent par s- et un code. Collez-les en entier, sinon SoundCloud répond que le titre n’existe pas.'],
            ],
        },
    },
    mg: {
        h: 'Télécharger des images gratuites sur Magnific',
        d: 'Enregistrez les photos, images IA et aperçus vidéo proposés gratuitement par Magnific (ex-Freepik). Collez le lien de la page. Les fichiers Premium ne sont pas concernés.',
        l: 'Vous avez repéré une photo ou un clip gratuit sur Magnific ? Collez le lien de sa page pour enregistrer l’image ou l’aperçu vidéo.',
        s: ['Ouvrez une ressource indiquée comme gratuite. Son adresse contient « free- ».', 'Collez ici le lien de la page.', 'Si Magnific bloque l’accès, ouvrez la page dans Chrome ou Edge et utilisez l’extension FreeSaveVideo. Pour une vidéo, lancez d’abord la lecture.', 'Enregistrez l’image ou l’aperçu et vérifiez s’il faut citer l’auteur.'],
        u: 'Les pages de photos, d’images IA, de vecteurs, de PSD et de vidéos gratuites de magnific.com. Les liens directs vers une image ou une vidéo de Magnific et les anciens liens magnific.ai fonctionnent aussi.',
        r: 'Vous obtenez ce que montre la page : une image ou un court aperçu vidéo. Pour un vecteur ou un PSD, c’est l’image d’aperçu, pas le fichier modifiable.',
        q: [
            ['Magnific et Freepik, est-ce la même chose ?', 'Oui, Freepik a été renommé Magnific. L’ancien outil d’agrandissement d’images de magnific.ai existe toujours à part pour ses utilisateurs.'],
            ['Et les fichiers Premium ?', 'Non. Tout ce qui demande un abonnement, des crédits ou une connexion est exclu.'],
            ['Faut-il citer l’auteur ?', 'Souvent, oui. La licence est indiquée sur la page de la ressource et ne change pas si vous l’enregistrez ici.'],
        ],
    },
};

export default copy;
