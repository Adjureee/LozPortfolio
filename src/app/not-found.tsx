import Link from "next/link";
import "@/components/signal/signal.css";

export default function NotFound() {
  return (
    <div className="sg" data-state="off">
      <header className="sg-bar"><Link href="/" className="sg-name">John Lyold Lozada</Link></header>
      <main className="sg-words">
        <div className="sg-place">
          <h1>Page not found</h1>
          <p>This address does not exist, or the page has moved.</p>
          <p className="sg-actions"><Link href="/" className="sg-button sg-main">Go to the home page</Link></p>
        </div>
      </main>
    </div>
  );
}
