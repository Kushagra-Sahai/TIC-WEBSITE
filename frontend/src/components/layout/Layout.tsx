import React, { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { WhatsAppFloat } from './WhatsAppFloat';

export function Layout({ children }: { children?: React.ReactNode }) {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#102C52]">
      <Navbar />
      <main className="flex-1">{children ?? <Outlet />}</main>
      <Footer />
      <WhatsAppFloat />
    </div>
  );
}
