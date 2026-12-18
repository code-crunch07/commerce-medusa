const PATH = "M12 2.8l2.85 5.9 6.45.9-4.7 4.53 1.14 6.42L12 17.5l-5.74 3.05 1.14-6.42L2.7 9.6l6.45-.9z";
/** Filled to the nearest part of a star. */
export function Stars({ n, count }: { n: number; count?: number }) {
  return <span className="strs" role="img" aria-label={`${n} out of 5 stars${count ? `, ${count} review${count === 1 ? "" : "s"}` : ""}`}><span aria-hidden="true">{[1, 2, 3, 4, 5].map((i) => <svg key={i} viewBox="0 0 24 24"><path d={PATH} /></svg>)}<span style={{ width: `${(n / 5) * 100}%` }}>{[1, 2, 3, 4, 5].map((i) => <svg key={i} viewBox="0 0 24 24"><path d={PATH} /></svg>)}</span></span>{count ? <small aria-hidden="true">{n.toFixed(1)} ({count})</small> : null}</span>;
}
export const StarPath = PATH;
