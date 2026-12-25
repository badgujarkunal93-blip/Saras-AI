import { redirect } from 'next/navigation';
import { safeCallbackUrl } from '@/lib/routes';

export default function SignUpPage({
  searchParams,
}: {
  searchParams?: { redirect?: string; next?: string };
}) {
  const target = safeCallbackUrl(searchParams?.redirect || searchParams?.next, '');
  const qs = new URLSearchParams({ mode: 'signup' });
  if (target) qs.set('redirect', target);
  redirect(`/auth?${qs.toString()}`);
}
