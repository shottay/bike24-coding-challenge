import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Header } from "@/components/layout/Header";
import { CartProvider } from "@/context/CartContext";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Bike Catalog | BIKE24 Configurator",
    template: "%s | BIKE24 Configurator",
  },
  description: "Configure your bike with compatible accessories.",
};

export const viewport: Viewport = {
  colorScheme: "light dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <CartProvider>
          <Header />
          <main id="main-content" className="container">
            {children}
          </main>
        </CartProvider>
      </body>
    </html>
  );
}
