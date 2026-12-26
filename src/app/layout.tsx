import "./style.css";
import "./city.css";
export const metadata = { title: "SkillScape · Practice journal" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
