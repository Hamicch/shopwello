import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";

import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
	title: "Sign In",
	description: "Sign in to your ShopWello account.",
};

interface LoginPageProps {
	searchParams: Promise<{ redirect?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
	const { redirect } = await searchParams;

	return (
		<main className='flex min-h-screen items-center justify-center px-4 py-12'>
			<div className='w-full max-w-sm space-y-6'>
				<div className='text-center'>
					<Link href='/' className='inline-flex items-center gap-2'>
						<Image
							src="/images/logo-dark-2.png" priority
							alt='ShopWello'
							width={180}
							height={48}
							className='object-contain'
						/>
					</Link>
					<h1 className='mt-6 text-2xl font-bold'>Welcome back</h1>
					<p className='mt-2 text-sm text-muted-foreground'>
						Sign in to continue shopping
					</p>
				</div>

				<LoginForm redirectTo={redirect || "/chat"} />
			</div>
		</main>
	);
}
