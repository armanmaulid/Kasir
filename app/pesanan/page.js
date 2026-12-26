'use client';

import StaffPage from '../StaffPage.js';
import OrderList from './OrderList.js';

export default function Page() {
  return <StaffPage active="pesanan" subtitle="Pesanan dari toko online">{(me) => <OrderList me={me} />}</StaffPage>;
}
