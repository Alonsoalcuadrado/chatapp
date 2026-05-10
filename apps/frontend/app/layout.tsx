import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Home Assessment Advisor',
  description: 'A streaming chat assistant for practical home assessment guidance.'
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
