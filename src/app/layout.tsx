import type { Metadata } from "next";
import { Fraunces, Work_Sans } from "next/font/google";
import { NextSSRPlugin } from "@uploadthing/react/next-ssr-plugin";
import { extractRouterConfig } from "uploadthing/server";
import { ConvexClientProvider } from "./ConvexClientProvider";
import { ourFileRouter } from "./api/uploadthing/core";
import "./globals.css";

const workSans = Work_Sans({
  variable: "--font-work-sans",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "QR Code Studio",
  description: "A print-shop style QR generator with logos, badges, and exports.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${workSans.variable} ${fraunces.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <NextSSRPlugin routerConfig={extractRouterConfig(ourFileRouter)} />
        <ConvexClientProvider>{children}</ConvexClientProvider>
      </body>
    </html>
  );
}
