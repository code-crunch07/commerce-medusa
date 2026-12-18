import Link from "next/link";
export const metadata = { title: "Page not found" };
export default function NotFound() { return <div className="w empty"><h1>We can’t find that page</h1><p style={{ marginTop: 10 }}>The link may be old, or the product may have been removed.</p><div className="row"><Link className="btn p" href="/products">Shop all products</Link><Link className="btn o" href="/">Go to homepage</Link></div></div>; }
