import type { PlatformCopySet } from './types';

const copy: PlatformCopySet = {
    wx: {
        h: 'Videos aus WeChat-Artikeln herunterladen',
        d: 'Speichere die Videos aus einem öffentlichen WeChat-Artikel als MP4. Link von mp.weixin.qq.com einfügen und die gewünschten Clips auswählen.',
        l: 'Füge den Link eines WeChat-Artikels ein. Alle darin eingebetteten Videos erscheinen als Liste, aus der du auswählst.',
        s: ['Öffne den Artikel in WeChat, tippe auf ⋯ und wähle „Link kopieren“.', 'Füge den Link hier ein und warte auf die Liste.', 'Markiere die gewünschten Videos und speichere sie als MP4.'],
        u: 'Artikel offizieller Konten (mp.weixin.qq.com/s/…) und geteilte Links aus WeChat Channels.',
        r: 'Für jedes Video eine eigene MP4-Datei. Ein Channels-Link liefert genau ein Video.',
        q: [
            ['Brauche ich ein WeChat-Konto?', 'Zum Herunterladen nicht. Der Artikel muss sich nur ohne Anmeldung im Browser öffnen lassen.'],
            ['Warum fehlt ein Video aus dem Artikel?', 'Erkannt werden nur direkt eingebettete Videos. Gelöschte Clips und solche, die eine andere App öffnen, tauchen nicht auf.'],
        ],
        g: {
            t: 'So speicherst du Videos aus einem WeChat-Artikel',
            d: 'Den richtigen Artikel-Link aus WeChat kopieren, einzelne Videos auswählen und fehlende Clips verstehen.',
            p: [
                ['Den Link kopieren, nicht weiterleiten', 'Das Menü ⋯ findest du oben rechts. Die Adresse muss mit mp.weixin.qq.com/s beginnen. Ein Screenshot oder eine weitergeleitete Karte hilft nicht.'],
                ['Prüfen, ob der Artikel öffentlich ist', 'Öffne den Link in einem privaten Browserfenster. Läuft das Video dort, lässt es sich auch speichern.'],
            ],
        },
    },
    wb: {
        h: 'Weibo-Videos herunterladen',
        d: 'Lade öffentliche Weibo-Videos über einen Link von weibo.com, m.weibo.cn oder t.cn als MP4 herunter, in der besten angebotenen Version.',
        l: 'Füge den Link zu einem Weibo-Beitrag ein und speichere das Video als MP4. Auch t.cn-Kurzlinks funktionieren.',
        s: ['Öffne den Beitrag und kopiere den Link über das Teilen-Menü.', 'Füge ihn hier ein. Kurzlinks werden bis zum Originalbeitrag verfolgt.', 'Speichere die MP4-Datei.'],
        u: 'Beiträge und Videoseiten auf weibo.com, die mobile Seite m.weibo.cn und t.cn-Kurzlinks.',
        r: 'Weibo hält oft mehrere Fassungen eines Videos bereit. Verwendet wird die mit der höheren Auflösung oder Bitrate.',
        q: [
            ['Ich kann kein Chinesisch. Wo finde ich den Link?', 'Im Player steht „复制视频地址“, also „Videoadresse kopieren“. Alternativ nimmst du die Adresse aus der Browserzeile.'],
            ['Gestern ging der Link noch, heute nicht.', 'Videoadressen von Weibo laufen ab. Öffne den Beitrag erneut und kopiere einen frischen Link.'],
        ],
        g: {
            t: 'So lädst du ein Weibo-Video herunter',
            d: 'Wo Weibo den Videolink versteckt, auch ohne Chinesischkenntnisse, und was bei abgelaufenen Links hilft.',
            p: [
                ['Der richtige Knopf', 'Fahre mit der Maus über das Video: „复制视频地址“ kopiert die Adresse. In der App tippst du auf Teilen und dann auf das Kettensymbol.'],
                ['Links ohne Video', 'Profile, Kommentarspalten und Suchergebnisse führen zu keinem bestimmten Video. Öffne zuerst den Beitrag selbst.'],
            ],
        },
    },
    tt: {
        h: 'Toutiao-Videos herunterladen',
        d: 'Speichere öffentliche Videos von Toutiao (今日头条), der chinesischen Nachrichten-App, als MP4. Ein Link aus dem Browser oder der App reicht.',
        l: 'Füge den Link eines Videos von Toutiao ein, dem chinesischen Nachrichtenportal, und speichere es als MP4.',
        s: ['Öffne das Video auf Toutiao und kopiere den Link.', 'Füge ihn hier ein.', 'Speichere das MP4.'],
        u: 'Seiten mit einem einzelnen Video auf toutiao.com und m.toutiao.com. Startseite und Suchergebnisse gehen nicht.',
        r: 'Ein MP4 mit Ton in der besten Fassung, die Toutiao anbietet. Bei vielen Videos gibt es nur eine.',
        q: [
            ['Brauche ich ein Toutiao-Konto?', 'Nein, solange sich das Video im Browser ohne Anmeldung ansehen lässt.'],
            ['Warum wird kein Video gefunden?', 'Vielleicht wurde es gelöscht, oder der Link führt zu einem Artikel ohne Video. Prüfe, ob es auf der Seite noch läuft.'],
        ],
        g: {
            t: 'So lädst du ein Toutiao-Video herunter',
            d: 'Den Link eines Toutiao-Videos aus App oder Browser kopieren und das Video als MP4 speichern.',
            p: [
                ['Erst öffnen, dann kopieren', 'Startseite und Kanäle zeigen viele Videos gleichzeitig. Öffne das gewünschte Video und kopiere dann die Adresse oder nutze den Teilen-Knopf.'],
                ['Nur eine Qualität vorhanden', 'Das ist bei Toutiao üblich, denn viele Videos wurden nur in einer Auflösung hochgeladen. Gibt es mehrere, wird die bessere genommen.'],
            ],
        },
    },
    tk: {
        h: 'TikTok-Videos ohne Wasserzeichen herunterladen',
        d: 'Speichere TikToks als MP4 ohne das wandernde Logo, wenn TikTok eine saubere Fassung hat, oder die Bilder eines Foto-Posts.',
        l: 'Füge einen TikTok-Link ein und speichere das Video ohne das Logo, das über das Bild springt. Bei Foto-Posts bekommst du die Bilder.',
        s: ['Tippe in TikTok auf „Teilen“ und dann auf „Link kopieren“.', 'Füge den Link hier ein.', 'Speichere das Video. Bei Foto-Posts wählst du die Bilder aus.'],
        u: 'Links zu einem einzelnen Beitrag (tiktok.com/@name/video/…), Foto-Posts und die kurzen Links von vm.tiktok.com und vt.tiktok.com. Ein Profil sagt nicht, welches Video du meinst.',
        r: 'Ein MP4 mit Originalton oder einzelne Bilddateien bei Foto-Posts.',
        q: [
            ['Ist das Wasserzeichen immer weg?', 'Das Logo von TikTok fehlt, wenn es eine saubere Fassung gibt. Ein Logo, das der Ersteller selbst eingebaut hat, bleibt.'],
            ['Kann ich ein privates TikTok speichern?', 'Nein. Das Video muss sich ohne Anmeldung öffnen lassen.'],
        ],
        g: {
            t: 'TikTok-Video auf Handy oder PC speichern',
            d: 'TikTok-Link kopieren, Video speichern und in der Galerie von iPhone oder Android wiederfinden.',
            p: [
                ['Das Video in die Galerie bekommen', 'Auf Android liegt es meist im Album „Downloads“. Auf dem iPhone landet es in der App „Dateien“: öffnen, auf Teilen tippen und „Video sichern“ wählen.'],
                ['Der Link wird nicht erkannt', 'Prüfe, ob du versehentlich das Profil kopiert hast. Bei alten Kurzlinks hilft es, das Video neu zu öffnen und den Link noch einmal zu kopieren. Manche Videos sind nur in einzelnen Ländern sichtbar.'],
            ],
        },
    },
    tkl: {
        h: 'TikTok-Playlists herunterladen',
        d: 'Öffne eine öffentliche TikTok-Playlist, wähle die Videos aus und lade sie in einem Rutsch herunter. Mehrere einzelne Links gehen auch.',
        l: 'Füge den Link zu einer öffentlichen Playlist ein und kreuze an, welche Videos du haben willst.',
        s: ['Öffne die Playlist in TikTok und kopiere ihren Link.', 'Füge ihn hier ein, dann siehst du die enthaltenen Videos.', 'Nimm den Haken bei allem weg, was du nicht brauchst, und starte.'],
        u: 'Öffentliche Playlists (tiktok.com/@name/playlist/…) und geteilte Sammlungen. Du kannst auch mehrere Videolinks einfügen, einen pro Zeile.',
        r: 'Pro Video eine Datei mit dem Titel als Namen. Klappt eines nicht, wiederholst du nur dieses.',
        q: [
            ['Kann ich alle Videos eines Profils herunterladen?', 'Nicht über den Profil-Link. Nimm eine Playlist des Erstellers oder füge die Links der Videos ein.'],
            ['Warum fehlen Videos in der Liste?', 'Gelöschte, private oder in deiner Region gesperrte Videos zählt TikTok mit, sie lassen sich aber nicht öffnen.'],
        ],
        g: {
            t: 'Mehrere TikToks auf einmal herunterladen',
            d: 'Zwei Wege zu vielen TikToks: über den Link einer Playlist oder über eine eigene Linkliste.',
            p: [
                ['Playlists eines Creators finden', 'Sie stehen im Profil oberhalb der Videos. Nicht jeder Creator hat welche. Öffne eine Playlist und kopiere ihren Link über Teilen.'],
                ['Ohne Playlist: Links sammeln', 'Sammle die Videolinks in einer Notiz, einen pro Zeile, und füge alles zusammen ein. Teste zuerst zwei oder drei, um die Qualität zu prüfen.'],
            ],
        },
    },
    tka: {
        h: 'TikTok-Ton herunterladen',
        d: 'Speichere nur die Musik oder die Stimme aus einem TikTok. Link einfügen, Audio wählen, fertig.',
        l: 'Füge den Link eines TikToks ein, stelle auf Audio und behalte nur den Ton.',
        s: ['Kopiere den Link des Videos in TikTok.', 'Stelle hier auf Audio um und füge den Link ein.', 'Speichere die Tondatei.'],
        u: 'Du brauchst den Link eines Videos. Die Seite eines Sounds (tiktok.com/music/…) geht nicht; öffne dort eines der Videos.',
        r: 'Die Datei bleibt in dem Format, das TikTok liefert, meist M4A oder MP3. Umwandeln macht den Klang nicht besser.',
        q: [
            ['Bekomme ich das ganze Lied?', 'Nein, nur den Ausschnitt, der im Video läuft.'],
            ['Warum ist die Datei stumm?', 'TikTok schaltet manche Videos wegen Urheberrechten stumm. Dann fehlt der Ton auch in der Datei.'],
        ],
        g: {
            t: 'Den Ton aus einem TikTok speichern',
            d: 'TikTok-Sound als Audiodatei sichern, Originalton und Musik unterscheiden und als Klingelton nutzen.',
            p: [
                ['Originalton oder Song?', 'Steht „Originalton“ am Video, hörst du in der Datei auch die Stimme und alle Geräusche. Bei einem Song aus dem Katalog bekommst du den verwendeten Ausschnitt, nicht das ganze Lied.'],
                ['Als Klingelton verwenden', 'Auf Android wählst du die Datei in den Toneinstellungen aus. Auf dem iPhone führt der Weg über GarageBand, wo du sie als Klingelton exportierst.'],
            ],
        },
    },
    dy: {
        h: 'Douyin-Videos ohne Wasserzeichen herunterladen',
        d: 'Lade Videos von Douyin, dem chinesischen TikTok, ohne App herunter. Link von v.douyin.com einfügen und als MP4 speichern.',
        l: 'Füge einen Link von Douyin ein, der chinesischen Version von TikTok, und speichere das Video als MP4. App und chinesische Nummer brauchst du nicht.',
        s: ['Kopiere den Link über den Teilen-Knopf in Douyin. Der chinesische Text drumherum stört nicht.', 'Füge alles hier ein.', 'Speichere das Video als MP4.'],
        u: 'Kurzlinks von v.douyin.com sowie Seiten einzelner Videos und Notizen (/video/…, /note/…).',
        r: 'Eine MP4 ohne Douyin-Logo, sofern es diese Fassung gibt. Untertitel des Autors gehören zum Bild und bleiben.',
        q: [
            ['Funktionieren hier auch TikTok-Links?', 'Douyin und TikTok sind getrennte Plattformen. Für TikTok gibt es eine eigene Seite.'],
            ['Geht das außerhalb Chinas?', 'Meistens ja. Einige Videos sind regional gesperrt oder nur für Freunde sichtbar.'],
        ],
        g: {
            t: 'Douyin-Video herunterladen, ohne Chinesisch zu können',
            d: 'Welchen Knopf du in Douyin brauchst und welche Seiten sich nicht zum Kopieren eignen.',
            p: [
                ['Hier tippen', 'Der Pfeil am rechten Rand öffnet das Teilen-Menü. Wähle „复制链接“ (Link kopieren). Im Browser klickst du das Video an, bis /video/ und eine Zahl in der Adresse stehen.'],
                ['Diese Adressen helfen nicht', 'Enthält der Link „search“ oder „jingxuan“, hast du eine Such- oder Empfehlungsseite kopiert. Öffne zuerst das Video.'],
            ],
        },
    },
    dya: {
        h: 'Ton aus einem Douyin-Video speichern',
        d: 'Hol dir Musik oder Stimme aus einem Douyin-Video als Audiodatei, direkt im Browser.',
        l: 'Stelle auf Audio um, füge den Link eines Douyin-Videos ein und speichere nur den Ton.',
        s: ['Kopiere den Link des Videos in Douyin.', 'Schalte den Audiomodus ein und füge den Link ein.', 'Speichere die Datei. Sie trägt den Titel des Videos.'],
        u: 'Dieselben Links wie beim Video: v.douyin.com, /video/… und /note/….',
        r: 'Die komplette Tonspur. Spricht jemand über die Musik, ist beides in der Datei.',
        q: [
            ['Lassen sich Stimme und Musik trennen?', 'Hier nicht. Der Ton bleibt so, wie er im Video gemischt ist.'],
            ['Reicht der Link zu einem Song auf Douyin?', 'Nein. Öffne ein Video, das den Song verwendet, und kopiere dessen Link.'],
        ],
        g: {
            t: 'Musik aus einem Douyin-Video sichern',
            d: 'Den Ton eines Douyin-Videos speichern und herausfinden, wie der Song heißt.',
            p: [
                ['Den Songtitel finden', 'Er läuft neben der drehenden Scheibe unten rechts durch. „原声“ bedeutet Originalton des Autors, also kein veröffentlichter Song.'],
                ['Ein Video ohne Gerede wählen', 'Viele Videos benutzen denselben Song. Nimm eines, in dem niemand spricht, dann klingt die Aufnahme deutlich sauberer.'],
            ],
        },
    },
    dyl: {
        h: 'Douyin-Sammlungen herunterladen',
        d: 'Öffne eine Douyin-Sammlung (合集), wähle Folgen aus und lade sie zusammen als MP4 herunter.',
        l: 'Kurzserien stehen auf Douyin oft in einer Sammlung. Füge den Link ein und wähle die Folgen, die du behalten willst.',
        s: ['Kopiere den Link der Sammlung oder einer ihrer Folgen.', 'Füge ihn hier ein und sieh dir die Liste an.', 'Markiere die Folgen und starte den Download.'],
        u: 'Links zu Sammlungen oder ein einzelnes Video daraus, wenn Douyin die Zugehörigkeit mitliefert.',
        r: 'Eine MP4 pro Folge. Fehlgeschlagene Folgen kannst du einzeln wiederholen.',
        q: [
            ['Bekomme ich immer die ganze Sammlung?', 'Du bekommst die Folgen, die Douyin gerade anzeigt. Bezahlte und gelöschte Folgen fehlen.'],
            ['Kann ich nur einzelne Folgen laden?', 'Ja. Entferne vor dem Start einfach die übrigen Häkchen.'],
        ],
        g: {
            t: 'Eine ganze Douyin-Serie herunterladen',
            d: 'Eine Douyin-Sammlung erkennen und die Folgen in der richtigen Reihenfolge speichern.',
            p: [
                ['Eine Sammlung erkennen', 'Unter dem Video erscheint eine Leiste mit „合集“ und der Zahl der Folgen. Fehlt sie, ist es ein Einzelvideo.'],
                ['Die Reihenfolge behalten', 'Die Dateien heißen wie die Videos, und die Folgennummer fehlt manchmal. Lade lange Serien in kleinen Portionen.'],
            ],
        },
    },
    bl: {
        h: 'Bilibili-Videos herunterladen',
        d: 'Lade öffentliche Bilibili-Videos über einen BV- oder b23.tv-Link herunter, einzelne Teile oder ganze Sammlungen.',
        l: 'Füge den Link eines Bilibili-Videos ein. Hat es mehrere Teile, entscheidest du, welche gespeichert werden.',
        s: ['Kopiere die Adresse der Videoseite oder den b23.tv-Link aus der App.', 'Füge ihn hier ein und wähle bei mehreren Teilen aus.', 'Nimm eine verfügbare Qualität und speichere die Datei.'],
        u: 'bilibili.com/video/BV…, Kurzlinks von b23.tv und Videos mit mehreren Teilen (?p=2).',
        r: 'Eine Datei mit Bild und Ton. Bilibili speichert beides getrennt, hier wird es zusammengefügt.',
        q: [
            ['Warum fehlt 1080p oder 4K?', 'Einige Qualitätsstufen gibt Bilibili nur an angemeldete oder zahlende Mitglieder heraus. Hier siehst du, was ohne Konto verfügbar ist.'],
            ['Werden die durchlaufenden Kommentare mitgespeichert?', 'Nein. „Danmaku“ blendet nur der Player ein, sie gehören nicht zum Video.'],
        ],
        g: {
            t: 'So lädst du ein Bilibili-Video herunter',
            d: 'Einzelvideo, Teile oder Sammlung: Bilibili verstehen und erkennen, was ein Konto verlangt.',
            p: [
                ['Teile und Sammlungen', 'Rechts neben dem Player steht eine Liste. „视频选集“ sind Teile desselben Videos, „合集“ sind zusammengefasste Einzelvideos. Auswählen kannst du in beiden Fällen.'],
                ['Was sich nicht speichern lässt', 'Bezahlte Kurse, Anime für Mitglieder und gesperrte Videos verlangen ein Konto. Ein Test im privaten Browserfenster zeigt es sofort.'],
            ],
        },
    },
    bll: {
        h: 'Bilibili-Sammlungen und Listen herunterladen',
        d: 'Mehrere Teile, eine Sammlung oder eine öffentliche Bilibili-Liste auf einmal laden. Link einfügen und Videos ankreuzen.',
        l: 'Füge den Link einer Sammlung, einer Liste oder eines mehrteiligen Videos ein und lade nur, was du ankreuzt.',
        s: ['Kopiere den Link der Sammlung oder eines Videos daraus.', 'Füge ihn hier ein, um die Liste zu laden.', 'Kreuze die Videos an und stelle sie in die Warteschlange.'],
        u: 'Mehrteilige Videos, Sammlungen (合集) und öffentliche Listen eines Nutzers.',
        r: 'Jeder Teil ist eine eigene Aufgabe mit eigenem Titel und lässt sich einzeln wiederholen.',
        q: [
            ['Muss ich den Link der Sammlung suchen?', 'Oft nicht. Meist genügt ein Video, das dazugehört.'],
            ['Geht das mit meinen Favoriten?', 'Nur wenn der Ordner öffentlich ist und Bilibili ihn ohne Anmeldung zeigt.'],
        ],
    },
    iq: {
        h: 'Kostenlose iQIYI-Videos herunterladen',
        d: 'Speichere kostenlose iQIYI-Videos als MP4, ohne die Werbung des Players. VIP-Inhalte werden nicht unterstützt.',
        l: 'Füge die Seite eines kostenlosen iQIYI-Videos ein und erhalte eine einzige MP4 ohne die eingeblendete Werbung.',
        s: ['Prüfe, ob das Video ohne Anmeldung komplett läuft.', 'Kopiere die Adresse iqiyi.com/v_….html und füge sie hier ein.', 'Warte, bis die Datei zusammengesetzt ist, und speichere sie.'],
        u: 'Seiten eines bestimmten Videos mit „v_“ in der Adresse.',
        r: 'Eine MP4 mit der Sendung. iQIYI liefert sie in kleinen Stücken, die hier ohne neue Komprimierung verbunden werden.',
        q: [
            ['Kann ich VIP-Serien laden?', 'Nein. VIP-, Bezahl- und DRM-geschützte Inhalte lassen sich nicht speichern.'],
            ['Das Video ist in meinem Land nicht verfügbar.', 'Viele iQIYI-Titel sind nur für bestimmte Länder lizenziert. Läuft das Video bei dir nicht, klappt auch der Download nicht.'],
        ],
        g: {
            t: 'So lädst du ein iQIYI-Video herunter',
            d: 'Prüfen, ob ein iQIYI-Video kostenlos ist, die richtige Seite kopieren und die Wartezeit verstehen.',
            p: [
                ['Kostenlos oder VIP?', 'Das Etikett „VIP“ steht auf dem Vorschaubild. Endet das Video nach ein paar Minuten Vorschau, ist der Rest geschützt.'],
                ['Die Seite der Folge kopieren', 'Die Übersicht einer Serie enthält alle Folgen. Starte die gewünschte Folge und kopiere erst dann die Adresse.'],
            ],
        },
    },
    hk: {
        h: 'Haokan-Videos (Baidu) herunterladen',
        d: 'Lade öffentliche Videos von Haokan, der Videoplattform von Baidu. Link mit vid einfügen und als MP4 speichern.',
        l: 'Haokan ist die Kurzvideo-Plattform von Baidu. Füge die Adresse eines Videos ein und speichere es als MP4.',
        s: ['Öffne das Video auf haokan.baidu.com.', 'Kopiere die ganze Adresse samt vid-Nummer und füge sie hier ein.', 'Speichere die MP4-Datei.'],
        u: 'Adressen wie haokan.baidu.com/v?vid=…. Die vid-Nummer bezeichnet das Video.',
        r: 'Die beste MP4, die Haokan zu diesem Video hat.',
        q: [
            ['Ich habe das Video über Baidu gefunden. Reicht der Link?', 'Nein, das ist ein Suchergebnis. Öffne es und kopiere die Adresse von haokan.baidu.com.'],
            ['Brauche ich die Haokan-App?', 'Nein, alles läuft im Browser.'],
        ],
        g: {
            t: 'So lädst du ein Haokan-Video herunter',
            d: 'Die vid-Nummer in der Haokan-Adresse finden und das Baidu-Video als MP4 speichern.',
            p: [
                ['Auf die vid-Nummer kommt es an', 'In haokan.baidu.com/v?vid=123… steht diese Zahl für das Video. Wird sie beim Kopieren abgeschnitten, lässt es sich nicht mehr zuordnen.'],
                ['Das Video ist verschwunden', 'Baidu zeigt in der Suche auch Videos, die längst entfernt wurden. Öffnet sich die Seite, ohne dass etwas läuft, suche nach einer anderen Kopie.'],
            ],
        },
    },
    ks: {
        h: 'Kuaishou-Videos herunterladen',
        d: 'Lade Kuaishou-Videos über einen v.kuaishou.com-Link als MP4 herunter, ohne Wasserzeichen, wenn es diese Fassung gibt.',
        l: 'Füge einen Teilen-Link aus Kuaishou ein und speichere das Video als MP4.',
        s: ['Tippe in Kuaishou auf den Teilen-Pfeil und kopiere den Link.', 'Füge den kompletten Text hier ein.', 'Speichere die MP4 oder nimm nur den Ton.'],
        u: 'Links von v.kuaishou.com und Seiten wie kuaishou.com/short-video/….',
        r: 'Eine MP4, benannt nach dem Titel des Videos.',
        q: [
            ['Funktioniert das auch mit Kwai?', 'Diese Seite ist für Kuaishou gedacht. Die internationale App Kwai verwendet andere Adressen, die hier nicht unterstützt werden.'],
            ['Kann ich mehrere Links einfügen?', 'Ja, einen pro Zeile. Jedes Video bekommt eine eigene Aufgabe.'],
        ],
        g: {
            t: 'So lädst du ein Kuaishou-Video herunter',
            d: 'Einen Kuaishou-Link trotz chinesischem Menü kopieren und das Video auf dem Handy speichern.',
            p: [
                ['Das Teilen-Menü', 'Suche das Kettensymbol mit „复制链接“. Mitkopiert wird ein chinesischer Satz. Füge alles ein, ohne etwas zu kürzen.'],
                ['Es erscheint eine Anmeldeseite', 'Manche Videos sind nur mit Kuaishou-Konto sichtbar. Sie lassen sich von außen nicht lesen.'],
            ],
        },
    },
    nv: {
        h: 'NAVER-Videos herunterladen',
        d: 'Lade öffentliche NAVER Shorts und Clips über einen Link von naver.me oder clip.naver.com als MP4 herunter.',
        l: 'Füge einen Link zu NAVER Shorts oder NAVER Clip ein und speichere das Video als MP4.',
        s: ['Öffne das Video in NAVER und tippe auf Teilen (공유).', 'Kopiere die URL und füge sie hier ein.', 'Wähle die Qualität, falls es mehrere gibt, und speichere.'],
        u: 'Kurzlinks von naver.me, m.naver.com/shorts mit mediaId und clip.naver.com.',
        r: 'Eine MP4 in der besten Qualität, die NAVER anbietet.',
        q: [
            ['Warum klappt mein NAVER-Shorts-Link nicht?', 'Endet er auf /shorts, ist es die Startseite. Der Link eines Videos enthält mediaId oder beginnt mit naver.me.'],
            ['Geht das mit NAVER TV oder Livestreams?', 'Nein, die Seite ist für Shorts und Clips gedacht.'],
        ],
        g: {
            t: 'So lädst du ein NAVER-Video herunter',
            d: 'Den Teilen-Knopf in NAVER finden, den Link des Clips kopieren und das Video speichern.',
            p: [
                ['Teilen auf Koreanisch', 'Der Knopf heißt „공유“, das Kopieren „URL 복사“. Du bekommst einen Kurzlink von naver.me.'],
                ['Clips in einem Blog', 'Öffne den Clip zuerst im Vollbild und teile ihn von dort. Der Link zum Blogbeitrag sagt nicht immer, welcher Clip gemeint ist.'],
            ],
        },
    },
    xhs: {
        h: 'Xiaohongshu (RedNote): Videos und Fotos herunterladen',
        d: 'Speichere Videos und Fotoalben aus Xiaohongshu, auch RedNote genannt. Funktioniert mit xhslink.com-Links.',
        l: 'Füge den Link eines Beitrags aus Xiaohongshu (RedNote) ein und speichere das Video oder ausgewählte Fotos.',
        s: ['Tippe im Beitrag auf Teilen und kopiere den Link.', 'Füge den ganzen Text ein, der Link darin wird erkannt.', 'Speichere das Video oder kreuze die Fotos an.'],
        u: 'xhslink.com, xiaohongshu.com/explore/… und rednote.com. Lass den Teil xsec_token in der Adresse stehen.',
        r: 'MP4 für Videos, JPG für Fotos. Bewegte Fotos werden als Clip gespeichert, wenn der Beitrag sie enthält.',
        q: [
            ['Sind Xiaohongshu und RedNote dasselbe?', 'Ja. RedNote ist der internationale Name derselben App.'],
            ['Warum geht ein älterer Link nicht mehr?', 'Die Links enthalten einen Code, der abläuft. Öffne den Beitrag und kopiere einen neuen.'],
        ],
        g: {
            t: 'Videos und Fotos aus Xiaohongshu speichern',
            d: 'Einen gültigen RedNote-Link bekommen und das Video oder das ganze Album herunterladen.',
            p: [
                ['Aus der App teilen', 'Beim Kopieren aus der Browserzeile geht der Zugangscode leicht verloren. Der Teilen-Knopf der App erzeugt einen vollständigen Link.'],
                ['Video oder Fotos mit Musik?', 'Viele Beiträge, die von selbst laufen, sind Fotos mit Hintergrundmusik. Dann bekommst du Bilder und keine MP4.'],
            ],
        },
    },
    ig: {
        h: 'Instagram-Videos und -Fotos herunterladen',
        d: 'Speichere Videos, Fotos und Karussells aus öffentlichen Instagram-Beiträgen. Link einfügen und auswählen, was du behalten willst.',
        l: 'Füge den Link zu einem öffentlichen Beitrag ein und speichere das Video oder die Fotos. Bei Karussells kannst du ein Bild oder alle nehmen.',
        s: ['Tippe beim Beitrag auf den Papierflieger und dann auf „Link kopieren“.', 'Füge den Link hier ein.', 'Wähle bei einem Karussell aus, was du brauchst, und speichere.'],
        u: 'Beiträge (/p/), Reels (/reel/) und ältere IGTV-Videos (/tv/). Der Link zu einem Profil reicht nicht.',
        r: 'Videos kommen als MP4 mit Ton, Fotos als JPG.',
        q: [
            ['Geht das bei privaten Konten, denen ich folge?', 'Nein. Dein Instagram-Konto wird hier nicht benutzt, deshalb sind nur öffentliche Beiträge sichtbar.'],
            ['Warum gibt es nur eine Qualität?', 'Instagram bietet für die meisten Videos nur eine fertige Datei an. Genau die bekommst du.'],
        ],
        g: {
            t: 'So lädst du Videos und Fotos von Instagram herunter',
            d: 'Den Link eines Instagram-Beitrags auf iPhone, Android oder PC kopieren und die Datei später wiederfinden.',
            p: [
                ['Am Computer', 'Klicke auf das Datum des Beitrags. In der Adresszeile steht dann ein Link mit /p/ oder /reel/, den du kopieren kannst.'],
                ['Auf dem iPhone in „Fotos“ sichern', 'Safari legt die Datei unter „Dateien“ im Ordner „Downloads“ ab. Öffne sie, tippe auf Teilen und wähle „Video sichern“.'],
            ],
        },
    },
    yt: {
        h: 'YouTube-Videos herunterladen',
        d: 'Suche auf YouTube oder füge einen Link ein und speichere das Video als MP4 oder nur den Ton als MP3. Für Videos, Shorts und öffentliche Playlists.',
        l: 'Titel suchen oder Link einfügen, Qualität wählen und das Video oder nur den Ton speichern.',
        s: ['Gib einen Titel in die Suche ein oder füge einen YouTube-Link ein.', 'Wähle Video oder Audio und danach die Qualität.', 'Starte den Download und lass die Seite offen, bis die Datei gespeichert ist.'],
        u: 'Links zu einem einzelnen Video funktionieren: youtube.com/watch, youtu.be, Shorts und beendete Livestreams. Bei einer öffentlichen Playlist erscheint eine Liste, in der du die gewünschten Videos ankreuzt. Bei einer Kanalseite ist nicht klar, welches Video du meinst.',
        r: 'Das Video kommt als MP4 mit Ton. Für Audio stehen MP3, M4A, Opus und WAV zur Wahl. Hohe Qualität liefert YouTube mit getrenntem Bild und Ton. Beides wird vor dem Speichern zusammengefügt, was bei langen Videos etwas dauert.',
        q: [
            ['Warum fehlt 1080p oder 4K?', 'Es gibt nur die Qualitäten, die YouTube für das Video hat. Frisch hochgeladene Videos sind oft erst niedrig aufgelöst und werden nach ein paar Stunden schärfer.'],
            ['Kann ich nur die Musik speichern?', 'Ja, stell vor dem Start auf Audio um. MP3 läuft auf fast jedem Gerät.'],
            ['Wo liegt die Datei auf dem Handy?', 'Auf Android meist im Ordner „Downloads“. Auf dem iPhone in der App „Dateien“. Über „Teilen“ und „Video sichern“ kommt sie in die Fotos-App.'],
            ['Brauche ich ein Konto?', 'Für öffentliche Videos brauchst du kein YouTube-Konto. FreeSaveVideo bittet dich eventuell, dich vor dem Download anzumelden.'],
        ],
        g: {
            t: 'So lädst du ein YouTube-Video herunter',
            d: 'Video oder Ton, welche Qualität sinnvoll ist und was bei einem fehlerhaften YouTube-Link hilft.',
            p: [
                ['Welche Qualität?', 'Für das Handy reicht 720p und spart viel Speicherplatz. Für große Bildschirme lohnt sich 1080p oder mehr. Bei hoher Qualität trennt YouTube Bild und Ton, das Zusammenfügen dauert einen Moment.'],
                ['Der Link enthält eine Playlist', 'Kopierst du die Adresse, während eine Playlist läuft, steht &list= darin. Du kannst dann nur dieses Video oder die ganze Liste laden.'],
                ['Was nicht geht', 'Private Videos, Inhalte für Kanalmitglieder und noch laufende Livestreams sind nicht verfügbar.'],
            ],
        },
    },
    yts: {
        h: 'YouTube Shorts herunterladen',
        d: 'Speichere YouTube Shorts als MP4 im Hochformat oder nur den Ton. Funktioniert mit Links zu /shorts/ und youtu.be.',
        l: 'Füge den Link eines Shorts ein, wähle Video oder Ton und speichere die Datei.',
        s: ['Tippe im Short auf „Teilen“ und „Link kopieren“.', 'Füge den Link hier ein und wähle die Qualität oder nur Audio.', 'Speichere die fertige Datei.'],
        u: 'youtube.com/shorts/… sowie die youtu.be- und watch-Links desselben Videos.',
        r: 'Ein MP4 im Hochformat mit Ton. Liegen Bild und Ton getrennt vor, werden sie vorher zusammengefügt.',
        q: [
            ['Warum fehlt 1080p?', 'Du siehst die Qualitäten, die YouTube hat. Viele Shorts wurden kleiner hochgeladen, und ganz neue werden noch verarbeitet.'],
            ['Kann ich nur das Lied speichern?', 'Du bekommst den ganzen Ton des Shorts. Spricht jemand darüber, hörst du das auch.'],
        ],
        g: {
            t: 'So lädst du ein YouTube Short herunter',
            d: 'Den Link eines Shorts in App oder Browser kopieren und das Video auf dem Handy speichern.',
            p: [
                ['Nicht weiterwischen', 'Im Browser ändert sich die Adresse mit jedem Short. Kopiere sie, solange das richtige Video zu sehen ist.'],
                ['Vor dem erneuten Hochladen', 'Ein heruntergeladenes Short gehört weiter seinem Urheber. Hol dir die Erlaubnis, bevor du es woanders veröffentlichst.'],
            ],
        },
    },
    fb: {
        h: 'Facebook-Videos herunterladen',
        d: 'Lade öffentliche Facebook-Videos und Reels als MP4 herunter, in HD, wenn vorhanden. Auch mit fb.watch-Links und ohne Facebook-Konto.',
        l: 'Füge den Link eines öffentlichen Facebook-Videos oder Reels ein und speichere es als MP4.',
        s: ['Tippe bei Facebook auf „Teilen“ und dann auf „Link kopieren“.', 'Füge ihn hier ein, fb.watch-Links gehen auch.', 'Speichere die MP4-Datei.'],
        u: 'Videos von Seiten und Profilen, Reels und Links wie facebook.com/share/…, solange der Beitrag öffentlich ist.',
        r: 'Die HD-Fassung, wenn Facebook eine hat, sonst die einzige vorhandene.',
        q: [
            ['Geht das mit Videos aus privaten Gruppen?', 'Nein. Dafür wäre dein Konto nötig, und hier meldet sich niemand in deinem Namen an.'],
            ['Woran erkenne ich ein öffentliches Video?', 'Öffne es in einem privaten Browserfenster. Läuft es ohne Anmeldung, kannst du es herunterladen.'],
        ],
        g: {
            t: 'So lädst du ein Facebook-Video herunter',
            d: 'Prüfen, ob ein Facebook-Video öffentlich ist, den Link am Handy oder PC kopieren und speichern.',
            p: [
                ['Das Symbol neben dem Datum', 'Eine Weltkugel bedeutet „Öffentlich“. Personen oder ein Schloss zeigen, dass der Beitrag nur für bestimmte Leute sichtbar ist.'],
                ['Der Link am Computer', 'Klicke auf das Datum des Beitrags. In der Adresse muss /videos/, /reel/ oder /share/ stehen. Steht dort nur facebook.com, bist du noch im Feed.'],
            ],
        },
    },
    x: {
        h: 'Videos und GIFs von X (Twitter) herunterladen',
        d: 'Lade Videos, GIFs und Bilder aus Beiträgen auf X (Twitter) herunter. Bei mehreren Medien wählst du aus.',
        l: 'Füge den Link eines Beitrags auf X ein und speichere Video, GIF oder Bilder.',
        s: ['Tippe unter dem Beitrag auf Teilen und „Link kopieren“.', 'Füge den Link von x.com oder twitter.com hier ein.', 'Wähle bei mehreren Medien aus und speichere.'],
        u: 'Der Link eines einzelnen Beitrags mit /status/ und einer Zahl. Profile und Suchseiten gehen nicht.',
        r: 'Die MP4 mit der höchsten Bitrate, die X anbietet. „GIFs“ sind auf X in Wahrheit kurze Videos ohne Ton.',
        q: [
            ['Warum klappt ein als sensibel markierter Beitrag nicht?', 'X zeigt einen Teil davon nur angemeldeten Personen. Ist er im privaten Browserfenster nicht zu sehen, kann er oft auch hier nicht gelesen werden.'],
            ['Was ist mit geschützten Konten?', 'Beiträge mit Schloss sehen nur bestätigte Follower. Sie lassen sich nicht herunterladen.'],
        ],
        g: {
            t: 'So lädst du ein Video von X (Twitter) herunter',
            d: 'Den Link des Originalbeitrags kopieren, aus mehreren Videos wählen und auch GIFs speichern.',
            p: [
                ['Zum Originalbeitrag gehen', 'Steckt das Video in einem zitierten Beitrag, öffne diesen zuerst. Der Link des Zitats führt sonst womöglich zu einem anderen Bild.'],
                ['Eine echte GIF-Datei bekommen', 'X speichert GIFs als MP4, deshalb erhältst du ein Video. Messenger kommen damit meist zurecht. Für eine .gif-Datei brauchst du einen Konverter.'],
            ],
        },
    },
    pin: { g: {
        t: 'Pinterest-Videos auf dem eigenen Gerät speichern',
        d: 'Video-Pins von Bild-Pins unterscheiden und die Datei in die Galerie bekommen.',
        p: [
            ['Auf den Abspielknopf achten', 'Video-Pins zeigen in einer Ecke die Laufzeit. Ist es nur ein Bild, das auf eine andere Seite führt, öffne diese Seite und kopiere den Link dort.'],
            ['„Merken“ ist kein Download', 'Der rote Knopf legt den Pin nur auf eine Pinnwand. Für die Datei kopierst du den Link des Pins und fügst ihn hier ein.'],
        ],
    } },
    rd: { g: {
        t: 'Reddit-Videos mit Ton herunterladen',
        d: 'Warum gespeicherte Reddit-Videos so oft stumm sind und welcher Link das verhindert.',
        p: [
            ['Woran es liegt', 'Reddit speichert Bild und Ton in zwei Dateien. Wer das Video direkt sichert, bekommt nur das Bild. Mit dem Link des Beitrags werden beide zusammengefügt.'],
            ['Welchen Link du brauchst', 'Nutze am Beitrag „Teilen“ und „Link kopieren“. Die Adresse v.redd.it des reinen Videos führt nicht zur Tonspur.'],
        ],
    } },
    sn: {
        h: 'Snapchat Spotlight und Storys herunterladen',
        d: 'Speichere Spotlight-Videos und öffentliche Snapchat-Storys als MP4 oder JPG. Der Link genügt.',
        l: 'Füge den Link eines Spotlights oder einer öffentlichen Story ein und speichere, was dir gefällt.',
        s: ['Tippe in Snapchat auf Teilen und kopiere den Link.', 'Füge ihn hier ein.', 'Kreuze bei einer Story die gewünschten Snaps an.'],
        u: 'Spotlight, öffentliche Profile mit Story (snapchat.com/add/…) und Links von t.snapchat.com.',
        r: 'MP4 für Videos, JPG für Fotos.',
        q: [
            ['Kann ich einen Snap speichern, den mir jemand geschickt hat?', 'Nein. Private Snaps und Chats haben keinen öffentlichen Link.'],
            ['Warum ist die Story leer?', 'Storys laufen ab. Speichern lassen sich nur Snaps, die gerade online sind.'],
        ],
        g: {
            t: 'Spotlight oder Story von Snapchat herunterladen',
            d: 'Was auf Snapchat öffentlich ist und wie du es rechtzeitig speicherst.',
            p: [
                ['Was öffentlich ist', 'Spotlights und Storys öffentlicher Profile lassen sich in jedem Browser öffnen. Storys nur für Freunde nicht.'],
                ['Nicht bis morgen warten', 'Der Link einer Story zeigt, was gerade online ist. Speichere einen bestimmten Snap am besten noch am selben Tag.'],
            ],
        },
    },
    vm: {
        h: 'Vimeo-Videos herunterladen',
        d: 'Lade Vimeo-Videos über vimeo.com, einen eingebetteten Player oder einen nicht gelisteten Link herunter. Qualität wählen und speichern.',
        l: 'Füge den Link eines Vimeo-Videos ein und speichere es, um es offline anzusehen.',
        s: ['Kopiere die Adresse des Videos oder nutze den Teilen-Knopf.', 'Füge sie hier ein und sieh dir die Qualitätsstufen an.', 'Wähle eine aus und speichere.'],
        u: 'vimeo.com/Nummer, player.vimeo.com/video/Nummer und nicht gelistete Videos mit vollständigem Code.',
        r: 'Wenn vorhanden, eine fertige MP4. Gibt es nur einen Stream, werden Bild und Ton zu einer Datei verbunden.',
        q: [
            ['Auf einer anderen Website läuft es, hier nicht. Warum?', 'Der Urheber kann die Wiedergabe auf seine eigene Website beschränken. Vimeo lehnt das Video dann überall sonst ab.'],
            ['Was ist mit Passwort- oder Leihvideos?', 'Die lassen sich hier nicht herunterladen.'],
        ],
        g: {
            t: 'So lädst du ein Vimeo-Video herunter',
            d: 'Den Link eines eingebetteten Vimeo-Videos finden und den Code nicht gelisteter Videos behalten.',
            p: [
                ['Eingebettete Videos', 'Klicke im Player auf den Papierflieger. Wenn der Urheber das Teilen erlaubt, siehst du dort den Link von vimeo.com.'],
                ['Der Code nicht gelisteter Videos', 'Bei vimeo.com/123456789/abcdef ist der letzte Teil unverzichtbar. Ohne ihn meldet Vimeo, dass es das Video nicht gibt.'],
            ],
        },
    },
    sc: {
        h: 'SoundCloud-Titel herunterladen',
        d: 'Lade öffentliche SoundCloud-Titel als Audiodatei herunter. Auch mit privaten Links und on.soundcloud.com.',
        l: 'Füge den Link eines SoundCloud-Titels ein und speichere ihn als Audiodatei.',
        s: ['Öffne den Titel, tippe auf „Teilen“ und kopiere den Link.', 'Füge ihn hier ein.', 'Speichere die Datei.'],
        u: 'soundcloud.com/künstler/titel, Links von on.soundcloud.com und private Links mit s-Code. Playlists und Alben gehen nicht.',
        r: 'Eine MP3, wenn SoundCloud sie anbietet. Sonst wird der Audiostream zu einer Datei zusammengesetzt.',
        q: [
            ['Warum höre ich nur 30 Sekunden?', 'Der Titel gehört zu SoundCloud Go+. Ohne Abo gibt es nur eine Hörprobe, auch hier.'],
            ['Kann ich eine Playlist laden?', 'Nicht über ihren Link. Füge die Links der Titel ein, einen pro Zeile.'],
        ],
        g: {
            t: 'So lädst du einen SoundCloud-Titel herunter',
            d: 'Zuerst prüfen, ob der Künstler einen Download anbietet, und private Links richtig verwenden.',
            p: [
                ['Vielleicht geht es direkt', 'Manche Künstler schalten unter „Mehr“ den Punkt „Datei herunterladen“ frei. Das ist die beste Wahl, denn du bekommst das Original.'],
                ['Private Links', 'Sie enden mit s- und einem Code. Füge sie vollständig ein, sonst meldet SoundCloud, dass es den Titel nicht gibt.'],
            ],
        },
    },
    mg: {
        h: 'Kostenlose Bilder von Magnific herunterladen',
        d: 'Speichere Fotos, KI-Bilder und Videovorschauen, die Magnific (früher Freepik) kostenlos anbietet. Einfach den Link zur Seite einfügen. Premium-Dateien gehören nicht dazu.',
        l: 'Du hast auf Magnific ein kostenloses Foto oder einen Clip gefunden? Füge den Link zur Seite ein und speichere das Bild oder die Vorschau.',
        s: ['Öffne eine Datei, die als kostenlos gekennzeichnet ist. In der Adresse steht „free-“.', 'Füge den Link zur Seite hier ein.', 'Blockt Magnific den Zugriff, öffne die Seite in Chrome oder Edge und nimm die FreeSaveVideo-Erweiterung. Einen Clip musst du vorher abspielen.', 'Speichere das Bild oder die Vorschau und prüfe, ob du den Urheber nennen musst.'],
        u: 'Seiten mit kostenlosen Fotos, KI-Bildern, Vektoren, PSDs und Videos auf magnific.com. Auch direkte Bild- und Videolinks von Magnific und ältere Links von magnific.ai funktionieren.',
        r: 'Du bekommst, was die Seite zeigt: ein Bild oder einen Vorschauclip. Bei Vektoren und PSDs ist das die Vorschau, nicht die bearbeitbare Datei.',
        q: [
            ['Ist Magnific dasselbe wie Freepik?', 'Ja, Freepik heißt jetzt Magnific. Das ältere Werkzeug zum Vergrößern von Bildern unter magnific.ai läuft für bisherige Nutzer getrennt weiter.'],
            ['Gehen auch Premium-Dateien?', 'Nein. Alles, wofür man ein Abo, Credits oder eine Anmeldung braucht, ist ausgeschlossen.'],
            ['Muss ich den Urheber nennen?', 'Oft ja. Die Lizenz steht auf der Seite der Datei. Sie ändert sich nicht dadurch, dass du die Datei hier speicherst.'],
        ],
    },
    igr: {
        h: 'Instagram Reels herunterladen',
        d: 'Lade öffentliche Instagram Reels als MP4 mit Ton herunter, oder nur den Sound. Einfach den Link des Reels einfügen.',
        l: 'Füge den Link eines Reels ein und speichere es im Hochformat, mit Musik und Stimme.',
        s: ['Tippe im Reel auf den Papierflieger und auf „Link kopieren“.', 'Füge den Link hier ein.', 'Speichere das MP4 oder wähle Audio, wenn du nur den Ton willst.'],
        u: 'instagram.com/reel/… und die Links /share/reel/…, die die App erzeugt.',
        r: 'Ein MP4 im Hochformat. Texte und Sticker aus Instagram gehören zum Bild und bleiben drin.',
        q: [
            ['Bleibt die Musik erhalten?', 'Ja, wenn sie auch ohne Anmeldung zu hören ist. Manche Lieder sind in einzelnen Ländern stummgeschaltet.'],
            ['Kann ich alle Reels eines Kontos auf einmal laden?', 'Nein, aber du kannst mehrere Reel-Links einfügen, einen pro Zeile.'],
        ],
    },
    ytl: {
        h: 'YouTube-Playlists herunterladen',
        d: 'Füge eine öffentliche YouTube-Playlist ein, kreuze die Videos an und speichere sie als MP4 oder Ton, ohne jeden Link zu kopieren.',
        l: 'Füge den Link zu einer öffentlichen Playlist ein und wähle aus, was du speichern willst.',
        s: ['Öffne die Playlist auf YouTube und kopiere die Adresse. Darin steht list=.', 'Füge sie hier ein und sieh dir die Videos an.', 'Kreuze die gewünschten an, wähle Video oder Audio und starte.'],
        u: 'youtube.com/playlist?list=… und Videos, die aus einer Playlist geöffnet wurden (watch?v=…&list=…).',
        r: 'Pro Video eine Datei. Ist eines nicht verfügbar, laufen die anderen weiter.',
        q: [
            ['Geht das mit „Später ansehen“ oder privaten Playlists?', 'Nein, die siehst nur du. Stelle die Playlist auf „Öffentlich“ oder „Nicht gelistet“ und kopiere den Link neu.'],
            ['Kann ich einen ganzen Kanal herunterladen?', 'Nicht über den Link zum Kanal. Suche dort im Bereich „Playlists“ nach einer passenden Liste.'],
        ],
    },
};

export default copy;
