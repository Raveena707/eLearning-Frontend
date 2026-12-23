import type { ReactNode } from "react";
import Header, { Brand } from '../components/Header';
import SessionProvider from '../components/Session';
import './globals.css';

export const metadata = {
  title: { default: 'Fieldwork | Course library', template: '%s | Fieldwork' },
  description: 'Explore technology courses and track your learning.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" data-scroll-behavior="smooth"><body>
    <SessionProvider>
      <a className="skip-link" href="#main">Skip to content</a>
      <Header />
      <main id="main">{children}</main>
      <footer className="site-footer"><div className="container footer-inner"><Brand /><span>Technology course library</span></div></footer>
    </SessionProvider>
  </body></html>;
}
