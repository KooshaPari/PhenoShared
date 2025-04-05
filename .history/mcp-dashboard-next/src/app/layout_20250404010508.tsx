import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppProvider } from "@/contexts/AppContext";
import MainLayout from "@/components/layouts/MainLayout";
import "./globals.css";

const geistSans = Geist({
	variable: "--font-geist-sans",
	subsets: ["latin"],
});

const geistMono = Geist_Mono({
	variable: "--font-geist-mono",
	subsets: ["latin"],
});

export const metadata: Metadata = {
	title: "MCP Agent Dashboard",
	description: "Multi-agent orchestration dashboard for MCP",
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang='en'>
			<body
				className={`${geistSans.variable} ${geistMono.variable} antialiased bg-[#1f2022] text-[#f6f5f5]`}>
				<AppProvider>
					<MainLayout>{children}</MainLayout>
				</AppProvider>
			</body>
		</html>
	);
}
