import Link from "next/link";
import Image from "next/image";
import {
	MessageCircle,
	ShieldCheck,
	Truck,
	Clock,
	ArrowRight,
	CheckCircle2,
	Sparkles,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export default function LandingPage() {
	return (
		<main className='min-h-screen'>
			{/* Header */}
			<header className='sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60'>
				<div className='container flex h-16 items-center justify-between'>
					<Link href='/' className='flex items-center gap-2'>
						<Image
							src='/images/logo-dark-2.png'
							alt='ShopWello'
							width={140}
							height={40}
							className='object-contain'
							style={{ height: "auto" }}
						/>
					</Link>
					<nav className='hidden items-center gap-6 md:flex'>
						<Link
							href='/chat'
							className='text-sm font-medium text-muted-foreground transition-colors hover:text-foreground'
						>
							Start Shopping
						</Link>
						<Link
							href='/retailer/signup'
							className='text-sm font-medium text-muted-foreground transition-colors hover:text-foreground'
						>
							Sell on ShopWello
						</Link>
					</nav>
					<div className='flex items-center gap-3'>
						<Button
							variant='ghost'
							size='sm'
							render={<Link href='/login' />}
							nativeButton={false}
							className='hidden sm:inline-flex'
						>
							Sign In
						</Button>
						<Button
							size='sm'
							render={<Link href='/chat' />}
							nativeButton={false}
						>
							<MessageCircle className='mr-2 size-4' />
							Start Chat
						</Button>
					</div>
				</div>
			</header>

			{/* Hero Section */}
			<section className='relative overflow-hidden py-20 md:py-32'>
				<div className='absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,var(--tw-gradient-stops))] from-primary/10 via-background to-background' />
				<div className='container'>
					<div className='mx-auto max-w-3xl text-center'>
						<Badge variant='secondary' className='mb-6'>
							<Sparkles className='mr-1.5 size-3.5' />
							AI-Powered Shopping in Nigeria
						</Badge>
						<h1 className='mb-6 text-4xl font-bold tracking-tight md:text-5xl lg:text-6xl'>
							Shop Smarter with{" "}
							<span className='text-primary'>Conversation</span>
						</h1>
						<p className='mb-8 text-lg text-muted-foreground md:text-xl'>
							Discover products through natural conversation. Just tell us what
							you need, and our AI will find the perfect match from verified
							sellers with escrow protection.
						</p>
						<div className='flex flex-col items-center justify-center gap-4 sm:flex-row'>
							<Button
								size='lg'
								render={<Link href='/chat' />}
								nativeButton={false}
								className='w-full sm:w-auto'
							>
								<MessageCircle className='mr-2 size-5' />
								Start Shopping
							</Button>
							<Button
								variant='outline'
								size='lg'
								render={<Link href='/retailer/signup' />}
								nativeButton={false}
								className='w-full sm:w-auto'
							>
								Sell on ShopWello
								<ArrowRight className='ml-2 size-4' />
							</Button>
						</div>
					</div>

					{/* Chat Preview */}
					<div className='mx-auto mt-16 max-w-2xl'>
						<div className='overflow-hidden rounded-2xl border bg-card shadow-2xl shadow-primary/10'>
							<div className='flex items-center gap-2 border-b bg-muted/50 px-4 py-3'>
								<Image
									src='/images/logo-dark-2.png'
									alt='ShopWello'
									width={80}
									height={32}
									className='rounded-full'
								/>
								{/* <span className='font-medium'>ShopWello AI</span> */}
							</div>
							<div className='flex flex-col gap-4 p-4'>
								<div className='max-w-[80%] rounded-2xl rounded-tl-sm bg-muted px-4 py-3'>
									<p className='text-sm'>
										Hi! I&apos;m your shopping assistant. What are you looking
										for today?
									</p>
								</div>
								<div className='ml-auto max-w-[80%] rounded-2xl rounded-tr-sm bg-primary px-4 py-3 text-primary-foreground'>
									<p className='text-sm'>
										I need a good phone under 200k that&apos;s good for taking
										pictures
									</p>
								</div>
								<div className='max-w-[80%] rounded-2xl rounded-tl-sm bg-muted px-4 py-3'>
									<p className='text-sm'>
										Great choice! I found 3 phones with excellent cameras in
										your budget. The Samsung Galaxy A54 is a top pick at
										₦185,000 with a 50MP camera...
									</p>
								</div>
							</div>
						</div>
					</div>
				</div>
			</section>

			{/* Trust Indicators */}
			<section className='border-y bg-muted/30 py-8'>
				<div className='container'>
					<div className='grid grid-cols-2 gap-8 md:grid-cols-4'>
						{[
							{ icon: ShieldCheck, label: "100% Escrow Protection" },
							{ icon: Truck, label: "Fast Delivery in Abuja" },
							{ icon: CheckCircle2, label: "Verified Sellers Only" },
							{ icon: Clock, label: "24/7 AI Support" },
						].map((item) => (
							<div
								key={item.label}
								className='flex flex-col items-center gap-2 text-center'
							>
								<div className='flex size-12 items-center justify-center rounded-full bg-primary/10'>
									<item.icon className='size-6 text-primary' />
								</div>
								<span className='text-sm font-medium'>{item.label}</span>
							</div>
						))}
					</div>
				</div>
			</section>

			{/* How It Works */}
			<section className='py-20 md:py-32'>
				<div className='container'>
					<div className='mx-auto mb-16 max-w-2xl text-center'>
						<h2 className='mb-4 text-3xl font-bold md:text-4xl'>
							Shopping Made Simple
						</h2>
						<p className='text-lg text-muted-foreground'>
							No more endless scrolling. Just have a conversation and find
							exactly what you need.
						</p>
					</div>
					<div className='grid gap-8 md:grid-cols-3'>
						{[
							{
								step: "01",
								title: "Start a Conversation",
								description:
									"Tell our AI what you're looking for in plain language. No keywords needed - just describe what you want.",
							},
							{
								step: "02",
								title: "Browse & Compare",
								description:
									"Get personalized recommendations from verified sellers. Compare prices and features right in the chat.",
							},
							{
								step: "03",
								title: "Checkout with Confidence",
								description:
									"Pay securely with Paystack. Your money is held in escrow until you confirm delivery.",
							},
						].map((item) => (
							<Card key={item.step} className='relative overflow-hidden'>
								<CardContent className='pt-6'>
									<span className='absolute -right-4 -top-4 text-8xl font-bold text-muted/30'>
										{item.step}
									</span>
									<h3 className='mb-2 text-xl font-semibold'>{item.title}</h3>
									<p className='text-muted-foreground'>{item.description}</p>
								</CardContent>
							</Card>
						))}
					</div>
				</div>
			</section>

			{/* Features Grid */}
			<section className='border-t bg-muted/30 py-20 md:py-32'>
				<div className='container'>
					<div className='mx-auto mb-16 max-w-2xl text-center'>
						<h2 className='mb-4 text-3xl font-bold md:text-4xl'>
							Why Shop With Us?
						</h2>
						<p className='text-lg text-muted-foreground'>
							We&apos;ve built ShopWello from the ground up to give Nigerian
							shoppers the best experience.
						</p>
					</div>
					<div className='grid gap-6 sm:grid-cols-2 lg:grid-cols-3'>
						{[
							{
								icon: MessageCircle,
								title: "Conversational Shopping",
								description:
									"Shop the way you talk. Our AI understands Nigerian English and Pidgin to help you find exactly what you need.",
							},
							{
								icon: ShieldCheck,
								title: "Escrow Protection",
								description:
									"Your payment is held safely until you confirm receipt. No more worrying about scams or fake products.",
							},
							{
								icon: Truck,
								title: "Reliable Delivery",
								description:
									"Fast delivery across Abuja with real-time tracking. Know exactly when your order will arrive.",
							},
							{
								icon: CheckCircle2,
								title: "Verified Sellers",
								description:
									"Every seller is verified with KYC documentation. Shop with confidence from trusted retailers.",
							},
							{
								icon: Clock,
								title: "Always Available",
								description:
									"Shop anytime, day or night. Our AI assistant is available 24/7 to help you find what you need.",
							},
							{
								icon: Sparkles,
								title: "Smart Recommendations",
								description:
									"Get personalized suggestions based on your preferences and budget. No more information overload.",
							},
						].map((feature) => (
							<Card key={feature.title}>
								<CardContent className='pt-6'>
									<div className='mb-4 flex size-12 items-center justify-center rounded-lg bg-primary/10'>
										<feature.icon className='size-6 text-primary' />
									</div>
									<h3 className='mb-2 text-lg font-semibold'>
										{feature.title}
									</h3>
									<p className='text-sm text-muted-foreground'>
										{feature.description}
									</p>
								</CardContent>
							</Card>
						))}
					</div>
				</div>
			</section>

			{/* CTA Section */}
			<section className='py-20 md:py-32'>
				<div className='container'>
					<div className='overflow-hidden rounded-3xl bg-primary'>
						<div className='px-8 py-16 text-center md:px-16'>
							<h2 className='mb-4 text-3xl font-bold text-primary-foreground md:text-4xl'>
								Ready to Shop Smarter?
							</h2>
							<p className='mx-auto mb-8 max-w-xl text-lg text-primary-foreground/80'>
								Join thousands of Nigerians who&apos;ve discovered a better way
								to shop online. Start your first conversation today.
							</p>
							<Button
								size='lg'
								variant='secondary'
								render={<Link href='/chat' />}
								nativeButton={false}
								className='font-semibold'
							>
								<MessageCircle className='mr-2 size-5' />
								Start Shopping Now
							</Button>
						</div>
					</div>
				</div>
			</section>

			{/* Footer */}
			<footer className='border-t py-12'>
				<div className='container'>
					<div className='grid gap-8 md:grid-cols-4'>
						<div className='md:col-span-2'>
							<Link href='/' className='flex items-center gap-2'>
								<Image
									src='/images/logo-dark-2.png'
									alt='ShopWello'
									width={140}
									height={40}
									className='object-contain'
								/>
							</Link>
							<p className='mt-4 max-w-sm text-sm text-muted-foreground'>
								AI-powered conversational commerce for Nigeria. Shop smarter
								with verified sellers and escrow protection.
							</p>
						</div>
						<div>
							<h4 className='mb-4 font-semibold'>Shop</h4>
							<ul className='space-y-2 text-sm text-muted-foreground'>
								<li>
									<Link href='/chat' className='hover:text-foreground'>
										Start Shopping
									</Link>
								</li>
								<li>
									<Link href='/track' className='hover:text-foreground'>
										Track Order
									</Link>
								</li>
							</ul>
						</div>
						<div>
							<h4 className='mb-4 font-semibold'>Sell</h4>
							<ul className='space-y-2 text-sm text-muted-foreground'>
								<li>
									<Link
										href='/retailer/signup'
										className='hover:text-foreground'
									>
										Become a Seller
									</Link>
								</li>
								<li>
									<Link
										href='/retailer/status'
										className='hover:text-foreground'
									>
										Application Status
									</Link>
								</li>
							</ul>
						</div>
					</div>
					<div className='mt-12 flex flex-col items-center justify-between gap-4 border-t pt-8 text-sm text-muted-foreground md:flex-row'>
						<p>
							&copy; {new Date().getFullYear()} ShopWello. All rights reserved.
						</p>
						<div className='flex gap-6'>
							<Link href='/privacy' className='hover:text-foreground'>
								Privacy Policy
							</Link>
							<Link href='/terms' className='hover:text-foreground'>
								Terms of Service
							</Link>
						</div>
					</div>
				</div>
			</footer>
		</main>
	);
}
