// Bagikan alamat toko online: lewat menu bagikan di HP, atau disalin kalau tidak ada.
export async function shareShop(storeName, notify) {
  const url = window.location.origin + '/belanja';
  try {
    if (navigator.share) {
      await navigator.share({ title: storeName, text: `Belanja online di ${storeName}`, url });
    } else {
      await navigator.clipboard.writeText(url);
      notify('Link toko online disalin');
    }
  } catch (e) {
    if (e.name !== 'AbortError') notify('Link toko online: ' + url);
  }
}
