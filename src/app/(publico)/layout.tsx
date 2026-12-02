export default function LayoutPublico({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <main className="screen no-tabs auth">{children}</main>
    </div>
  );
}
