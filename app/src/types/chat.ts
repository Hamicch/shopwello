export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: Date;
  products?: Product[];
}

export interface Product {
  id: string;
  title: string;
  description: string;
  price: number; // in kobo
  imageUrl: string;
  stockCount: number;
  category: string;
  orderCount: number;
  isActive: boolean;
}

export interface ChatSession {
  id: string;
  buyerId?: string;
  createdAt: Date;
  messages: ChatMessage[];
}

export type MessageRole = "user" | "assistant";
