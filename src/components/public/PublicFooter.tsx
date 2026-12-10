import React from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-[#0d2018] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0b6e4f] text-xs font-black text-white">
                CC
              </div>
              <span className="text-base font-extrabold text-white">CrowdCarry</span>
            </div>
            <p className="text-xs leading-relaxed text-emerald-100/75">
              Nigeria&apos;s citizen logistics marketplace connecting verified vehicle
              owners with shippers through private contracted hubs, serialized
              tamper seals, and hash-chained custody.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Zero Motor Parks · Zero Roadside Cash
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Platform
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/how-it-works" className="hover:text-white">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/send-a-package" className="hover:text-white">
                  Send a Package
                </Link>
              </li>
              <li>
                <Link href="/become-a-carrier" className="hover:text-white">
                  Become a Carrier
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-white">
                  About CrowdCarry
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Access
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/login" className="hover:text-white">
                  Phone OTP Login
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-white">
                  Create Account
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white">
                  Contact &amp; Partner Hubs
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Legal &amp; Trust
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/terms" className="hover:text-white">
                  Terms and Conditions
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white">
                  Privacy Policy (NDPR)
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-emerald-100/60 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} CrowdCarry Logistics Nigeria. All rights reserved.</p>
          <p>
            No software makes a parcel physically unbreakable — CrowdCarry makes
            tampering detectable, attributable, and financially consequential.
          </p>
        </div>
      </div>
    </footer>
  );
}
