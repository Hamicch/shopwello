import type { Metadata } from "next";
import { ChatContainer } from "@/components/chat/chat-container";

export const metadata: Metadata = {
  title: "Chat",
  description: "Start a conversation with ShopWello AI to find products.",
};

export default function ChatPage() {
  return <ChatContainer />;
}
