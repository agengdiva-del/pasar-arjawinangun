export interface IOrderItem {
  name: string;
  quantity?: number;
  qty?: number;
  image: string;
  price: number;
  id?: string;
  product?: string;
}

export interface IOrder {
  _id?: string;
  user: string | { _id: string; id?: string; name?: string; email?: string };
  orderItems: IOrderItem[];
  totalItems?: number;
  shippingAddress: {
    address: string;
    city: string;
    zipCode?: string;
    pincode?: string;
    state: string;
  };
  paymentMethod: string;
  itemsPrice?: number;
  taxPrice: number;
  shippingPrice: number;
  totalPrice: number;
  isPaid: boolean;
  paidOn?: Date | string;
  isDelivered: boolean;
  deliveredOn?: Date | string;
  createdAt?: string;
}
