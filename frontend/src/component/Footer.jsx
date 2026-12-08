export default function Footer() {
  return (
    <footer className="footer sm:footer-horizontal bg-neutral text-neutral-content p-10">
      <aside>
        <p className="text-lg font-bold">🏔️ Northern Dryfoods</p>
        <p>Sun-dried goodness from the northern mountains.</p>
      </aside>
      <nav>
        <h6 className="footer-title">Shop</h6>
        <a className="link link-hover" href="/shop">All products</a>
        <a className="link link-hover" href="/shop">Dried fruits</a>
        <a className="link link-hover" href="/shop">Nuts &amp; kernels</a>
      </nav>
      <nav>
        <h6 className="footer-title">Contact</h6>
        <p>info@northerndryfoods.com</p>
        <p>WhatsApp: add your number</p>
      </nav>
    </footer>
  );
}