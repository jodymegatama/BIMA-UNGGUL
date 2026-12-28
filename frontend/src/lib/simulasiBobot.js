// Simulasi skor dari bobot yang sedang diketik admin. Cermin computeSkorBreakdown
// (backend/src/services/scoringService.js): per_capaian = jumlah × bobot,
// persentase = rasio × bobot, per_tingkat = capaian × bobot tingkat,
// per_jenjang = jumlah lulusan × bobot jenjang.

const round2 = (n) => Math.round(n * 100) / 100;
const isNum = (v) => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v));

const CONTOH_CAPAIAN = [1, 3, 5];
const CONTOH_PERSEN = [25, 50, 100];
const CONTOH_LULUSAN = 10;

const TINGKAT = [['kecamatan', 'Kec'], ['kabupaten', 'Kab'], ['provinsi', 'Prov'], ['nasional', 'Nasional'], ['internasional', 'Inter']];
const JENJANG = [['s1', 'S1'], ['s2', 'S2'], ['s3', 'S3']];

/**
 * @param item bentuk data[slug] di KonfigurasiBobot ({ tipe, nilai | kabupaten… | s1… })
 * @returns {{ status: 'belum'|'nonaktif'|'ok', baris: {label: string, skor: number}[] }}
 */
export function simulasiBobot(item) {
  let baris = [];
  if (item.tipe === 'per_capaian' && isNum(item.nilai)) {
    baris = CONTOH_CAPAIAN.map((n) => ({ label: `${n} capaian`, skor: round2(n * Number(item.nilai)) }));
  } else if (item.tipe === 'persentase' && isNum(item.nilai)) {
    baris = CONTOH_PERSEN.map((p) => ({ label: `${p}% siswa`, skor: round2((p / 100) * Number(item.nilai)) }));
  } else if (item.tipe === 'per_tingkat') {
    baris = TINGKAT.filter(([k]) => isNum(item[k])).map(([k, label]) => ({ label: `1 capaian ${label}`, skor: round2(Number(item[k])) }));
  } else if (item.tipe === 'per_jenjang') {
    baris = JENJANG.filter(([k]) => isNum(item[k])).map(([k, label]) => ({ label: `${CONTOH_LULUSAN} lulusan ${label}`, skor: round2(CONTOH_LULUSAN * Number(item[k])) }));
  }
  if (!baris.length) return { status: 'belum', baris };
  if (baris.every((b) => b.skor === 0)) return { status: 'nonaktif', baris };
  return { status: 'ok', baris };
}
