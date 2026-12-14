import "./globals.css";

export const metadata = {
  title: "Lead Bank",
  description: "Lead Bank is an AI agent-powered lead repository for collecting and managing leads.",
};

// The app is always dark. The colours come from Tailwind classes on each page.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">{children}</body>
    </html>
  );
}
