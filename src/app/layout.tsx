import type { Metadata } from "next";
import { Geist } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { BarraLateral } from "@/components/layout/BarraLateral";
import { BarraSuperiorMovil } from "@/components/layout/BarraSuperiorMovil";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Inventario · Zambrano Store",
    template: "%s · Inventario Zambrano Store",
  },
  description: "Sistema de inventario y punto de venta local para Zambrano Store",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full bg-fondo font-sans text-tinta">
        <Script id="tema-inicial" strategy="beforeInteractive">
          {`(function(){try{var t=localStorage.getItem('tema');var oscuro=t?t==='oscuro':window.matchMedia('(prefers-color-scheme: dark)').matches;if(oscuro){document.documentElement.classList.add('dark');}document.documentElement.style.colorScheme=oscuro?'dark':'light';}catch(e){}})();`}
        </Script>
        <div className="flex min-h-screen flex-col md:flex-row">
          <BarraSuperiorMovil />
          <BarraLateral />
          <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
            <div className="mx-auto w-full max-w-[1320px]">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}
