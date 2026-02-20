import { redirect } from 'next/navigation';

/**
 * Portal login page — redirects to the Astro landing login.
 * All authentication is handled via the Astro landing page.
 */
export default function LoginPage() {
  const landingUrl = process.env.NEXT_PUBLIC_LANDING_URL || 'http://localhost:4321';
  redirect(`${landingUrl}/login`);
}
