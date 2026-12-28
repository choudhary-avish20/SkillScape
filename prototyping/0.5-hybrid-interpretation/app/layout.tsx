import "./style.css";
export const metadata = { title: "SkillScape · Interpretation lab" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
