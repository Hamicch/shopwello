import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";

import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = {
	title: "Create Account",
	description: "Create your ShopWello account to start shopping.",
};

interface SignupPageProps {
	searchParams: Promise<{ redirect?: string }>;
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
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
					<h1 className='mt-6 text-2xl font-bold'>Create an account</h1>
					<p className='mt-2 text-sm text-muted-foreground'>
						Join ShopWello to start shopping smarter
					</p>
				</div>

				<SignupForm redirectTo={redirect || "/chat"} />
			</div>
		</main>
	);
}
