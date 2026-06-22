import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = { title: "北极光 · Admin", description: "北极光平台运营与系统控制台" };
export default function AdminLayout({ children }: { children: React.ReactNode }) { return <html lang="zh-CN" className={`${GeistSans.variable} ${GeistMono.variable} dark`}><body>{children}<Toaster theme="dark" richColors /></body></html>; }
