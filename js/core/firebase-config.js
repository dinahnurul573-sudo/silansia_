(function () {
  'use strict';

  /**
   * Konfigurasi Database Terpusat Firebase (SILANSIA)
   * -------------------------------------------------
   * Isi salah satu mode di bawah sebelum mengunggah aplikasi ke hosting
   * (GitHub Pages / Netlify / Vercel / Firebase Hosting) agar seluruh
   * akun Petugas/Kader dan Lansia di perangkat berbeda otomatis terhubung
   * ke satu database yang sama:
   *
   * 1) Firebase Realtime Database (Paling mudah):
   *    Isi `databaseURL`, contoh:
   *    databaseURL: 'https://nama-project-default-rtdb.asia-southeast1.firebasedatabase.app'
   *
   * 2) Cloud Firestore:
   *    Isi `projectId` dan `apiKey` dari Firebase Console -> Project Settings.
   *
   * Anda juga dapat mengisi/menguji konfigurasi ini langsung dari menu
   * "Laporan dan Unduh Excel" -> "Sinkronisasi Cloud Antarpetugas (Firebase)" di dalam aplikasi.
   */
  window.SILANSIA_FIREBASE_CONFIG = window.SILANSIA_FIREBASE_CONFIG || {
    databaseURL: '',
    projectId: '',
    apiKey: '',
    authDomain: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
    rootPath: 'silansia_central'
  };
})();
