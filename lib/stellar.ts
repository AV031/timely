import { isConnected, getPublicKey, signTransaction } from "@stellar/freighter-api";
import { Horizon, TransactionBuilder } from "@stellar/stellar-sdk";

export function getNetworkConfig() {
  return {
    rpcUrl: process.env.NEXT_PUBLIC_RPC_URL || "https://soroban-testnet.stellar.org",
    networkPassphrase: process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE || "Test SDF Network ; September 2015",
    horizonUrl: process.env.NEXT_PUBLIC_HORIZON_URL || "https://horizon-testnet.stellar.org",
  };
}

export async function getFreighterPublicKey(): Promise<string> {
  const connected = await isConnected();
  if (!connected) {
    throw new Error("Freighter wallet is not installed or not available.");
  }
  const publicKey = await getPublicKey();
  if (!publicKey) {
    throw new Error("Could not retrieve public key. Please unlock your Freighter wallet.");
  }
  return publicKey;
}

export async function signAndSubmitTransaction(xdr: string): Promise<any> {
  const config = getNetworkConfig();
  
  let signedXdr: string;
  try {
    signedXdr = await signTransaction(xdr, {
      network: "TESTNET",
      networkPassphrase: config.networkPassphrase,
    });
  } catch (error: any) {
    throw new Error(`Freighter signing cancelled or failed: ${error.message || error}`);
  }

  const horizon = new Horizon.Server(config.horizonUrl);
  const tx = TransactionBuilder.fromXDR(signedXdr, config.networkPassphrase);
  
  try {
    const result = await horizon.submitTransaction(tx);
    return result;
  } catch (error: any) {
    const resultCodes = error.response?.data?.extras?.result_codes;
    const detail = error.response?.data?.detail;
    const codesStr = resultCodes ? ` (Result Codes: ${JSON.stringify(resultCodes)})` : "";
    throw new Error(`Horizon submission failed: ${detail || error.message}${codesStr}`);
  }
}

export async function fundWithFriendbot(publicKey: string): Promise<void> {
  const url = `https://friendbot.stellar.org/?addr=${encodeURIComponent(publicKey)}`;
  const response = await fetch(url);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Friendbot funding failed: ${text}`);
  }
}
