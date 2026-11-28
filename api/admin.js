// GET  /api/admin -> semua data panel admin
// POST /api/admin {aksi, ...} -> verifikasi, aktifkan/batalkan pendaftar, ubah status, ubah Paid Until
const { handler, UserError } = require("../lib/http");
const sesi = require("../lib/session");
const data = require("../lib/data");

module.exports = handler(["GET", "POST"], async (req) => {
  const s = sesi.wajibAdmin(req);
  if (req.method === "GET") return data.dataAdmin();
  const d = req.data || {};
  switch (d.aksi) {
    case "setujui":
    case "tolak": return data.adminVerifikasi(d, s.email);
    case "aktifkan": return data.adminAktifkanPendaftar(d, s.email);
    case "batal": return data.adminBatalPendaftar(d, s.email);
    case "status": return data.adminUbahStatus(d, s.email);
    case "paiduntil": return data.adminUbahPaidUntil(d, s.email);
    default: throw new UserError("Aksi tidak dikenal.");
  }
});
