/**
 * Konfigurasi Soundboard Lokal (Mode Offline / file://)
 *
 * Catatan:
 * - Properti `name` sengaja tidak diisi agar aplikasi otomatis mengambil
 *   nama default dari nama file audio masing-masing folder (contoh: "Award Musik.m4a" -> "Award Musik").
 * - Untuk menambah sound baru: buat folder baru di dalam `sounds/<jenis>/<kategori>/<nama-folder>/`,
 *   taruh file audio (.wav/.mp3/.ogg/.m4a) di dalamnya, lalu tambahkan entri baru di array `sounds` di bawah.
 * - Opsi tambahan: tambahkan `loop: true` pada entri sound jika ingin loop otomatis aktif sejak awal.
 */

window.SOUNDBOARD_CONFIG = {
  "defaults": {
    "masterVolume": 0.85,
    "fadeInMs": 300,
    "fadeOutMs": 800,
    "testSoundPath": ""
  },
  "categories": [
    "Others",
    "Spongebob",
    "Random Song"
  ],
  "sounds": [
    {
      "path": "sounds/efek/efek-acara/tepuk-tangan/Tepuk Tangan.mp3",
      "type": "efek",
      "category": "Efek Acara",
      "key": "H"
    },
    {
      "path": "sounds/efek/efek-acara/drum-roll/Drum Roll.mp3",
      "type": "efek",
      "category": "Efek Acara",
      "key": "J"
    },
    {
      "path": "sounds/efek/efek-acara/tadaa-fanfare/Tadaa Fanfare.mp3",
      "type": "efek",
      "category": "Efek Acara",
      "key": "K"
    },
    {
      "path": "sounds/efek/efek-acara/bel-pengumuman/Bel Pengumuman.mp3",
      "type": "efek",
      "category": "Efek Acara",
      "key": "L"
    },
    {
      "path": "sounds/efek/efek-games/jawaban-benar/Jawaban Benar.mp3",
      "type": "efek",
      "category": "Efek Games",
      "key": "Z"
    },
    {
      "path": "sounds/efek/efek-games/jawaban-salah/Jawaban Salah.mp3",
      "type": "efek",
      "category": "Efek Games",
      "key": "X"
    },
    {
      "path": "sounds/efek/efek-games/countdown-3-2-1/Countdown 3-2-1.mp3",
      "type": "efek",
      "category": "Efek Games",
      "key": "C"
    },
    {
      "path": "sounds/efek/efek-games/airhorn-hype/Airhorn Hype.mp3",
      "type": "efek",
      "category": "Efek Games",
      "key": "V"
    },
    {
      "path": "sounds/efek/efek-reaksi/ba-dum-tss/Ba Dum Tss.mp3",
      "type": "efek",
      "category": "Efek Reaksi",
      "key": "B"
    },
    {
      "path": "sounds/efek/efek-reaksi/wah-wah-gagal/Wah Wah Gagal.mp3",
      "type": "efek",
      "category": "Efek Reaksi",
      "key": "N"
    },
    {
      "path": "sounds/efek/efek-reaksi/jangkrik-krik-krik/Jangkrik Krik Krik.mp3",
      "type": "efek",
      "category": "Efek Reaksi",
      "key": "M"
    },
    {
      "path": "sounds/efek/efek-reaksi/vine-boom/Vine Boom.mp3",
      "type": "efek",
      "category": "Efek Reaksi",
      "key": ""
    },
    {
      "path": "sounds/efek/efek-acara/hihu/Hihu.mp3",
      "type": "efek",
      "category": "Efek Acara",
      "key": ""
    },
    {
      "path": "sounds/sound/spongebob/twelfth-street-rag/Twelfth Street Rag.mp3",
      "type": "sound",
      "category": "Spongebob",
      "key": "1"
    },
    {
      "path": "sounds/sound/spongebob/police-car/Police Car.mp3",
      "type": "sound",
      "category": "Spongebob",
      "key": "4"
    },
    {
      "path": "sounds/sound/spongebob/sound-krabby-madness-auction-black-market/Sound Krabby Madness ( Auction + Black Market ).mp3",
      "type": "sound",
      "category": "Spongebob",
      "key": "2"
    },
    {
      "path": "sounds/sound/others/award/Award.m4a",
      "type": "sound",
      "category": "Others",
      "key": "3"
    },
    {
      "path": "sounds/sound/others/opening-ceremony/Opening Ceremony.mp3",
      "type": "sound",
      "category": "Others",
      "key": "5"
    },
    {
      "path": "sounds/sound/spongebob/stadium-rave-a/Stadium Rave A.mp3",
      "type": "sound",
      "category": "Spongebob",
      "key": "6"
    },
    {
      "path": "sounds/sound/others/dosen-entrance/Dosen Entrance.mp3",
      "type": "sound",
      "category": "Others",
      "key": "7"
    },
    {
      "path": "sounds/sound/random-song/ariana-grande-love-me-harder-lyrics-ft-the-weekn/Ariana Grande - Love Me Harder (Lyrics) ft. The Weeknd.mp3",
      "type": "sound",
      "category": "Random Song",
      "key": "8"
    },
    {
      "path": "sounds/sound/random-song/lany-stuck-official-lyric-video/LANY - Stuck (Official Lyric Video).mp3",
      "type": "sound",
      "category": "Random Song",
      "key": "9"
    },
    {
      "path": "sounds/sound/random-song/lany-you-official-video/LANY - you! (official video).mp3",
      "type": "sound",
      "category": "Random Song",
      "key": "0"
    },
    {
      "path": "sounds/sound/random-song/lany-xxl-lyrics-terjemahan-indonesia-arti-lagu/LANY - XXL lyrics + terjemahan indonesia + arti lagu.mp3",
      "type": "sound",
      "category": "Random Song",
      "key": "Q"
    },
    {
      "path": "sounds/sound/random-song/meghan-trainor-better-when-i-m-dancin-lyrics/Meghan Trainor - Better When I'm Dancin' (Lyrics).mp3",
      "type": "sound",
      "category": "Random Song",
      "key": "W"
    },
    {
      "path": "sounds/sound/random-song/meghan-trainor-all-about-that-bass-official-vide/Meghan Trainor - All About That Bass (Official Video).mp3",
      "type": "sound",
      "category": "Random Song",
      "key": "E"
    },
    {
      "path": "sounds/sound/random-song/meghan-trainor-title-lyrics/Meghan Trainor - Title (Lyrics).mp3",
      "type": "sound",
      "category": "Random Song",
      "key": "R"
    },
    {
      "path": "sounds/sound/random-song/meghan-trainor-made-you-look-lyrics/Meghan Trainor - Made You Look (Lyrics).mp3",
      "type": "sound",
      "category": "Random Song",
      "key": "T"
    },
    {
      "path": "sounds/sound/random-song/justin-bieber-nicki-minaj-beauty-and-a-beat-lyri/Justin Bieber, Nicki Minaj – Beauty And A Beat (Lyrics).mp3",
      "type": "sound",
      "category": "Random Song",
      "key": "Y"
    },
    {
      "path": "sounds/sound/random-song/justin-bieber-favorite-girl-lyrics/Justin Bieber - Favorite Girl (Lyrics).mp3",
      "type": "sound",
      "category": "Random Song",
      "key": "U"
    },
    {
      "path": "sounds/sound/random-song/ariana-grande-santa-tell-me-lyrics-official-lyri/Ariana Grande – Santa Tell Me Lyrics 🎄🎵 Official Lyric Video.mp3",
      "type": "sound",
      "category": "Random Song",
      "key": "I"
    },
    {
      "path": "sounds/sound/random-song/mariah-carey-all-i-want-for-christmas-is-you-lyr/Mariah Carey - All I Want For Christmas Is You (Lyrics).mp3",
      "type": "sound",
      "category": "Random Song",
      "key": "O"
    },
    {
      "path": "sounds/sound/spongebob/break-thru/Break-Thru.mp3",
      "type": "sound",
      "category": "Spongebob",
      "key": "P"
    },
    {
      "path": "sounds/sound/spongebob/el-dementia/El Dementia.mp3",
      "type": "sound",
      "category": "Spongebob",
      "key": "A"
    }
  ]
};
