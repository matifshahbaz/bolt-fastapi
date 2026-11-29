import type { Metadata } from 'next';
import { PasswordResetForm } from '@/components/site/password-reset-form';

export const metadata: Metadata = {
  title: 'پاسورڈ ری سیٹ کریں',
  robots: { index: false, follow: false },
  alternates: { canonical: 'https://shama.pk/reset-password' },
};

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return (
    <div className="bg-gradient-to-b from-primary/5 to-background py-16">
      <div className="container mx-auto flex max-w-7xl justify-center px-4 sm:px-6 lg:px-8">
        <PasswordResetForm token={(await searchParams).token ?? ''} />
      </div>
    </div>
  );
}