// Shared TypeScript type definitions for the Timely frontend.

/** Parsed contract configuration returned from the Soroban contract */
export interface ContractConfig {
  client: string;
  freelancer: string;
  token: string;
  hourlyRate: bigint;
}

/** A single on-chain timesheet entry */
export interface TimeEntry {
  /** Entry ID (1-indexed, assigned by contract) */
  id: number;
  /** Human-readable work description entered by the freelancer */
  description: string;
  /** Number of hours logged */
  hours: number;
  /** Ledger timestamp when the entry was submitted (Unix seconds) */
  timestamp: number;
  /** Whether the client has approved this entry */
  approved: boolean;
  /** Whether the escrow payout has been released */
  paid: boolean;
}

/** Network configuration for Stellar Testnet */
export interface NetworkConfig {
  rpcUrl: string;
  networkPassphrase: string;
  horizonUrl: string;
}

/** Transaction result returned from Horizon after submission */
export interface SubmitResult {
  hash: string;
  ledger?: number;
  successful: boolean;
}
