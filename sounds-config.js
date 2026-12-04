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
    "Backsound",
    "Others"
  ],
  "sounds": [
    {
      "path": "sounds/sound/award/award-musik/Award Musik.m4a",
      "type": "sound",
      "category": "Award",
      "key": "1"
    },
    {
      "path": "sounds/sound/ceria/indie-pop-rock/Indie Pop Rock.mp3",
      "type": "sound",
      "category": "Ceria",
      "key": "2"
    },
    {
      "path": "sounds/sound/spongebob/spongebob-theme-musik/SpongeBob Theme Musik.mp3",
      "type": "sound",
      "category": "SpongeBob",
      "key": "3"
    },
    {
      "path": "sounds/sound/spongebob/musik-games-spongebob/Musik Games SpongeBob.mp3",
      "type": "sound",
      "category": "SpongeBob",
      "key": "4"
    },
    {
      "path": "sounds/sound/spongebob/spongebob-sound-games-2/SpongeBob Sound Games 2.mp3",
      "type": "sound",
      "category": "SpongeBob",
      "key": "5"
    },
    {
      "path": "sounds/sound/spongebob/chill-spongebob-sound/Chill SpongeBob Sound.mp3",
      "type": "sound",
      "category": "SpongeBob",
      "key": "6"
    },
    {
      "path": "sounds/sound/spongebob/spongebob-speed-song/SpongeBob Speed Song.mp3",
      "type": "sound",
      "category": "SpongeBob",
      "key": "7"
    },
    {
      "path": "sounds/sound/vibes-song/lany-xxl/LANY XXL.m4a",
      "type": "sound",
      "category": "Vibes Song",
      "key": "8"
    },
    {
      "path": "sounds/sound/vibes-song/chris-brown-angel-numbers-ten-toes/Chris Brown Angel Numbers Ten Toes.m4a",
      "type": "sound",
      "category": "Vibes Song",
      "key": "9"
    },
    {
      "path": "sounds/sound/vibes-song/lany-stuck/LANY Stuck.m4a",
      "type": "sound",
      "category": "Vibes Song",
      "key": "0"
    },
    {
      "path": "sounds/sound/vibes-song/lomba-sihir-ribuan-memori/Ribuan Memori Lomba Sihir.m4a",
      "type": "sound",
      "category": "Vibes Song",
      "key": "Q"
    },
    {
      "path": "sounds/sound/vibes-song/melompat-lebih-tinggi/Melompat Lebih Tinggi.m4a",
      "type": "sound",
      "category": "Vibes Song",
      "key": "W"
    },
    {
      "path": "sounds/sound/vibes-song/mencuri-ruang-dan-waktu/Mencuri Ruang dan Waktu.m4a",
      "type": "sound",
      "category": "Vibes Song",
      "key": "E"
    },
    {
      "path": "sounds/sound/vibes-song/itu-si-tipeku/Itu Si Tipeku.m4a",
      "type": "sound",
      "category": "Vibes Song",
      "key": "R"
    },
    {
      "path": "sounds/sound/games-song/shakira-zoo/Shakira Zoo.m4a",
      "type": "sound",
      "category": "Games Song",
      "key": "T"
    },
    {
      "path": "sounds/sound/games-song/meghan-trainor-better-when-im-dancin/Meghan Trainor Better When I'm Dancin.m4a",
      "type": "sound",
      "category": "Games Song",
      "key": "Y"
    },
    {
      "path": "sounds/sound/games-song/justin-timberlake-cant-stop-the-feeling/Justin Timberlake Can't Stop The Feeling.m4a",
      "type": "sound",
      "category": "Games Song",
      "key": "U"
    },
    {
      "path": "sounds/sound/games-song/walk-the-moon-shut-up-and-dance/Walk The Moon Shut Up and Dance.m4a",
      "type": "sound",
      "category": "Games Song",
      "key": "O"
    },
    {
      "path": "sounds/sound/soundtrack/soundtrack-1/Soundtrack 1.m4a",
      "type": "sound",
      "category": "Soundtrack",
      "key": "I"
    },
    {
      "path": "sounds/sound/vibes-song/king-promise-terminator/King Promise - Terminator.mp3",
      "type": "sound",
      "category": "Vibes Song",
      "key": "P"
    },
    {
      "path": "sounds/sound/backsound/dosen-entrance/Dosen Entrance.mp3",
      "type": "sound",
      "category": "Backsound",
      "key": "A"
    },
    {
      "path": "sounds/sound/vibes-song/chammak-challo/Chammak Challo.mp3",
      "type": "sound",
      "category": "Vibes Song",
      "key": "S"
    },
    {
      "path": "sounds/sound/games-song/pump-it/Pump It.mp3",
      "type": "sound",
      "category": "Games Song",
      "key": "D"
    },
    {
      "path": "sounds/sound/games-song/roar/Roar.mp3",
      "type": "sound",
      "category": "Games Song",
      "key": "F"
    },
    {
      "path": "sounds/sound/games-song/gabriela/Gabriela.mp3",
      "type": "sound",
      "category": "Games Song",
      "key": "G"
    },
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
      "path": "sounds/sound/games-song/jung-kook-seven-lyrics-ft-latto/Jung Kook (정국) - Seven (Lyrics) ft. Latto.mp3",
      "type": "sound",
      "category": "Games Song",
      "key": ""
    },
    {
      "path": "sounds/efek/efek-acara/hihu/Hihu.mp3",
      "type": "efek",
      "category": "Efek Acara",
      "key": ""
    }
  ]
};
