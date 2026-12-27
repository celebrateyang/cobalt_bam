import type { PlatformCopySet } from './types';

const copy: PlatformCopySet = {
    wx: {
        h: 'Descargar videos de artículos de WeChat',
        d: 'Guarda en MP4 los videos incluidos en un artículo público de WeChat. Pega el enlace mp.weixin.qq.com y elige los que quieras.',
        l: 'Pega el enlace de un artículo de WeChat y verás la lista de videos que contiene. Marca los que te interesen y guárdalos.',
        s: ['En WeChat, abre el artículo, toca ⋯ y elige “Copiar enlace”.', 'Pega el enlace aquí y espera a que aparezca la lista.', 'Marca los videos que quieras y guárdalos en MP4.'],
        u: 'Sirven los artículos de cuentas oficiales (mp.weixin.qq.com/s/…) y los enlaces compartidos de WeChat Channels.',
        r: 'Cada video del artículo se guarda como un MP4 independiente. Un enlace de Channels da un solo video.',
        q: [
            ['¿Necesito una cuenta de WeChat?', 'No para descargar. Solo necesitas el enlace de un artículo que se pueda abrir en el navegador sin iniciar sesión.'],
            ['¿Por qué falta un video del artículo?', 'Solo se detectan los videos insertados en la propia página. Los que el autor borró o los que abren otra app no aparecen.'],
        ],
        g: {
            t: 'Cómo guardar los videos de un artículo de WeChat',
            d: 'Copia bien el enlace de un artículo de WeChat, elige entre varios videos y averigua por qué alguno no aparece.',
            p: [
                ['Copia el enlace, no una captura', 'Abre el menú ⋯ de la esquina superior derecha y elige “Copiar enlace”. La dirección debe empezar por mp.weixin.qq.com/s.'],
                ['Comprueba que el artículo sea público', 'Abre el enlace en una ventana privada del navegador. Si el artículo se lee y el video se reproduce, también se podrá guardar.'],
            ],
        },
    },
    wb: {
        h: 'Descargar videos de Weibo',
        d: 'Descarga videos públicos de Weibo con enlaces de weibo.com, m.weibo.cn o t.cn. Se guarda el MP4 de mejor calidad que ofrezca la publicación.',
        l: 'Pega el enlace de una publicación de Weibo con video y guárdalo en MP4. Los enlaces cortos t.cn también funcionan.',
        s: ['Abre la publicación de Weibo y copia su enlace desde el menú de compartir.', 'Pégalo aquí. Si es un enlace corto, se abre solo la publicación original.', 'Guarda el MP4.'],
        u: 'Publicaciones y páginas de video de weibo.com, la versión móvil m.weibo.cn y enlaces cortos t.cn.',
        r: 'Weibo suele tener varias versiones del mismo video. Se elige la de mayor tamaño o tasa de bits.',
        q: [
            ['¿Tengo que saber chino para copiar el enlace?', 'No. En el reproductor busca “复制视频地址”, que significa “copiar dirección del video”, o usa la dirección de la barra del navegador.'],
            ['El enlace funcionaba ayer y hoy no. ¿Qué hago?', 'Las direcciones de video de Weibo caducan. Vuelve a abrir la publicación y copia un enlace nuevo.'],
        ],
        g: {
            t: 'Cómo descargar un video de Weibo',
            d: 'Dónde está el enlace del video en Weibo, aunque no leas chino, y qué hacer si ha caducado.',
            p: [
                ['El botón que buscas', 'Pasa el cursor sobre el video: “复制视频地址” copia la dirección. En el móvil, toca compartir y elige el icono de la cadena.'],
                ['Enlaces que no llevan a un video', 'El perfil de una persona, los comentarios o una búsqueda no sirven. Entra en la publicación concreta y copia su enlace.'],
            ],
        },
    },
    tt: {
        h: 'Descargar videos de Toutiao',
        d: 'Guarda en MP4 los videos públicos de Toutiao (今日头条), la app china de noticias. Sirve el enlace del navegador o el de la app.',
        l: 'Pega el enlace de un video de Toutiao, el portal chino de noticias, y guárdalo en MP4.',
        s: ['Abre el video en Toutiao y copia el enlace.', 'Pégalo aquí.', 'Guarda el MP4.'],
        u: 'Páginas con un solo video en toutiao.com y m.toutiao.com. La portada y los resultados de búsqueda no sirven.',
        r: 'Un MP4 con sonido en la mejor versión que tenga Toutiao. Muchos videos solo tienen una.',
        q: [
            ['¿Necesito una cuenta de Toutiao?', 'No, si el video se ve en el navegador sin iniciar sesión.'],
            ['¿Por qué no encuentra el video?', 'Puede que lo hayan borrado o que el enlace sea de un artículo sin video. Comprueba que todavía se reproduce en la página.'],
        ],
        g: {
            t: 'Cómo descargar un video de Toutiao',
            d: 'Copia el enlace de un video de Toutiao desde la web o la app y guárdalo en MP4.',
            p: [
                ['Abre el video antes de copiar', 'La portada y los canales de Toutiao muestran muchos videos a la vez. Entra en el que quieres y copia la dirección, o usa el botón de compartir de la app.'],
                ['Si solo hay una calidad', 'Es habitual: muchos videos se subieron en una única resolución. Cuando hay varias, se toma la mejor.'],
            ],
        },
    },
    tk: {
        h: 'Descargar videos de TikTok sin marca de agua',
        d: 'Descarga videos de TikTok en MP4 sin el logotipo cuando TikTok ofrece la versión limpia. También guarda fotos de publicaciones con imágenes.',
        l: 'Pega el enlace de un TikTok y guarda el video sin el logotipo que se mueve por la pantalla, siempre que exista esa versión.',
        s: ['En TikTok, toca “Compartir” y luego “Copiar enlace”.', 'Pega el enlace aquí.', 'Guarda el video. Si la publicación es de fotos, elige las que quieras.'],
        u: 'Funcionan los enlaces de un video (/@usuario/video/…), los cortos vm.tiktok.com y vt.tiktok.com y las publicaciones de fotos.',
        r: 'Un MP4 con su sonido o, en las publicaciones de fotos, las imágenes por separado.',
        q: [
            ['¿Siempre desaparece la marca de agua?', 'Desaparece la que añade TikTok, si hay una copia limpia disponible. Un logotipo que el autor incluyó al editar el video se queda.'],
            ['¿Puedo descargar un TikTok privado?', 'No. El video debe poder verse sin iniciar sesión. Los de cuentas privadas o solo para amigos no se pueden leer.'],
        ],
        g: {
            t: 'Cómo descargar un TikTok en el móvil o el ordenador',
            d: 'Copia el enlace de un TikTok, guárdalo y pásalo a la galería del iPhone o de Android.',
            p: [
                ['Que el video aparezca en la galería', 'En Android suele verse en la galería, dentro de Descargas. En iPhone se guarda en la app Archivos: ábrelo, toca compartir y elige “Guardar video”.'],
                ['Si el enlace da error', 'Comprueba que no sea el enlace del perfil. Si es un enlace corto antiguo, abre el video y cópialo otra vez. Algunos videos solo están disponibles en ciertos países.'],
            ],
        },
    },
    tkl: {
        h: 'Descargar listas de reproducción de TikTok',
        d: 'Abre una lista o colección pública de TikTok, elige los videos y descárgalos en una sola cola.',
        l: 'Pega el enlace de una lista pública de TikTok y elige qué videos quieres. No hace falta copiar cada enlace.',
        s: ['Abre la lista o colección en TikTok y copia su enlace.', 'Pégalo aquí para ver los videos que contiene.', 'Desmarca los que no necesites e inicia la descarga.'],
        u: 'Listas públicas (/playlist/…) y colecciones compartidas. También puedes pegar varios enlaces de videos, uno por línea.',
        r: 'Cada video se descarga por separado con su propio título. Si uno falla, puedes repetir solo ese.',
        q: [
            ['¿Puedo descargar todos los videos de un perfil?', 'No con el enlace del perfil, porque no es una lista cerrada. Usa una lista del creador o pega los enlaces de los videos.'],
            ['¿Por qué faltan videos de la lista?', 'Los videos borrados, privados o bloqueados en una región no aparecen aunque TikTok los cuente en el total.'],
        ],
        g: {
            t: 'Cómo descargar varios TikToks a la vez',
            d: 'Dos formas de guardar muchos TikToks: con el enlace de una lista o pegando varios enlaces.',
            p: [
                ['Encontrar las listas de un creador', 'Están en la parte superior de su perfil, encima de los videos. No todos los creadores las tienen. Abre una y copia el enlace desde compartir.'],
                ['Sin lista: pega varios enlaces', 'Copia los enlaces de los videos en una nota, uno por línea, y pégalos juntos. Prueba primero con dos o tres para comprobar la calidad.'],
            ],
        },
    },
    tka: {
        h: 'Descargar el audio de un TikTok',
        d: 'Guarda solo la música o la voz de un TikTok. Pega el enlace del video y elige audio.',
        l: 'Pega el enlace de un TikTok, elige el modo de audio y quédate solo con el sonido.',
        s: ['Copia el enlace del video en TikTok.', 'Elige el modo de audio en los ajustes y pega el enlace.', 'Guarda el archivo de sonido.'],
        u: 'Hace falta el enlace de un video. La página de un sonido (/music/…) no sirve; abre uno de los videos que lo usan.',
        r: 'El archivo conserva el formato que entrega TikTok, normalmente M4A o MP3. Convertirlo después no mejora la calidad.',
        q: [
            ['¿Obtengo la canción completa?', 'No. Obtienes el fragmento que suena en ese video.'],
            ['¿Por qué el archivo no tiene sonido?', 'TikTok silencia algunos videos por derechos de autor. Si no se oye en la app, tampoco se oirá en el archivo.'],
        ],
        g: {
            t: 'Cómo sacar el sonido de un TikTok',
            d: 'Pasa un TikTok a audio, entiende la diferencia entre sonido original y música, y úsalo como tono.',
            p: [
                ['Sonido original o canción', 'Si el video lleva “sonido original”, el audio incluye la voz del autor y todo lo que se oye. Si usa una canción del catálogo, obtendrás el fragmento de la canción.'],
                ['Usarlo como tono de llamada', 'En Android, elige el archivo en los ajustes de sonido. En iPhone hay que importarlo antes en GarageBand y exportarlo como tono.'],
            ],
        },
    },
    dy: {
        h: 'Descargar videos de Douyin sin marca de agua',
        d: 'Descarga videos de Douyin, el TikTok chino, sin instalar la app. Pega un enlace v.douyin.com y guarda el MP4.',
        l: 'Pega un enlace de Douyin, la versión china de TikTok, y guarda el video en MP4. No necesitas la app ni un número chino.',
        s: ['Copia el enlace con el botón de compartir de Douyin. El texto en chino que lo acompaña no molesta.', 'Pega todo el texto aquí.', 'Guarda el video en MP4.'],
        u: 'Enlaces cortos v.douyin.com y páginas de un video o de una nota (/video/…, /note/…).',
        r: 'Un MP4 sin el logotipo de Douyin cuando existe esa copia. Los subtítulos y rótulos del autor forman parte de la imagen.',
        q: [
            ['¿Douyin y TikTok usan los mismos enlaces?', 'No. Son dos plataformas separadas de la misma empresa y un video de una no suele estar en la otra. Para TikTok, usa su propia página.'],
            ['¿Funciona fuera de China?', 'Normalmente sí. Algunos videos están limitados por región o solo para amigos y no se pueden leer.'],
        ],
        g: {
            t: 'Cómo descargar un video de Douyin sin saber chino',
            d: 'Qué botón pulsar en Douyin para copiar el enlace y cómo evitar las páginas que no sirven.',
            p: [
                ['Dónde pulsar', 'La flecha de la derecha abre el menú de compartir. Elige “复制链接” (copiar enlace) o “分享链接”. En la web, haz clic en el video hasta ver /video/ y un número en la dirección.'],
                ['Direcciones que no sirven', 'Si ves “search” o “jingxuan” en el enlace, has copiado una página de búsqueda o de recomendaciones. Abre el video y copia de nuevo.'],
            ],
        },
    },
    dya: {
        h: 'Descargar el audio de un video de Douyin',
        d: 'Extrae la música o la voz de un video de Douyin y guárdala como archivo de audio desde el navegador.',
        l: 'Elige el modo de audio, pega el enlace de un video de Douyin y guarda solo el sonido.',
        s: ['Copia el enlace del video en Douyin.', 'Activa el modo de audio y pega el enlace.', 'Guarda el archivo; lleva el título del video.'],
        u: 'Los mismos enlaces que para el video: v.douyin.com, /video/… y /note/….',
        r: 'El sonido completo del video. Si hay voz sobre la música, las dos quedan en el mismo archivo.',
        q: [
            ['¿Puedo separar la voz de la música?', 'Aquí no. El audio sale tal como está mezclado en el video.'],
            ['¿Sirve el enlace de una canción de Douyin?', 'No. Abre un video que use esa canción y copia el enlace del video.'],
        ],
        g: {
            t: 'Cómo guardar la música de un video de Douyin',
            d: 'Consigue el audio de un Douyin y descubre el nombre de la canción que suena.',
            p: [
                ['Descubrir qué canción es', 'El título aparece junto al disco que gira, abajo a la derecha. Si pone “原声” es sonido original del autor, no una canción publicada.'],
                ['Elige un video con poco ruido', 'Muchos videos usan la misma canción. Busca uno sin voz encima: el audio que guardes será mucho más limpio.'],
            ],
        },
    },
    dyl: {
        h: 'Descargar colecciones de Douyin',
        d: 'Abre una colección (合集) de Douyin, marca los episodios y descárgalos juntos en MP4.',
        l: 'Las miniseries de Douyin suelen estar en una colección. Pega su enlace y elige los episodios que quieres guardar.',
        s: ['Copia el enlace de la colección o de uno de sus episodios.', 'Pégalo aquí y revisa la lista.', 'Marca los episodios e inicia la descarga.'],
        u: 'Enlaces de colección y videos sueltos que pertenezcan a una, si Douyin publica ese dato.',
        r: 'Un MP4 por episodio. Los que fallan se pueden repetir sin volver a descargar los demás.',
        q: [
            ['¿Se descarga siempre la colección entera?', 'Se descargan los episodios que Douyin muestra en ese momento. Los de pago y los borrados no aparecen.'],
            ['¿Puedo elegir solo algunos episodios?', 'Sí. Desmarca el resto antes de empezar.'],
        ],
        g: {
            t: 'Cómo descargar una serie completa de Douyin',
            d: 'Reconoce una colección de Douyin y guarda sus episodios en orden.',
            p: [
                ['Reconocer una colección', 'Bajo el video aparece una franja con “合集” y el número de episodios. Si no la ves, es un video suelto.'],
                ['Mantener el orden', 'Los archivos usan el título de cada video, que no siempre lleva el número. Descarga por tandas y renómbralos si la serie es larga.'],
            ],
        },
    },
    bl: {
        h: 'Descargar videos de Bilibili',
        d: 'Descarga videos públicos de Bilibili con un enlace BV o b23.tv. Elige partes sueltas o colecciones completas.',
        l: 'Pega el enlace de un video de Bilibili. Si tiene varias partes o pertenece a una colección, podrás elegir cuáles guardar.',
        s: ['Copia la dirección del video o el enlace b23.tv de la app.', 'Pégalo aquí y elige las partes, si hay más de una.', 'Escoge la calidad disponible y guarda el archivo.'],
        u: 'bilibili.com/video/BV…, enlaces cortos b23.tv y videos de varias partes (?p=2).',
        r: 'Un archivo con imagen y sonido unidos, porque Bilibili los guarda por separado.',
        q: [
            ['¿Por qué no aparece 1080p o 4K?', 'Bilibili reserva parte de las calidades para usuarios registrados o de pago. Aquí solo aparecen las que se ofrecen sin cuenta.'],
            ['¿Se guardan los comentarios que pasan por la pantalla?', 'No. Los “danmaku” son una capa del reproductor y no forman parte del video.'],
        ],
        g: {
            t: 'Cómo descargar un video de Bilibili',
            d: 'Distingue videos sueltos, partes y colecciones de Bilibili y evita los que requieren cuenta.',
            p: [
                ['Partes y colecciones', 'A la derecha del reproductor verás una lista. Si dice “视频选集”, son partes del mismo video; si dice “合集”, son videos distintos agrupados. Puedes elegir en ambos casos.'],
                ['Videos que no se pueden guardar', 'Los cursos de pago, el anime para miembros y los videos con candado necesitan una cuenta. Pruébalo en una ventana privada: lo que no se vea ahí no se puede descargar.'],
            ],
        },
    },
    bll: {
        h: 'Descargar colecciones y listas de Bilibili',
        d: 'Descarga varias partes, colecciones o listas públicas de Bilibili a la vez. Pega un enlace y marca los videos.',
        l: 'Pega el enlace de una colección, una lista o un video de varias partes y descarga solo los episodios que marques.',
        s: ['Copia el enlace de la colección o de cualquiera de sus videos.', 'Pégalo aquí para cargar la lista.', 'Marca los videos y añádelos a la cola.'],
        u: 'Videos de varias partes, colecciones (合集) y listas públicas del espacio de un usuario.',
        r: 'Cada parte es una tarea independiente con su título. Puedes cancelar o repetir una sin tocar las demás.',
        q: [
            ['¿Tengo que buscar el enlace de la colección?', 'No siempre. Si el video pertenece a una, suele bastar con el enlace del video.'],
            ['¿Funciona con mis favoritos?', 'Solo si la carpeta es pública y Bilibili permite leerla sin iniciar sesión.'],
        ],
    },
    iq: {
        h: 'Descargar videos gratuitos de iQIYI',
        d: 'Guarda en MP4 los videos gratuitos de iQIYI, sin los anuncios del reproductor. No funciona con contenido VIP.',
        l: 'Pega la página de un video gratuito de iQIYI y guárdalo en un solo MP4, sin los anuncios que intercala el reproductor.',
        s: ['Abre el video en iQIYI y comprueba que se ve entero sin iniciar sesión.', 'Copia la dirección iqiyi.com/v_….html y pégala aquí.', 'Espera a que se una el archivo y guárdalo.'],
        u: 'Páginas de un video concreto, con “v_” en la dirección.',
        r: 'Un MP4 con el programa. iQIYI lo envía en fragmentos y aquí se unen sin volver a comprimir la imagen.',
        q: [
            ['¿Puedo descargar series VIP?', 'No. El contenido VIP, de pago o protegido con DRM no se puede guardar.'],
            ['¿Por qué dice que no está disponible en mi región?', 'Muchos títulos de iQIYI solo tienen licencia para determinados países. Si no se reproduce en tu navegador, tampoco se puede descargar.'],
        ],
        g: {
            t: 'Cómo descargar un video de iQIYI',
            d: 'Comprueba si un video de iQIYI es gratuito, copia el enlace correcto y entiende la espera.',
            p: [
                ['¿Gratis o VIP?', 'La etiqueta “VIP” aparece sobre la portada. Si solo puedes ver unos minutos de prueba, el resto está protegido.'],
                ['Copia la página del episodio', 'La ficha de una serie agrupa todos los episodios. Entra en uno y copia la dirección cuando el video ya se esté reproduciendo.'],
            ],
        },
    },
    hk: {
        h: 'Descargar videos de Haokan (Baidu)',
        d: 'Descarga videos públicos de Haokan, la plataforma de video de Baidu. Pega un enlace con vid y guarda el MP4.',
        l: 'Haokan es la plataforma de videos cortos de Baidu. Pega la dirección de un video y guárdalo en MP4.',
        s: ['Abre el video en haokan.baidu.com.', 'Copia la dirección completa, con el número vid, y pégala aquí.', 'Guarda el MP4.'],
        u: 'Direcciones como haokan.baidu.com/v?vid=…. El número vid identifica el video.',
        r: 'El MP4 de mejor calidad que tenga Haokan para ese video.',
        q: [
            ['Encontré el video en Baidu. ¿Sirve ese enlace?', 'No. Es un enlace de la búsqueda. Ábrelo y copia la dirección de haokan.baidu.com.'],
            ['¿Necesito la app de Haokan?', 'No. Los videos se ven y se guardan desde el navegador.'],
        ],
        g: {
            t: 'Cómo descargar un video de Haokan',
            d: 'Localiza el número vid en la dirección de Haokan y guarda el video de Baidu en MP4.',
            p: [
                ['El dato importante es vid', 'En haokan.baidu.com/v?vid=123… ese número es el video. Si se corta al copiar, no hay forma de saber cuál es.'],
                ['El video ya no está', 'Baidu mantiene en sus resultados videos que el autor retiró. Si la página abre pero no se reproduce nada, busca otra copia.'],
            ],
        },
    },
    ks: {
        h: 'Descargar videos de Kuaishou',
        d: 'Descarga videos de Kuaishou (Kwai en China) con un enlace v.kuaishou.com. En MP4 y sin marca de agua si existe esa versión.',
        l: 'Pega el enlace para compartir de Kuaishou, la versión china de Kwai, y guarda el video en MP4.',
        s: ['Toca la flecha de compartir en Kuaishou y copia el enlace.', 'Pega aquí el texto completo.', 'Guarda el MP4 o elige solo el audio.'],
        u: 'Enlaces v.kuaishou.com y páginas kuaishou.com/short-video/….',
        r: 'Un MP4 con el título del video como nombre.',
        q: [
            ['¿Funciona con Kwai?', 'Esta página es para enlaces de Kuaishou. Kwai internacional usa otras direcciones y no está incluido aquí.'],
            ['¿Puedo pegar varios enlaces?', 'Sí, uno por línea. Cada video tendrá su propia tarea.'],
        ],
        g: {
            t: 'Cómo descargar un video de Kuaishou',
            d: 'Copia un enlace de Kuaishou con el menú en chino y guarda el video en tu móvil.',
            p: [
                ['El menú de compartir', 'Busca el icono de la cadena con el texto “复制链接”. El mensaje que se copia incluye una frase en chino; pégalo sin recortar nada.'],
                ['Si aparece una página de acceso', 'Algunos videos piden iniciar sesión en Kuaishou. Esos no se pueden leer desde fuera.'],
            ],
        },
    },
    nv: {
        h: 'Descargar videos de NAVER',
        d: 'Descarga clips y Shorts públicos de NAVER con un enlace naver.me o clip.naver.com y guárdalos en MP4.',
        l: 'Pega un enlace de NAVER Shorts o NAVER Clip y guarda el video en MP4.',
        s: ['Abre el video en NAVER y toca compartir (공유).', 'Copia la URL y pégala aquí.', 'Elige la calidad, si hay varias, y guarda.'],
        u: 'Enlaces cortos naver.me, m.naver.com/shorts con mediaId y clip.naver.com.',
        r: 'Un MP4 en la mejor calidad que NAVER ofrezca para ese clip.',
        q: [
            ['¿Por qué falla el enlace de NAVER Shorts?', 'Si termina en /shorts, es la portada. El enlace de un video lleva mediaId o empieza por naver.me.'],
            ['¿Sirve para NAVER TV o los directos?', 'No está pensado para eso. Funciona con Shorts y clips.'],
        ],
        g: {
            t: 'Cómo descargar un video de NAVER',
            d: 'Encuentra el botón de compartir en NAVER, copia el enlace del clip y guárdalo.',
            p: [
                ['Compartir en coreano', 'El botón se llama “공유” y la opción de copiar, “URL 복사”. Obtendrás un enlace corto naver.me.'],
                ['Clips dentro de un blog', 'Abre primero el clip a pantalla completa y comparte desde ahí. El enlace de la entrada del blog no siempre indica qué clip quieres.'],
            ],
        },
    },
    xhs: {
        h: 'Descargar videos y fotos de Xiaohongshu (RedNote)',
        d: 'Guarda videos y álbumes de fotos de Xiaohongshu, también llamada RedNote. Compatible con enlaces xhslink.com.',
        l: 'Pega el enlace de una nota de Xiaohongshu (RedNote) y guarda el video o las fotos que elijas.',
        s: ['En la nota, toca compartir y copia el enlace.', 'Pega aquí todo el texto; el enlace se reconoce solo.', 'Guarda el video o marca las fotos.'],
        u: 'xhslink.com, xiaohongshu.com/explore/… y rednote.com. No quites el xsec_token de la dirección.',
        r: 'MP4 para los videos y JPG para las fotos. Las fotos en movimiento se guardan como clip cuando la nota lo incluye.',
        q: [
            ['¿Es lo mismo Xiaohongshu que RedNote?', 'Sí. RedNote es el nombre internacional de la misma aplicación y los enlaces de ambas funcionan.'],
            ['¿Por qué ya no funciona un enlace guardado?', 'Los enlaces incluyen un código que caduca. Abre la nota y copia uno nuevo.'],
        ],
        g: {
            t: 'Cómo guardar videos y fotos de Xiaohongshu',
            d: 'Consigue un enlace válido de RedNote y descarga el video o el álbum completo.',
            p: [
                ['Comparte desde la app', 'Copiar la dirección del navegador suele dejar fuera el código de acceso. El botón de compartir de la app crea un enlace completo.'],
                ['¿Video o fotos con música?', 'Muchas notas que se mueven solas son fotos con música de fondo. En ese caso obtendrás las imágenes, no un MP4.'],
            ],
        },
    },
    ig: {
        h: 'Descargar videos y fotos de Instagram',
        d: 'Descarga videos, fotos y carruseles de publicaciones públicas de Instagram. Pega el enlace y elige qué guardar, sin entrar en Instagram.',
        l: 'Pega el enlace de una publicación pública para guardar su video o sus fotos. En los carruseles puedes elegir una sola imagen o todas.',
        s: ['Toca el avión de papel de la publicación y elige “Copiar enlace”.', 'Pégalo aquí.', 'Si es un carrusel, marca lo que quieras. Después, guarda.'],
        u: 'Publicaciones (/p/), reels (/reel/) y antiguos videos de IGTV (/tv/). El enlace de un perfil no indica qué publicación quieres.',
        r: 'MP4 con sonido para los videos y JPG para las fotos.',
        q: [
            ['¿Puedo descargar de una cuenta privada que sigo?', 'No. Aquí no se usa tu cuenta, así que solo se ven las publicaciones abiertas a todo el mundo.'],
            ['¿La otra persona se entera?', 'La descarga no se hace desde tu cuenta, por lo que Instagram no tiene un usuario que mostrar. Aun así, pide permiso si vas a publicar el contenido.'],
        ],
        g: {
            t: 'Cómo descargar videos y fotos de Instagram',
            d: 'Copia el enlace de una publicación en iPhone, Android o PC y encuentra después el archivo.',
            p: [
                ['Desde el ordenador', 'Haz clic en la fecha de la publicación. La barra de direcciones mostrará un enlace con /p/ o /reel/ que ya puedes copiar.'],
                ['Pasar el video a Fotos en el iPhone', 'Safari lo guarda en Archivos, en la carpeta Descargas. Ábrelo, toca compartir y elige “Guardar video”.'],
            ],
        },
    },
    igr: {
        h: 'Descargar Reels de Instagram',
        d: 'Descarga reels públicos de Instagram en MP4 con su sonido. Pega el enlace del reel, sin app ni cuenta de Instagram.',
        l: 'Pega el enlace de un reel y guárdalo en vertical, con su música y su voz.',
        s: ['En el reel, toca el avión de papel y “Copiar enlace”.', 'Pégalo aquí.', 'Guarda el MP4, o elige audio si solo quieres el sonido.'],
        u: 'instagram.com/reel/… y los enlaces /share/reel/… que genera la app.',
        r: 'Un MP4 vertical. Los textos y stickers añadidos en Instagram forman parte de la imagen.',
        q: [
            ['¿Se conserva la música?', 'Sí, si el reel suena para cualquiera que lo abra. Algunas canciones se silencian en ciertos países.'],
            ['¿Puedo bajar todos los reels de una cuenta?', 'No de una vez. Puedes pegar varios enlaces de reels, uno por línea.'],
        ],
    },
    yt: {
        h: 'Descargador de vídeos de YouTube',
        d: 'Busca en YouTube o pega un enlace y guarda el vídeo en MP4 o solo el sonido en MP3. Sirve para vídeos, Shorts y listas públicas.',
        l: 'Busca por título o pega un enlace, elige la calidad y guarda el vídeo o solo el sonido.',
        s: ['Escribe un título en el buscador o pega un enlace de YouTube.', 'Elige vídeo o audio y después la calidad.', 'Inicia la descarga y no cierres la página hasta que el archivo esté guardado.'],
        u: 'Valen los enlaces de un vídeo concreto: youtube.com/watch, youtu.be, Shorts y directos ya terminados. Con el enlace de una lista pública verás todos sus vídeos y podrás marcar los que quieras. La página de un canal no indica qué vídeo buscas.',
        r: 'El vídeo llega en MP4 con sonido. Para el audio puedes elegir MP3, M4A, Opus o WAV. YouTube guarda la imagen en alta calidad y el sonido por separado, así que hay que unirlos antes; en vídeos largos se nota.',
        q: [
            ['¿Por qué no aparece 1080p o 4K?', 'Solo se pueden guardar las calidades que YouTube tiene de ese vídeo. Los recién subidos suelen empezar en baja calidad y mejoran al cabo de unas horas.'],
            ['¿Puedo guardar solo la música?', 'Sí, cambia a audio antes de empezar. El MP3 se reproduce en casi cualquier aparato.'],
            ['¿Dónde queda el archivo en el móvil?', 'En Android, normalmente en la carpeta Descargas. En el iPhone, en la app Archivos; desde ahí, Compartir y Guardar vídeo lo pasa a Fotos.'],
            ['¿Hace falta una cuenta?', 'No necesitas cuenta de YouTube para los vídeos públicos. FreeSaveVideo puede pedirte que inicies sesión antes de descargar.'],
        ],
        g: {
            t: 'Cómo descargar un video de YouTube',
            d: 'Elige entre video y audio, entiende las calidades de YouTube y soluciona los enlaces que fallan.',
            p: [
                ['¿Qué calidad conviene?', '720p basta para el móvil y ocupa bastante menos. Elige 1080p o más para una pantalla grande. En alta calidad, YouTube separa imagen y sonido, y la unión tarda un poco.'],
                ['El enlace incluye una lista', 'Si copias la dirección mientras se reproduce una lista, llevará &list=. Podrás descargar solo ese video o abrir la lista completa.'],
                ['Videos que no se pueden guardar', 'Los privados, los exclusivos para miembros y los directos que aún no han terminado no están disponibles.'],
            ],
        },
    },
    yts: {
        h: 'Descargar YouTube Shorts',
        d: 'Descarga Shorts de YouTube en MP4 vertical o guarda solo el audio. Pega un enlace /shorts/ o youtu.be.',
        l: 'Pega el enlace de un Short, elige video o audio y guárdalo.',
        s: ['En el Short, toca “Compartir” y “Copiar enlace”.', 'Pégalo aquí y elige la calidad, o solo audio.', 'Guarda el archivo cuando esté listo.'],
        u: 'youtube.com/shorts/… y los enlaces youtu.be o watch del mismo video.',
        r: 'Un MP4 vertical con sonido. Si imagen y sonido vienen separados, se unen antes de guardar.',
        q: [
            ['¿Por qué no aparece 1080p?', 'Se muestran las calidades que tiene YouTube. Muchos Shorts se subieron en menor resolución y los recién publicados aún se están procesando.'],
            ['¿Puedo guardar solo la canción?', 'Puedes guardar todo el sonido del Short. Si alguien habla encima, también se oirá.'],
        ],
        g: {
            t: 'Cómo descargar un Short de YouTube',
            d: 'Copia el enlace de un Short desde la app o el navegador y guárdalo en tu móvil.',
            p: [
                ['Cuidado al deslizar', 'En el navegador, la dirección cambia cada vez que pasas al siguiente Short. Copia el enlace mientras ves el que quieres.'],
                ['Volver a publicarlo', 'Descargar un Short ajeno no te da derecho a subirlo a otra red. Pide permiso al autor o usa tus propios videos.'],
            ],
        },
    },
    ytl: {
        h: 'Descargar listas de reproducción de YouTube',
        d: 'Pega una lista pública de YouTube, marca los videos y descárgalos en MP4 o audio sin copiar los enlaces uno a uno.',
        l: 'Pega el enlace de una lista pública y elige qué videos quieres guardar.',
        s: ['Abre la lista en YouTube y copia la dirección, que debe incluir list=.', 'Pégala aquí y revisa los videos encontrados.', 'Marca los que quieras, elige formato e inicia la cola.'],
        u: 'youtube.com/playlist?list=… y videos abiertos dentro de una lista (watch?v=…&list=…).',
        r: 'Un archivo por video. Si uno no está disponible, los demás siguen descargándose.',
        q: [
            ['¿Funciona con “Ver más tarde” o con mis listas privadas?', 'No. Solo las ves tú con tu cuenta. Cambia la lista a “Pública” u “Oculta” y copia el enlace otra vez.'],
            ['¿Puedo descargar un canal entero?', 'No con el enlace del canal. Busca una lista dentro de la pestaña “Listas”.'],
        ],
    },
    fb: {
        h: 'Descargar videos de Facebook',
        d: 'Descarga videos y reels públicos de Facebook en MP4, en HD si está disponible. También con enlaces fb.watch y sin cuenta de Facebook.',
        l: 'Pega el enlace de un video o reel público de Facebook y guárdalo en MP4.',
        s: ['En Facebook, toca “Compartir” y “Copiar enlace”.', 'Pégalo aquí. Los enlaces fb.watch también sirven.', 'Guarda el MP4.'],
        u: 'Videos de páginas y perfiles, reels y enlaces facebook.com/share/…, siempre que la publicación sea pública.',
        r: 'La versión HD si Facebook la ofrece; si no, la única que haya.',
        q: [
            ['¿Puedo bajar videos de un grupo privado?', 'No. Para verlos hace falta tu cuenta, y aquí no se inicia sesión en tu nombre.'],
            ['¿Cómo sé si un video es público?', 'Ábrelo en una ventana privada. Si se reproduce sin pedir que inicies sesión, se puede descargar.'],
        ],
        g: {
            t: 'Cómo descargar un video de Facebook',
            d: 'Comprueba si el video es público, copia el enlace en el móvil o el PC y guárdalo.',
            p: [
                ['Fíjate en el icono junto a la fecha', 'Un globo terráqueo significa público. Dos siluetas o un candado indican que el autor limitó quién puede verlo.'],
                ['El enlace en el ordenador', 'Haz clic en la fecha de la publicación. La dirección debe contener /videos/, /reel/ o /share/. Si solo pone facebook.com, sigues en la portada.'],
            ],
        },
    },
    x: {
        h: 'Descargar videos y GIF de X (Twitter)',
        d: 'Descarga videos, GIF e imágenes de publicaciones de X (Twitter). Si hay varios en un mismo post, elige cuáles.',
        l: 'Pega el enlace de un post de X y guarda su video, GIF o imágenes.',
        s: ['Toca el icono de compartir del post y “Copiar enlace”.', 'Pega aquí el enlace de x.com o twitter.com.', 'Si hay varios archivos, elige los que quieras y guarda.'],
        u: 'Enlaces de un post concreto, con /status/ y un número. Los perfiles y las búsquedas no sirven.',
        r: 'El MP4 con mayor tasa de bits que ofrezca X. Los “GIF” de X son en realidad videos cortos sin sonido.',
        q: [
            ['¿Por qué falla un post con contenido sensible?', 'X oculta parte de esos posts a quien no ha iniciado sesión. Si no lo ves en una ventana privada, puede que aquí tampoco se pueda leer.'],
            ['¿Y los posts de cuentas con candado?', 'No se pueden descargar. Solo los ven los seguidores aprobados.'],
        ],
        g: {
            t: 'Cómo descargar un video de X (Twitter)',
            d: 'Copia el enlace del post original, elige entre varios videos y guarda también los GIF.',
            p: [
                ['Ve al post original', 'Si el video está en un post citado, ábrelo primero. Con el enlace de la cita podrías obtener otra imagen o nada.'],
                ['Convertir el “GIF” en un GIF real', 'El archivo se guarda como MP4 porque así lo almacena X. La mayoría de las apps de mensajería lo aceptan. Para un .gif necesitas un conversor.'],
            ],
        },
    },
    pin: { g: {
        t: 'Cómo guardar un video de Pinterest en tu dispositivo',
        d: 'Distingue un Pin de video de uno de imagen y pasa el archivo a la galería.',
        p: [
            ['Busca el botón de reproducción', 'Los Pins de video muestran la duración en una esquina. Si solo hay una foto que enlaza a otra web, abre esa web y copia el enlace desde allí.'],
            ['“Guardar” no es descargar', 'El botón rojo de Pinterest añade el Pin a un tablero. Para tener el archivo, copia el enlace del Pin y descárgalo aquí.'],
        ],
    } },
    rd: { g: {
        t: 'Cómo descargar un video de Reddit con sonido',
        d: 'Por qué tantos videos de Reddit se guardan mudos y qué enlace usar para evitarlo.',
        p: [
            ['El origen del problema', 'Reddit guarda la imagen y el sonido en archivos distintos. Al guardar el video directamente solo obtienes la imagen. Con el enlace de la publicación se unen los dos.'],
            ['Qué enlace copiar', 'Usa “Compartir” y “Copiar enlace” en la publicación. No abras el video en otra pestaña: la dirección v.redd.it no lleva a la pista de sonido.'],
        ],
    } },
    sn: {
        h: 'Descargar videos de Snapchat Spotlight e historias',
        d: 'Guarda videos de Spotlight e historias públicas de Snapchat en MP4 o JPG. Solo necesitas el enlace.',
        l: 'Pega el enlace de un Spotlight o de una historia pública de Snapchat y guarda lo que te interese.',
        s: ['En Snapchat, toca compartir y copia el enlace.', 'Pégalo aquí.', 'Si es una historia, marca los Snaps que quieras guardar.'],
        u: 'Spotlight, perfiles públicos con historia (snapchat.com/add/…) y enlaces t.snapchat.com.',
        r: 'MP4 para los videos y JPG para las fotos.',
        q: [
            ['¿Puedo guardar un Snap que me enviaron?', 'No. Los Snaps privados y los chats no tienen un enlace público.'],
            ['¿Por qué la historia aparece vacía?', 'Las historias caducan. Solo se pueden guardar los Snaps que siguen publicados en ese momento.'],
        ],
        g: {
            t: 'Cómo descargar un Spotlight o una historia de Snapchat',
            d: 'Qué contenido de Snapchat es público y cómo guardarlo antes de que desaparezca.',
            p: [
                ['Qué es público', 'Los Spotlight y las historias de perfiles públicos se pueden abrir en cualquier navegador. Las historias para amigos, no.'],
                ['No lo dejes para mañana', 'El enlace de una historia muestra lo que hay publicado ahora. Si quieres un Snap concreto, guárdalo el mismo día.'],
            ],
        },
    },
    vm: {
        h: 'Descargar videos de Vimeo',
        d: 'Descarga videos de Vimeo con enlaces de vimeo.com, del reproductor integrado o de videos ocultos. Elige calidad y guarda.',
        l: 'Pega el enlace de un video de Vimeo y guárdalo para verlo sin conexión.',
        s: ['Copia la dirección del video o usa el botón de compartir de Vimeo.', 'Pégala aquí y mira las calidades disponibles.', 'Elige una y guarda.'],
        u: 'vimeo.com/número, player.vimeo.com/video/número y videos ocultos con su código completo.',
        r: 'Un MP4 directo cuando existe. Si Vimeo solo ofrece streaming, la imagen y el sonido se unen en un archivo.',
        q: [
            ['¿Por qué falla si en otra web se ve bien?', 'El autor puede permitir la reproducción solo en su sitio. Vimeo rechaza el video en cualquier otro lugar.'],
            ['¿Y los videos con contraseña o de alquiler?', 'No se pueden descargar aquí.'],
        ],
        g: {
            t: 'Cómo descargar un video de Vimeo',
            d: 'Consigue el enlace de un video de Vimeo insertado en otra web y no pierdas el código de los videos ocultos.',
            p: [
                ['Videos insertados en otra página', 'Pulsa el icono de compartir (avión de papel) dentro del reproductor. Si el autor lo permite, verás el enlace de vimeo.com.'],
                ['El código de los videos ocultos', 'En vimeo.com/123456789/abcdef, la última parte es imprescindible. Sin ella, Vimeo responde que el video no existe.'],
            ],
        },
    },
    sc: {
        h: 'Descargar música de SoundCloud',
        d: 'Descarga canciones públicas de SoundCloud como archivo de audio. Compatible con enlaces privados y on.soundcloud.com.',
        l: 'Pega el enlace de una canción de SoundCloud y guárdala como archivo de audio.',
        s: ['Abre la canción, toca “Compartir” y copia el enlace.', 'Pégalo aquí.', 'Guarda el archivo.'],
        u: 'soundcloud.com/artista/canción, enlaces on.soundcloud.com y enlaces privados con código s-. No admite listas ni álbumes.',
        r: 'Un MP3 cuando SoundCloud lo ofrece. En otro caso, se reconstruye el audio de la transmisión.',
        q: [
            ['¿Por qué solo se oyen 30 segundos?', 'Es una canción de SoundCloud Go+. Sin suscripción solo hay una muestra, y aquí tampoco está completa.'],
            ['¿Puedo descargar una lista?', 'No con su enlace. Pega los enlaces de las canciones, uno por línea.'],
        ],
        g: {
            t: 'Cómo descargar una canción de SoundCloud',
            d: 'Mira primero si el artista ofrece la descarga y usa bien los enlaces privados.',
            p: [
                ['Quizá ya sea descargable', 'Algunos artistas activan “Descargar archivo” en el menú “Más”. Es la mejor opción, porque obtienes el archivo original.'],
                ['Enlaces privados', 'Terminan en s- y un código. Pégalo entero; si falta el final, SoundCloud dirá que la pista no existe.'],
            ],
        },
    },
    mg: {
        h: 'Descargar imágenes gratis de Magnific',
        d: 'Guarda las fotos, imágenes de IA y vistas previas de vídeo que Magnific (antes Freepik) ofrece gratis. Pega el enlace del recurso. Los archivos Premium no están incluidos.',
        l: '¿Has visto una foto o un clip gratis en Magnific? Pega el enlace de su página y guarda la imagen o la vista previa.',
        s: ['Abre un recurso marcado como gratis. Su dirección contiene «free-».', 'Pega aquí el enlace de la página.', 'Si Magnific bloquea el acceso, abre la página en Chrome o Edge y usa la extensión de FreeSaveVideo. Si es un vídeo, dale antes a reproducir.', 'Guarda la imagen o la vista previa y mira si hay que citar al autor.'],
        u: 'Páginas de fotos, imágenes de IA, vectores, PSD y vídeos gratuitos de magnific.com. También valen los enlaces directos a una imagen o un vídeo de Magnific y los antiguos de magnific.ai.',
        r: 'Obtienes lo que se ve en la página: una imagen o un clip de muestra. De los vectores y PSD se guarda la imagen de muestra, no el archivo editable.',
        q: [
            ['¿Magnific es lo mismo que Freepik?', 'Sí, Freepik pasó a llamarse Magnific. El antiguo ampliador de imágenes de magnific.ai sigue funcionando aparte para quienes ya lo usaban.'],
            ['¿Puedo descargar recursos Premium?', 'No. Lo que exige suscripción, créditos o iniciar sesión queda fuera.'],
            ['¿Tengo que citar al autor?', 'Muchas veces sí. La licencia aparece en la página del recurso y no cambia por guardarlo aquí.'],
        ],
    },
};

export default copy;
