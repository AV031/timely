"use client";

import React, { useState, useEffect } from "react";
import { getFreighterPublicKey, fundWithFriendbot } from "../lib/stellar";
import { Wallet, LogOut, Coins, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";

interface WalletConnectProps {
  onWalletConnected: (publicKey: string | null) => void;
  publicKey: string | null;
}

export default function WalletConnect({ onWalletConnected, publicKey }: WalletConnectProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [funding, setFunding] = useState(false);
  const [fundingStatus, setFundingStatus] = useState<"idle" | "success" | "error">("idle");

  // Check if Freighter is already connected on mount
  useEffect(() => {
    const checkConnection = async () => {
      try {
        // We don't want to force a popup immediately, but we can check if we already have permission.
        // For simplicity, we let the user click to connect.
      } catch (err) {
        console.error("Auto connection check failed", err);
      }
    };
    checkConnection();
  }, []);

  const handleConnect = async () => {
    setLoading(true);
    setError(null);
    try {
      const pubKey = await getFreighterPublicKey();
      onWalletConnected(pubKey);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to connect to Freighter wallet.");
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = () => {
    onWalletConnected(null);
    setFundingStatus("idle");
    setError(null);
  };

  const handleFund = async () => {
    if (!publicKey) return;
    setFunding(true);
    setFundingStatus("idle");
    setError(null);
    try {
      await fundWithFriendbot(publicKey);
      setFundingStatus("success");
      // Hide success message after 5 seconds
      setTimeout(() => setFundingStatus("idle"), 5000);
    } catch (err: any) {
      console.error(err);
      setFundingStatus("error");
      setError(err.message || "Failed to fund account via Friendbot.");
    } finally {
      setFunding(false);
    }
  };

  const truncateAddress = (addr: string) => {
    return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
  };

  return (
    <div className="w-full flex flex-col items-end gap-3 bg-card border border-border p-4 rounded-2xl shadow-xl backdrop-blur-md">
      <div className="flex flex-wrap items-center gap-3 w-full justify-between sm:justify-end">
        {publicKey ? (
          <div className="flex flex-wrap items-center gap-3">
            {/* Wallet Info Badge */}
            <div className="flex items-center gap-2 bg-[#1A1A22] border border-border px-4 py-2 rounded-xl text-foreground font-mono text-sm font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-secondary animate-pulse" />
              <span>{truncateAddress(publicKey)}</span>
            </div>

            {/* Friendbot Fund Button */}
            <button
              onClick={handleFund}
              disabled={funding}
              className="flex items-center gap-2 bg-secondary/15 hover:bg-secondary/25 text-secondary border border-secondary/30 disabled:opacity-50 px-4 py-2 rounded-xl transition-all duration-300 font-medium text-sm"
            >
              {funding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Coins className="h-4 w-4" />
              )}
              <span>{funding ? "Funding..." : "Get Testnet XLM"}</span>
            </button>

            {/* Disconnect Button */}
            <button
              onClick={handleDisconnect}
              className="flex items-center gap-2 bg-[#FF3355]/10 hover:bg-[#FF3355]/20 text-[#FF3355] border border-[#FF3355]/30 px-3 py-2 rounded-xl transition-all duration-300 text-sm font-medium"
              title="Disconnect Wallet"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Disconnect</span>
            </button>
          </div>
        ) : (
          <button
            onClick={handleConnect}
            disabled={loading}
            className="flex items-center gap-2 bg-primary hover:bg-primary-hover text-white disabled:opacity-50 px-6 py-2.5 rounded-xl transition-all duration-300 font-semibold shadow-lg shadow-primary/20 text-sm"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Wallet className="h-4 w-4" />
            )}
            <span>{loading ? "Connecting Freighter..." : "Connect Freighter Wallet"}</span>
          </button>
        )}
      </div>

      {/* Info/Status Alert Overlays */}
      {fundingStatus === "success" && (
        <div className="w-full flex items-center gap-2 bg-secondary/10 border border-secondary/30 text-secondary p-3 rounded-xl text-sm transition-all duration-300">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          <span>Account successfully funded! Balance may take a few seconds to update.</span>
        </div>
      )}

      {error && (
        <div className="w-full flex items-center gap-2 bg-[#FF3355]/10 border border-[#FF3355]/30 text-[#FF3355] p-3 rounded-xl text-sm transition-all duration-300">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span className="break-all">{error}</span>
        </div>
      )}
    </div>
  );
}
