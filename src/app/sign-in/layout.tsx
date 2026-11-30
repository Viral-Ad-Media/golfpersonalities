import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";
import "../admin/admin.css";

export default function LoginLayout({ children }: { children: ReactNode }) {
  return (
    <div className="wpa-login">
      <div className="box">
        <h1 className="logo">
          <Link href="/" aria-label="Golf Personalities home" style={{ color: "inherit", textDecoration: "none" }}>
            <Logo />
          </Link>
        </h1>
        {children}
        <p className="nav">
          <Link href="/">← Go to Golf Personalities</Link>
        </p>
      </div>
    </div>
  );
}
