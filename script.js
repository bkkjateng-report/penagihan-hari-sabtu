const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwVvKj1EjXTqWLuNMrLjV5UBucad6jbtJ6-hXIuwuxl5f8DIFlohmz5QvbzRz3pYscs/exec";

const MAX_FILES = 3;
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

// Validasi jumlah dan ukuran file saat dipilih user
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

document.getElementById("fotoKunjungan").addEventListener("change", function() {
  validasiInputFile(this, "Foto Kunjungan");
});

document.getElementById("buktiBayar").addEventListener("change", function() {
  validasiInputFile(this, "Bukti Bayar");
});

// Fungsi kompres gambar otomatis via HTML5 Canvas (menghemat hingga 85% ruang Drive)
function kompresGambarKeBase64(file) {
  return new Promise(function(resolve, reject) {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = function(event) {
      const img = new Image();
      img.src = event.target.result;
      img.onload = function() {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 1024; // Lebar maksimal 1024px (tetap tajam untuk dibaca)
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

        // Kompres ke format JPEG kualitas 70%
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

// Proses semua file dalam satu input
async function prosesDaftarFile(fileList) {
  const hasil = [];
  for (let i = 0; i < fileList.length; i++) {
    const fileTerkompres = await kompresGambarKeBase64(fileList[i]);
    hasil.push(fileTerkompres);
  }
  return hasil;
}

// Ubah format tanggal YYYY-MM-DD menjadi dd/mm/yyyy
function formatTanggalIndo(tanggalInput) {
  if (!tanggalInput) return "-";
  const bagian = tanggalInput.split("-");
  if (bagian.length !== 3) return tanggalInput;
  return bagian[2] + "/" + bagian[1] + "/" + bagian[0];
}

// Event saat form dikirim (Repeatedly Data Entry)
document.getElementById("formKunjungan").addEventListener("submit", async function(e) {
  e.preventDefault();

  if (WEB_APP_URL === "URL_WEB_APP_GOOGLE_SCRIPT_KAMU") {
    alert("Harap masukkan URL Web App Google Apps Script kamu di file script.js terlebih dahulu!");
    return;
  }

  const inputFotoKunjungan = document.getElementById("fotoKunjungan");
  const inputBuktiBayar = document.getElementById("buktiBayar");

  if (!validasiInputFile(inputFotoKunjungan, "Foto Kunjungan")) return;
  if (!validasiInputFile(inputBuktiBayar, "Bukti Bayar")) return;

  const btnSubmit = document.getElementById("btnSubmit");
  const statusBox = document.getElementById("statusBox");

  // Simpan sementara Nama Cabang dan Nama AO agar AO tidak perlu mengetik ulang saat input berikutnya
  const cabangTersimpan = document.getElementById("namaCabang").value;
  const aoTersimpan = document.getElementById("namaAO").value;

  btnSubmit.disabled = true;
  btnSubmit.innerText = "Mengompres & Mengirim Data...";
  statusBox.className = "status-box status-loading";
  statusBox.innerText = "⏳ Sedang mengompres foto dan mengirim laporan ke server...";
  statusBox.style.display = "block";

  try {
    const arrayFotoKunjungan = await prosesDaftarFile(inputFotoKunjungan.files);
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

      // Reset form untuk Repeatedly Data Entry, tapi pertahankan Nama Cabang & Nama AO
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