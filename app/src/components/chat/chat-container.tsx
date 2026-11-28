"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Send, ShoppingCart, Loader2 } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ProductCard } from "./product-card";
import { useCartStore } from "@/stores/cart";
import { formatNaira } from "@/lib/utils/format";
import type { ChatMessage, Product } from "@/types/chat";
import { createClient } from "@/lib/supabase/client";
import { postChat, PythonApiError } from "@/lib/api/python";

export function ChatContainer() {
	const router = useRouter();
	const [messages, setMessages] = useState<ChatMessage[]>([
		{
			id: "welcome",
			role: "assistant",
			content:
				"Hi! 👋 I'm your ShopWello shopping assistant. What are you looking for today? Just describe what you need in your own words.",
			createdAt: new Date(),
		},
	]);
	const [input, setInput] = useState("");
	const [isLoading, setIsLoading] = useState(false);
	const [authReady, setAuthReady] = useState(false);
	const scrollRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const { itemCount, subtotal } = useCartStore();

	useEffect(() => {
		const supabase = createClient();
		supabase.auth.getSession().then(({ data: { session } }) => {
			if (!session) {
				router.replace("/login?redirect=/chat");
				return;
			}
			setAuthReady(true);
		});
	}, [router]);

	useEffect(() => {
		if (scrollRef.current) {
			scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
		}
	}, [messages]);

	useEffect(() => {
		inputRef.current?.focus();
	}, []);

	const handleSubmit = useCallback(
		async (e: React.FormEvent) => {
			e.preventDefault();
			if (!input.trim() || isLoading || !authReady) return;

			const userMessage: ChatMessage = {
				id: crypto.randomUUID(),
				role: "user",
				content: input.trim(),
				createdAt: new Date(),
			};

			setMessages((prev) => [...prev, userMessage]);
			setInput("");
			setIsLoading(true);

			try {
				const supabase = createClient();
				const {
					data: { session },
				} = await supabase.auth.getSession();
				if (!session) {
					router.replace("/login?redirect=/chat");
					return;
				}

				const data = await postChat(session.access_token, userMessage.content);

				const products: Product[] = (data.products ?? []).map((p) => ({
					id: p.id,
					title: p.title,
					description: p.description ?? "",
					price: p.price,
					imageUrl: p.imageUrl ?? "",
					stockCount: p.stockCount,
					category: p.category,
					orderCount: p.orderCount,
					isActive: p.isActive,
				}));

				const assistantMessage: ChatMessage = {
					id: crypto.randomUUID(),
					role: "assistant",
					content: data.reply,
					createdAt: new Date(),
					products: products.length > 0 ? products : undefined,
				};
				setMessages((prev) => [...prev, assistantMessage]);
			} catch (err) {
				const msg =
					err instanceof PythonApiError
						? err.detail
						: err instanceof Error
							? err.message
							: "Something went wrong";
				const assistantMessage: ChatMessage = {
					id: crypto.randomUUID(),
					role: "assistant",
					content: msg.includes("NEXT_PUBLIC_PYTHON_API_URL")
						? "Chat backend is not configured. Set NEXT_PUBLIC_PYTHON_API_URL to your Python API URL."
						: `Sorry, I couldn’t complete that request: ${msg}`,
					createdAt: new Date(),
				};
				setMessages((prev) => [...prev, assistantMessage]);
			} finally {
				setIsLoading(false);
			}
		},
		[input, isLoading, authReady, router],
	);

	const cartCount = itemCount();

	if (!authReady) {
		return (
			<div className='flex h-[100dvh] items-center justify-center bg-background'>
				<Loader2 className='size-8 animate-spin text-muted-foreground' />
			</div>
		);
	}

	return (
		<div className='flex h-[100dvh] flex-col bg-background'>
			<header className='flex items-center justify-between border-b px-4 py-3'>
				<Link href='/' className='flex items-center'>
					<Image
						src='/images/logo-dark-2.png'
						alt='ShopWello'
						width={120}
						height={32}
						className='object-contain'
						priority
					/>
				</Link>
				<Link href='/cart'>
					<Button variant='outline' size='sm' className='gap-2'>
						<ShoppingCart className='size-4' />
						{cartCount > 0 && (
							<>
								<span className='hidden sm:inline'>
									{formatNaira(subtotal())}
								</span>
								<Badge variant='secondary' className='ml-1 px-1.5 py-0.5'>
									{cartCount}
								</Badge>
							</>
						)}
					</Button>
				</Link>
			</header>

			<ScrollArea className='flex-1 p-4' ref={scrollRef}>
				<div className='mx-auto max-w-2xl space-y-4'>
					{messages.map((message) => (
						<div
							key={message.id}
							className={`flex ${
								message.role === "user" ? "justify-end" : "justify-start"
							}`}
						>
							<div
								className={`max-w-[85%] space-y-3 ${
									message.role === "user" ? "items-end" : "items-start"
								}`}
							>
								<div
									className={`rounded-2xl px-4 py-3 ${
										message.role === "user"
											? "rounded-tr-sm bg-primary text-primary-foreground"
											: "rounded-tl-sm bg-muted"
									}`}
								>
									<p className='text-sm whitespace-pre-wrap'>
										{message.content}
									</p>
								</div>

								{message.products && message.products.length > 0 && (
									<div className='space-y-2'>
										{message.products.map((product) => (
											<ProductCard key={product.id} product={product} />
										))}
									</div>
								)}
							</div>
						</div>
					))}

					{isLoading && (
						<div className='flex justify-start'>
							<div
								className='rounded-2xl rounded-tl-sm bg-muted px-4 py-3'
								role='status'
								aria-label='Assistant is thinking'
							>
								<div className='flex items-center gap-1'>
									<span className='size-1.5 animate-bounce rounded-full bg-muted-foreground/70 [animation-delay:-0.3s]' />
									<span className='size-1.5 animate-bounce rounded-full bg-muted-foreground/70 [animation-delay:-0.15s]' />
									<span className='size-1.5 animate-bounce rounded-full bg-muted-foreground/70' />
								</div>
							</div>
						</div>
					)}
				</div>
			</ScrollArea>

			<div className='border-t bg-background p-4'>
				<form
					onSubmit={handleSubmit}
					className='mx-auto flex max-w-2xl items-center gap-2'
				>
					<Input
						ref={inputRef}
						value={input}
						onChange={(e) => setInput(e.target.value)}
						placeholder="Describe what you're looking for..."
						className='flex-1'
						disabled={isLoading}
					/>
					<Button
						type='submit'
						size='icon'
						disabled={!input.trim() || isLoading}
					>
						<Send className='size-4' />
						<span className='sr-only'>Send message</span>
					</Button>
				</form>
				<p className='mx-auto mt-2 max-w-2xl text-center text-xs text-muted-foreground'>
					ShopWello AI helps you find products. Prices are in Nigerian Naira
					(₦).
				</p>
			</div>
		</div>
	);
}
