import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { BarraLateral } from "@/components/layout/BarraLateral";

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
    <html lang="es" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full bg-fondo font-sans text-tinta">
        <div className="flex min-h-screen flex-col md:flex-row">
          <BarraLateral />
          <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-[1320px]">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}
