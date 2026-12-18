"use client";
export default function ErrorPage({ reset }: { reset: () => void }) { return <div className="w empty"><h1>Something went wrong</h1><p style={{ marginTop: 10 }}>We could not load this page. Please try again in a moment.</p><div className="row"><button className="btn p" onClick={reset}>Try again</button></div></div>; }
