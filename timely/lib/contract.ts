import {
  Contract,
  SorobanRpc,
  Address,
  nativeToScVal,
  scValToNative,
  TransactionBuilder,
  Account,
  TimeoutInfinite,
  xdr,
} from "@stellar/stellar-sdk";
import { getNetworkConfig, signAndSubmitTransaction } from "./stellar";

// Retrieve the contract ID from environment variables
const CONTRACT_ID = process.env.NEXT_PUBLIC_CONTRACT_ID || "";

export interface ContractConfig {
  client: string;
  freelancer: string;
  token: string;
  hourlyRate: bigint;
}

export interface TimeEntry {
  id: number;
  description: string;
  hours: number;
  timestamp: number;
  approved: boolean;
  paid: boolean;
}

/**
 * Helper to get a configured Soroban RPC Server instance.
 */
function getSorobanServer(): SorobanRpc.Server {
  const config = getNetworkConfig();
  return new SorobanRpc.Server(config.rpcUrl);
}

/**
 * Helper to simulate a read-only transaction.
 */
async function simulateReadOnly(operation: xdr.Operation): Promise<xdr.ScVal> {
  const config = getNetworkConfig();
  const server = getSorobanServer();
  const dummyPublicKey = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
  const dummySource = new Account(dummyPublicKey, "0");

  const tx = new TransactionBuilder(dummySource, {
    fee: "100",
    networkPassphrase: config.networkPassphrase,
  })
    .addOperation(operation)
    .setTimeout(TimeoutInfinite)
    .build();

  const response = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationSuccess(response)) {
    const result = response.results[0];
    if (!result || !result.retval) {
      throw new Error("No return value from simulation");
    }
    return result.retval;
  } else {
    throw new Error(`Simulation failed: ${response.error || "unknown error"}`);
  }
}

/**
 * Helper to build, simulate, prepare, sign, and submit a write transaction.
 */
async function submitWriteTransaction(
  publicKey: string,
  operation: xdr.Operation
): Promise<any> {
  const config = getNetworkConfig();
  const server = getSorobanServer();

  // Fetch sequence number of the active user account
  const accountResponse = await server.getAccount(publicKey);
  const source = new Account(publicKey, accountResponse.sequence);

  // Build draft transaction
  let tx = new TransactionBuilder(source, {
    fee: "100",
    networkPassphrase: config.networkPassphrase,
  })
    .addOperation(operation)
    .setTimeout(TimeoutInfinite)
    .build();

  // Simulates and prepares (attaches footprint and adjusts fee)
  tx = await server.prepareTransaction(tx);

  // Sign and submit using Freighter helper
  const xdrString = tx.toXDR();
  const result = await signAndSubmitTransaction(xdrString);
  return result;
}

/**
 * Get the token balance of an account (in stroops).
 */
export async function getTokenBalance(
  tokenAddress: string,
  accountAddress: string
): Promise<bigint> {
  if (!tokenAddress || !accountAddress) return 0n;
  const tokenContract = new Contract(tokenAddress);
  const operation = tokenContract.call(
    "balance",
    Address.fromString(accountAddress).toScVal()
  );
  try {
    const retval = await simulateReadOnly(operation);
    return scValToNative(retval) as bigint;
  } catch (error) {
    console.error("Error fetching token balance:", error);
    return 0n;
  }
}

/**
 * Initialize the smart contract.
 */
export async function initializeContract(
  publicKey: string,
  clientAddress: string,
  freelancerAddress: string,
  tokenAddress: string,
  hourlyRate: bigint
): Promise<any> {
  if (!CONTRACT_ID) throw new Error("Contract ID is not set in environment.");

  const contract = new Contract(CONTRACT_ID);
  const operation = contract.call(
    "initialize",
    Address.fromString(clientAddress).toScVal(),
    Address.fromString(freelancerAddress).toScVal(),
    Address.fromString(tokenAddress).toScVal(),
    nativeToScVal(hourlyRate, { type: "u128" })
  );

  return await submitWriteTransaction(publicKey, operation);
}

/**
 * Deposit XLM/Tokens into the contract escrow.
 */
export async function depositEscrow(
  publicKey: string,
  clientAddress: string,
  amount: bigint
): Promise<any> {
  if (!CONTRACT_ID) throw new Error("Contract ID is not set in environment.");

  const contract = new Contract(CONTRACT_ID);
  const operation = contract.call(
    "deposit_escrow",
    Address.fromString(clientAddress).toScVal(),
    nativeToScVal(amount, { type: "u128" })
  );

  return await submitWriteTransaction(publicKey, operation);
}

/**
 * Log a timesheet entry (hours worked + description).
 */
export async function logHours(
  publicKey: string,
  freelancerAddress: string,
  hours: number,
  description: string
): Promise<any> {
  if (!CONTRACT_ID) throw new Error("Contract ID is not set in environment.");

  const contract = new Contract(CONTRACT_ID);
  const operation = contract.call(
    "log_hours",
    Address.fromString(freelancerAddress).toScVal(),
    nativeToScVal(hours, { type: "u32" }),
    nativeToScVal(description, { type: "string" })
  );

  return await submitWriteTransaction(publicKey, operation);
}

/**
 * Approve a timesheet entry (client triggers auto-escrow payout).
 */
export async function approveEntry(
  publicKey: string,
  clientAddress: string,
  entryId: number
): Promise<any> {
  if (!CONTRACT_ID) throw new Error("Contract ID is not set in environment.");

  const contract = new Contract(CONTRACT_ID);
  const operation = contract.call(
    "approve_entry",
    Address.fromString(clientAddress).toScVal(),
    nativeToScVal(entryId, { type: "u32" })
  );

  return await submitWriteTransaction(publicKey, operation);
}

/**
 * Get contract configuration.
 */
export async function getConfig(): Promise<ContractConfig> {
  if (!CONTRACT_ID) throw new Error("Contract ID is not set in environment.");

  const contract = new Contract(CONTRACT_ID);
  const operation = contract.call("get_config");

  const retval = await simulateReadOnly(operation);
  const native = scValToNative(retval);

  return {
    client: native.client.toString(),
    freelancer: native.freelancer.toString(),
    token: native.token.toString(),
    hourlyRate: native.hourly_rate as bigint,
  };
}

/**
 * Helper to convert Uint8Array/Buffers to string safely.
 */
function decodeString(val: any): string {
  if (val instanceof Uint8Array || Buffer.isBuffer(val)) {
    return new TextDecoder().decode(val);
  }
  if (typeof val === "string") {
    return val;
  }
  return val ? val.toString() : "";
}

/**
 * Fetch all timesheet entries logged on the contract.
 */
export async function getEntries(): Promise<TimeEntry[]> {
  if (!CONTRACT_ID) return [];

  const contract = new Contract(CONTRACT_ID);
  const operation = contract.call("get_entries");

  try {
    const retval = await simulateReadOnly(operation);
    const native = scValToNative(retval) as any[];

    return native.map((entry: any) => ({
      id: Number(entry.id),
      description: decodeString(entry.description),
      hours: Number(entry.hours),
      timestamp: Number(entry.timestamp),
      approved: Boolean(entry.approved),
      paid: Boolean(entry.paid),
    }));
  } catch (error) {
    console.error("Error fetching timesheet entries:", error);
    return [];
  }
}
