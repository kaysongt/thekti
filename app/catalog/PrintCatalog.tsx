"use client";

import { useEffect } from "react";

export default function PrintCatalog() {
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    function expand() {
      const closed = document.querySelectorAll<HTMLDetailsElement>("#program-catalog details:not([open])");
      for (const panel of closed) {
        opened.push(panel);
        panel.open = true;
      }
    }
    function restore() {
      for (const panel of opened) panel.open = false;
      opened = [];
    }
    window.addEventListener("beforeprint", expand);
    window.addEventListener("afterprint", restore);
    return () => {
      window.removeEventListener("beforeprint", expand);
      window.removeEventListener("afterprint", restore);
      restore();
    };
  }, []);

  return <button type="button" className="btn ghost" onClick={() => window.print()}>Print or save as PDF</button>;
}
