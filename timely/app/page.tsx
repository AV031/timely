"use client";

import { useState } from "react";
import WalletConnect from "../components/WalletConnect";
import MainFeature from "../components/MainFeature";
import { Clock, Zap, Shield } from "lucide-react";

export default function Home() {
  const [publicKey, setPublicKey] = useState<string | null>(null);

  return (
    <main className="min-h-screen bg-background relative overflow-hidden">
      {/* Ambient gradient background decorations */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full bg-primary/10 blur-[140px] opacity-60" />
        <div className="absolute top-1/3 -right-60 w-[500px] h-[500px] rounded-full bg-secondary/8 blur-[120px] opacity-50" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[800px] h-[300px] rounded-full bg-indigo-600/5 blur-[100px]" />
        {/* Subtle grid overlay */}
        <div
          className="absolute inset-0 opacity-[0.02]"
          style={{
            backgroundImage:
              "linear-gradient(#7C3AED 1px, transparent 1px), linear-gradient(to right, #7C3AED 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
      </div>

      {/* Page Content */}
      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">

        {/* Header */}
        <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center shadow-lg shadow-primary/10">
              <Clock className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight leading-none">
                Timely
              </h1>
              <p className="text-sm text-foreground/50 font-medium mt-0.5">
                Decentralized Freelance Payments on Stellar
              </p>
            </div>
          </div>

          {/* Network badge */}
          <div className="flex items-center gap-2 bg-secondary/10 border border-secondary/25 px-4 py-2 rounded-full text-xs font-bold text-secondary font-mono">
            <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
            STELLAR TESTNET
          </div>
        </header>

        {/* Hero tagline pills */}
        <div className="flex flex-wrap gap-3">
          {[
            { icon: Zap, label: "On-Chain Time Entries" },
            { icon: Shield, label: "Escrow-Backed Payments" },
            { icon: Clock, label: "Automatic XLM Release" },
          ].map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="flex items-center gap-2 bg-card border border-border px-4 py-2 rounded-full text-xs font-semibold text-foreground/70"
            >
              <Icon className="h-3.5 w-3.5 text-primary" />
              <span>{label}</span>
            </div>
          ))}
        </div>

        {/* Wallet Connection Panel */}
        <section aria-label="Wallet Connection">
          <WalletConnect
            publicKey={publicKey}
            onWalletConnected={setPublicKey}
          />
        </section>

        {/* Main Feature */}
        <section aria-label="Freelance Contract Dashboard">
          <MainFeature publicKey={publicKey} />
        </section>

        {/* Footer */}
        <footer className="pt-4 border-t border-border/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-foreground/30 font-mono">
          <span>Timely © 2025 — Powered by Stellar Soroban</span>
          <div className="flex items-center gap-4">
            <a
              href="https://stellar.expert/explorer/testnet"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground/60 transition-colors"
            >
              Testnet Explorer
            </a>
            <a
              href="https://lab.stellar.org"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground/60 transition-colors"
            >
              Stellar Lab
            </a>
            <a
              href="https://freighter.app"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground/60 transition-colors"
            >
              Freighter Wallet
            </a>
          </div>
        </footer>
      </div>
    </main>
  );
}
