"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="container main">
      <div className="section">
        <div className="section-header">Something went wrong</div>
        <div className="section-body">
          <p>The page couldn&apos;t load. Try again, and let Doug know if it keeps happening.</p>
          <br />
          <button className="btn" onClick={() => reset()}>Try again</button>
        </div>
      </div>
    </div>
  );
}
