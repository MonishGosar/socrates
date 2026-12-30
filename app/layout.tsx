import "@fontsource-variable/noto-sans-gujarati";
import "@fontsource/eb-garamond/400.css";
import "@fontsource/eb-garamond/400-italic.css";
import "@fontsource/cinzel/600.css";
import "@fontsource-variable/manrope";
import "./style.css";
export const metadata = { title: "Socrates · Voice tutor" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
