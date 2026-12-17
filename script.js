/*
 * =========================================================================
 * Engine Pelaporan Kunjungan Penagihan, Kompresi Foto & Stempel GPS
 * Author : Ersa Heddy S / Kantor Pusat
 * Year   : 2026 - Hak Cipta Dilindungi
 * =========================================================================
 */
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwVvKj1EjXTqWLuNMrLjV5UBucad6jbtJ6-hXIuwuxl5f8DIFlohmz5QvbzRz3pYscs/exec";

const MAX_FILES = 3;
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

function validasiSatuFile(inputElement, labelNama) {
  const files = inputElement.files;
  if (files.length > 0 && files[0].size > MAX_SIZE_BYTES) {
    alert(labelNama + ': File "' + files[0].name + '" melebihi batas 10 MB!');
    inputElement.value = "";
    return false;
  }
  return true;
}

function validasiInputFile(inputElement, labelNama) {
  const files = inputElement.files;
  if (files.length > MAX_FILES) {
    alert(labelNama + ": Maksimal hanya boleh memilih " + MAX_FILES + " file!");
    inputElement.value = "";
    return false;
  }
  for (let i = 0; i < files.length; i++) {
    if (files[i].size > MAX_SIZE_BYTES) {
      alert(labelNama + ': File "' + files[i].name + '" melebihi batas 10 MB!');
      inputElement.value = "";
      return false;
    }
  }
  return true;
}

document.getElementById("fotoKunjungan1").addEventListener("change", function() {
  validasiSatuFile(this, "Foto Kunjungan 1");
});
document.getElementById("fotoKunjungan2").addEventListener("change", function() {
  validasiSatuFile(this, "Foto Kunjungan 2");
});
document.getElementById("fotoKunjungan3").addEventListener("change", function() {
  validasiSatuFile(this, "Foto Kunjungan 3");
});
document.getElementById("buktiBayar").addEventListener("change", function() {
  validasiInputFile(this, "Bukti Bayar");
});

// Fungsi mengambil koordinat GPS dari HP/Laptop
function ambilKoordinatGPS() {
  return new Promise(function(resolve) {
    if (!navigator.geolocation) {
      resolve("GPS tidak didukung perangkat");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      function(pos) {
        const lat = pos.coords.latitude.toFixed(6);
        const lon = pos.coords.longitude.toFixed(6);
        resolve("Lat: " + lat + ", Lon: " + lon);
      },
      function(err) {
        resolve("GPS tidak aktif / izin ditolak");
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  });
}

// Fungsi mendapatkan waktu real-time format Indonesia
function ambilWaktuSekarang() {
  const now = new Date();
  const tgl = String(now.getDate()).padStart(2, '0');
  const bln = String(now.getMonth() + 1).padStart(2, '0');
  const thn = now.getFullYear();
  const jam = String(now.getHours()).padStart(2, '0');
  const mnt = String(now.getMinutes()).padStart(2, '0');
  const dtk = String(now.getSeconds()).padStart(2, '0');
  return tgl + "/" + bln + "/" + thn + " " + jam + ":" + mnt + ":" + dtk + " WIB";
}

// Fungsi kompres gambar + cetak stempel waktu & GPS (jika pakaiStempel = true)
function kompresGambarKeBase64(file, pakaiStempel, infoStempel) {
  return new Promise(function(resolve, reject) {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = function(event) {
      const img = new Image();
      img.src = event.target.result;
      img.onload = function() {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 1024;
        let width = img.width;
        let height = img.height;

        if (width > MAX_WIDTH) {
          height = Math.round((height * MAX_WIDTH) / width);
          width = MAX_WIDTH;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        
        // Gambar foto asli ke kanvas
        ctx.drawImage(img, 0, 0, width, height);

        // Cetak stempel waktu & lokasi di bagian bawah foto kunjungan
        if (pakaiStempel && infoStempel) {
          const tinggiPita = Math.max(75, Math.round(height * 0.11));
          const posisiY = height - tinggiPita;

          // Kotak latar hitam semi-transparan di bawah foto
          ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
          ctx.fillRect(0, posisiY, width, tinggiPita);

          // Ukuran huruf proporsional terhadap lebar gambar
          const fontSize = Math.max(14, Math.round(width * 0.022));
          ctx.fillStyle = "#ffffff";
          ctx.font = "bold " + fontSize + "px sans-serif";
          ctx.textBaseline = "middle";

          const paddingKiri = Math.round(width * 0.025);
          const baris1Y = posisiY + (tinggiPita * 0.25);
          const baris2Y = posisiY + (tinggiPita * 0.53);
          const baris3Y = posisiY + (tinggiPita * 0.80);

          ctx.fillText("🕒 " + infoStempel.waktu, paddingKiri, baris1Y);
          ctx.fillText("📍 " + infoStempel.gps, paddingKiri, baris2Y);
          ctx.fillText("👤 " + infoStempel.petugas, paddingKiri, baris3Y);
        }

        const dataUrl = canvas.toDataURL("image/jpeg", 0.7);
        const base64Murni = dataUrl.split(",")[1];

        resolve({
          name: file.name.replace(/\.[^/.]+$/, "") + ".jpg",
          type: "image/jpeg",
          base64: base64Murni
        });
      };
      img.onerror = reject;
    };
    reader.onerror = reject;
  });
}

async function prosesDaftarFile(fileArray, pakaiStempel, infoStempel) {
  const hasil = [];
  for (let i = 0; i < fileArray.length; i++) {
    const fileTerkompres = await kompresGambarKeBase64(fileArray[i], pakaiStempel, infoStempel);
    hasil.push(fileTerkompres);
  }
  return hasil;
}

function formatTanggalIndo(tanggalInput) {
  if (!tanggalInput) return "-";
  const bagian = tanggalInput.split("-");
  if (bagian.length !== 3) return tanggalInput;
  return bagian[2] + "/" + bagian[1] + "/" + bagian[0];
}

document.getElementById("formKunjungan").addEventListener("submit", async function(e) {
  e.preventDefault();

  if (WEB_APP_URL === "URL_WEB_APP_GOOGLE_SCRIPT_KAMU") {
    alert("Harap masukkan URL Web App Google Apps Script kamu di file script.js terlebih dahulu!");
    return;
  }

  const fk1 = document.getElementById("fotoKunjungan1");
  const fk2 = document.getElementById("fotoKunjungan2");
  const fk3 = document.getElementById("fotoKunjungan3");
  const inputBuktiBayar = document.getElementById("buktiBayar");

  if (!validasiSatuFile(fk1, "Foto Kunjungan 1")) return;
  if (!validasiSatuFile(fk2, "Foto Kunjungan 2")) return;
  if (!validasiSatuFile(fk3, "Foto Kunjungan 3")) return;
  if (!validasiInputFile(inputBuktiBayar, "Bukti Bayar")) return;

  const fileKunjunganGabungan = [];
  if (fk1.files.length > 0) fileKunjunganGabungan.push(fk1.files[0]);
  if (fk2.files.length > 0) fileKunjunganGabungan.push(fk2.files[0]);
  if (fk3.files.length > 0) fileKunjunganGabungan.push(fk3.files[0]);

  const btnSubmit = document.getElementById("btnSubmit");
  const statusBox = document.getElementById("statusBox");

  const cabangTersimpan = document.getElementById("namaCabang").value;
  const aoTersimpan = document.getElementById("namaAO").value;

  btnSubmit.disabled = true;
  btnSubmit.innerText = "Mengambil Lokasi GPS & Mengirim...";
  statusBox.className = "status-box status-loading";
  statusBox.innerText = "⏳ Mengambil titik koordinat GPS, memberi stempel foto, dan mengirim laporan...";
  statusBox.style.display = "block";

  try {
    // 1. Ambil GPS dan Waktu saat ini
    const koordinatGPS = await ambilKoordinatGPS();
    const waktuSekarang = ambilWaktuSekarang();
    const infoStempel = {
      waktu: waktuSekarang,
      gps: koordinatGPS,
      petugas: aoTersimpan.trim() + " (" + cabangTersimpan.trim() + ")"
    };

    // 2. Proses Foto Kunjungan (DENGAN stempel waktu & GPS)
    const arrayFotoKunjungan = await prosesDaftarFile(fileKunjunganGabungan, true, infoStempel);
    
    // 3. Proses Bukti Bayar (TANPA stempel agar tidak menutupi nominal struk/transfer)
    const arrayBuktiBayar = await prosesDaftarFile(Array.from(inputBuktiBayar.files), false, null);

    const payload = {
      namaCabang: cabangTersimpan.trim(),
      namaAO: aoTersimpan.trim(),
      noRekening: document.getElementById("noRekening").value.trim(),
      namaDebitur: document.getElementById("namaDebitur").value.trim(),
      bakiDebet: document.getElementById("bakiDebet").value,
      kolektibilitas: document.getElementById("kolektibilitas").value,
      penanganan: document.getElementById("penanganan").value,
      nominalBayar: document.getElementById("nominalBayar").value,
      tanggalJanjiBayar: formatTanggalIndo(document.getElementById("tanggalJanjiBayar").value),
      nominalJanjiBayar: document.getElementById("nominalJanjiBayar").value,
      keterangan: document.getElementById("keterangan").value.trim(),
      fotoKunjungan: arrayFotoKunjungan,
      buktiBayar: arrayBuktiBayar
    };

    const response = await fetch(WEB_APP_URL, {
      method: "POST",
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (result.status === "sukses") {
      statusBox.className = "status-box status-sukses";
      statusBox.innerText = "✅ Berhasil! Foto berstempel GPS & data kunjungan telah direkap.";

      document.getElementById("formKunjungan").reset();
      document.getElementById("namaCabang").value = cabangTersimpan;
      document.getElementById("namaAO").value = aoTersimpan;
    } else {
      throw new Error(result.pesan || "Terjadi kesalahan pada server.");
    }
  } catch (error) {
    statusBox.className = "status-box status-error";
    statusBox.innerText = "❌ Gagal mengirim data: " + error.message;
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.innerText = "Kirim Laporan Kunjungan";
  }
});