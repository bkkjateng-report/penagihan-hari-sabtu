const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwVvKj1EjXTqWLuNMrLjV5UBucad6jbtJ6-hXIuwuxl5f8DIFlohmz5QvbzRz3pYscs/exec";

const MAX_FILES = 3;
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

// Validasi ukuran per file kamera
function validasiSatuFile(inputElement, labelNama) {
  if (inputElement.files.length > 0 && inputElement.files[0].size > MAX_SIZE_BYTES) {
    alert(labelNama + ': Ukuran foto melebihi batas 10 MB!');
    inputElement.value = "";
    return false;
  }
  return true;
}

// Validasi jumlah dan ukuran file bukti bayar (bisa galeri/screenshot)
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

// Fungsi kompres gambar otomatis via HTML5 Canvas
function kompresGambarKeBase64(file) {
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
        ctx.drawImage(img, 0, 0, width, height);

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

async function prosesDaftarFile(fileArray) {
  const hasil = [];
  for (let i = 0; i < fileArray.length; i++) {
    const fileTerkompres = await kompresGambarKeBase64(fileArray[i]);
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

  // Gabungkan file dari ketiga input kamera yang terisi
  const daftarFileKunjungan = [];
  if (fk1.files.length > 0) daftarFileKunjungan.push(fk1.files[0]);
  if (fk2.files.length > 0) daftarFileKunjungan.push(fk2.files[0]);
  if (fk3.files.length > 0) daftarFileKunjungan.push(fk3.files[0]);

  const btnSubmit = document.getElementById("btnSubmit");
  const statusBox = document.getElementById("statusBox");

  const cabangTersimpan = document.getElementById("namaCabang").value;
  const aoTersimpan = document.getElementById("namaAO").value;

  btnSubmit.disabled = true;
  btnSubmit.innerText = "Mengompres & Mengirim Data...";
  statusBox.className = "status-box status-loading";
  statusBox.innerText = "⏳ Sedang mengompres foto dan mengirim laporan ke server...";
  statusBox.style.display = "block";

  try {
    const arrayFotoKunjungan = await prosesDaftarFile(daftarFileKunjungan);
    const arrayBuktiBayar = await prosesDaftarFile(inputBuktiBayar.files);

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
      statusBox.innerText = "✅ Berhasil! Data kunjungan telah masuk ke rekap. Silakan input kunjungan berikutnya.";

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