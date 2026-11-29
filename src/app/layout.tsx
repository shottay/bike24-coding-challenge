import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: {
    default: "Bike Catalog | BIKE24 Configurator",
    template: "%s | BIKE24 Configurator",
  },
  description: "Configure your bike with compatible accessories.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
