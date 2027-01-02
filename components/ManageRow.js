// Satu baris daftar kelola (barang, paket, supplier, pengguna): gambar, nama, tanda, lalu tombol.
export default function ManageRow({ thumb, pill, actions, children }) {
  return (
    <div className="manage-row">
      {thumb}
      <div className="manage-main">{children}</div>
      <div className="manage-foot">
        {pill}
        <div className="manage-btns">{actions}</div>
      </div>
    </div>
  );
}
