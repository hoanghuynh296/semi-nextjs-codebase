// The root layout of the sample app; the test writes the attribute of <html> after lang.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi"TEXT_SIZE suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
