export type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  available: boolean;
  badge?: string;
};

export type Category = {
  id: string;
  name: string;
  order: number;
  products: Product[];
};

export type MenuData = {
  categories: Category[];
  whatsapp: string;
  phone: string;
  address: string;
  tagline: string;
};

export type CartItem = {
  key: string;
  productId: string;
  name: string;
  unitPrice: number;
  qty: number;
  note?: string;
};

export type WebOrder = {
  id: string;
  createdAt: string;
  name: string;
  pickup: string;
  notes: string;
  items: CartItem[];
  total: number;
  status: "nuevo" | "confirmado" | "listo" | "cancelado";
  channel: "web";
};
