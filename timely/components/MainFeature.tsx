"use client";

import React, { useState, useEffect } from "react";
import {
  getConfig,
  getEntries,
  getTokenBalance,
  initializeContract,
  depositEscrow,
  logHours,
  approveEntry,
  ContractConfig,
  TimeEntry,
} from "../lib/contract";
import { getNetworkConfig } from "../lib/stellar";
import {
  Clock,
  Briefcase,
  User,
  Users,
  Coins,
  DollarSign,
  Send,
  PlusCircle,
  CheckCircle,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Info,
} from "lucide-react";

interface MainFeatureProps {
  publicKey: string | null;
}

export default function MainFeature({ publicKey }: MainFeatureProps) {
  // General State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  const [isInitialized, setIsInitialized] = useState<boolean | null>(null);
  const [config, setConfig] = useState<ContractConfig | null>(null);
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [escrowBalance, setEscrowBalance] = useState<bigint>(0n);
  const [walletBalance, setWalletBalance] = useState<bigint>(0n);

  // Forms Input State
  const [initClient, setInitClient] = useState("");
  const [initFreelancer, setInitFreelancer] = useState("");
  const [initToken, setInitToken] = useState("CDLZFC3SYJYDZT7K67VZ75HPJGWUVNXSQV2QL56LXMLC2ODST4G7Q3DG"); // Default Testnet Native Token
  const [initHourlyRate, setInitHourlyRate] = useState("10"); // Default 10 XLM/hour

  const [depositAmount, setDepositAmount] = useState("");
  const [logHoursVal, setLogHoursVal] = useState("");
  const [logDescription, setLogDescription] = useState("");

  const contractId = process.env.NEXT_PUBLIC_CONTRACT_ID || "";

  // Fetch contract data
  const fetchData = async () => {
    if (!contractId) {
      setError("NEXT_PUBLIC_CONTRACT_ID environment variable is missing.");
      setIsInitialized(false);
      return;
    }
    
    setLoading(true);
    setError(null);
    try {
      // Try to get config. If it throws, the contract is either not deployed or not initialized.
      const conf = await getConfig();
      setConfig(conf);
      setIsInitialized(true);

      // Fetch escrow entries
      const list = await getEntries();
      setEntries(list.reverse()); // Show newest first

      // Fetch escrow contract token balance
      const balance = await getTokenBalance(conf.token, contractId);
      setEscrowBalance(balance);

      // Fetch active user's token balance
      if (publicKey) {
        const uBalance = await getTokenBalance(conf.token, publicKey);
        setWalletBalance(uBalance);
      }
    } catch (err: any) {
      console.warn("Could not fetch contract details. Assuming uninitialized.", err);
      setIsInitialized(false);
      // If the error indicates missing contract or wrong network
      if (err.message && err.message.includes("404")) {
        setError("Contract not found on Testnet. Verify deployment address.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [publicKey, contractId]);

  // Handle initialization of the contract
  const handleInitialize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicKey) {
      setError("Please connect your wallet first.");
      return;
    }
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      // 1 XLM = 10,000,000 stroops
      const stroopsRate = BigInt(parseFloat(initHourlyRate) * 10000000);
      await initializeContract(
        publicKey,
        initClient.trim(),
        initFreelancer.trim(),
        initToken.trim(),
        stroopsRate
      );
      setSuccess("Contract successfully initialized!");
      fetchData();
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Initialization failed.");
    } finally {
      setLoading(false);
    }
  };

  // Handle escrow deposits
  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicKey) return;
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const amountStroops = BigInt(parseFloat(depositAmount) * 10000000);
      await depositEscrow(publicKey, publicKey, amountStroops);
      setSuccess(`Successfully deposited ${depositAmount} XLM to escrow!`);
      setDepositAmount("");
      fetchData();
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Deposit failed.");
    } finally {
      setLoading(false);
    }
  };

  // Handle logging hours
  const handleLogHours = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicKey) return;
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const hours = parseInt(logHoursVal);
      await logHours(publicKey, publicKey, hours, logDescription.trim());
      setSuccess(`Successfully logged ${hours} hours!`);
      setLogHoursVal("");
      setLogDescription("");
      fetchData();
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to log hours.");
    } finally {
      setLoading(false);
    }
  };

  // Handle approving timesheet entry
  const handleApprove = async (entryId: number) => {
    if (!publicKey) return;
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      await approveEntry(publicKey, publicKey, entryId);
      setSuccess(`Successfully approved timesheet entry #${entryId}! Payment sent to freelancer.`);
      fetchData();
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to approve entry.");
    } finally {
      setLoading(false);
    }
  };

  const stroopsToXlm = (stroops: bigint | number): string => {
    return (Number(stroops) / 10000000).toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 7,
    });
  };

  // Utility to truncate address for layout view
  const truncateAddr = (addr: string) => {
    return addr ? `${addr.slice(0, 8)}...${addr.slice(-8)}` : "";
  };

  const isUserClient = config && publicKey && config.client === publicKey;
  const isUserFreelancer = config && publicKey && config.freelancer === publicKey;

  return (
    <div className="w-full space-y-6">
      {/* Upper Status Banner / Loading indicator */}
      <div className="flex items-center justify-between bg-card border border-border p-4 rounded-2xl">
        <div className="flex items-center gap-3">
          <Briefcase className="h-6 w-6 text-primary" />
          <div>
            <h2 className="text-lg font-bold text-foreground">Freelance Escrow Dashboard</h2>
            <p className="text-xs text-foreground/50 font-mono break-all select-all">
              Contract ID: {contractId || "Not Configured"}
            </p>
          </div>
        </div>
        <button
          onClick={fetchData}
          disabled={loading}
          className="flex items-center justify-center p-2 rounded-xl bg-border hover:bg-border/80 border border-transparent hover:border-border transition-all duration-300 disabled:opacity-50 text-foreground"
          title="Refresh Data"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Main Alert Banners */}
      {error && (
        <div className="flex items-start gap-3 bg-[#FF3355]/10 border border-[#FF3355]/30 text-[#FF3355] p-4 rounded-2xl text-sm">
          <AlertTriangle className="h-5 w-5 flex-shrink-0 mt-0.5" />
          <div className="break-all">
            <p className="font-bold">Error Encountered</p>
            <p>{error}</p>
          </div>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-3 bg-secondary/10 border border-secondary/30 text-secondary p-4 rounded-2xl text-sm">
          <CheckCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Success</p>
            <p>{success}</p>
          </div>
        </div>
      )}

      {/* Uninitialized / Not Deployed View */}
      {isInitialized === false && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-card border border-border p-6 rounded-3xl shadow-xl space-y-4">
            <h3 className="text-xl font-bold text-foreground">Initialize Contract</h3>
            <p className="text-sm text-foreground/60 leading-relaxed">
              Before tracking timesheets, you must initialize the smart contract. Configure client, freelancer, and the token used for payments.
            </p>
            <form onSubmit={handleInitialize} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-foreground/75 mb-2 font-mono">
                  CLIENT PUBLIC KEY
                </label>
                <input
                  type="text"
                  required
                  placeholder="G..."
                  value={initClient}
                  onChange={(e) => setInitClient(e.target.value)}
                  className="w-full bg-[#18181C] border border-border focus:border-primary px-4 py-3 rounded-xl outline-none font-mono text-sm text-foreground"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground/75 mb-2 font-mono">
                  FREELANCER PUBLIC KEY
                </label>
                <input
                  type="text"
                  required
                  placeholder="G..."
                  value={initFreelancer}
                  onChange={(e) => setInitFreelancer(e.target.value)}
                  className="w-full bg-[#18181C] border border-border focus:border-primary px-4 py-3 rounded-xl outline-none font-mono text-sm text-foreground"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground/75 mb-2 font-mono">
                  PAYMENT TOKEN (TESTNET XLM NATIVE)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Token Address"
                  value={initToken}
                  onChange={(e) => setInitToken(e.target.value)}
                  className="w-full bg-[#18181C] border border-border focus:border-primary px-4 py-3 rounded-xl outline-none font-mono text-xs text-foreground"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground/75 mb-2 font-mono">
                  HOURLY RATE (XLM)
                </label>
                <input
                  type="number"
                  required
                  step="any"
                  placeholder="10"
                  value={initHourlyRate}
                  onChange={(e) => setInitHourlyRate(e.target.value)}
                  className="w-full bg-[#18181C] border border-border focus:border-primary px-4 py-3 rounded-xl outline-none text-sm text-foreground"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !publicKey}
                className="w-full py-3.5 bg-primary hover:bg-primary-hover text-white font-semibold rounded-xl disabled:opacity-50 transition-all duration-300 shadow-lg shadow-primary/20 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>Initialize Contract</span>
              </button>
              {!publicKey && (
                <p className="text-center text-xs text-[#FF3355] font-semibold">
                  * Please connect your wallet to initialize this contract
                </p>
              )}
            </form>
          </div>

          <div className="bg-card border border-border p-6 rounded-3xl shadow-xl flex flex-col justify-center space-y-4">
            <div className="p-3 bg-primary/10 rounded-2xl w-fit">
              <Info className="h-8 w-8 text-primary" />
            </div>
            <h3 className="text-xl font-bold text-foreground">How this escrow works</h3>
            <ul className="space-y-3 text-sm text-foreground/75 list-disc list-inside">
              <li>Deploy this contract once via Stellar CLI to Testnet.</li>
              <li>Provide the Client and Freelancer public addresses to configure access control.</li>
              <li>Pre-fund the escrow with Testnet XLM so hours are paid out automatically.</li>
              <li>Freelancer logs hours. Client approves, which releases the funds immediately.</li>
            </ul>
          </div>
        </div>
      )}

      {/* Initialized Contract Layout */}
      {isInitialized && config && (
        <div className="space-y-6">
          {/* Top Contract Config cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Escrow Balance Card */}
            <div className="bg-card border border-border p-5 rounded-2xl shadow-md space-y-2">
              <div className="flex items-center justify-between text-foreground/50 text-xs font-bold font-mono">
                <span>ESCROW PRE-FUNDED</span>
                <Coins className="h-4 w-4 text-secondary" />
              </div>
              <p className="text-3xl font-extrabold text-foreground tracking-tight">
                {stroopsToXlm(escrowBalance)} <span className="text-lg font-medium text-foreground/50">XLM</span>
              </p>
              <div className="text-xs text-foreground/40 font-mono">
                Hourly rate: {stroopsToXlm(config.hourlyRate)} XLM/hr
              </div>
            </div>

            {/* Client address card */}
            <div className="bg-card border border-border p-5 rounded-2xl shadow-md space-y-2">
              <div className="flex items-center justify-between text-foreground/50 text-xs font-bold font-mono">
                <span>CLIENT ADDRESS</span>
                <User className="h-4 w-4 text-primary" />
              </div>
              <p className="text-lg font-mono font-bold text-foreground break-all select-all">
                {truncateAddr(config.client)}
              </p>
              {isUserClient && (
                <span className="inline-block bg-primary/15 text-primary border border-primary/20 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase font-mono">
                  You (Client)
                </span>
              )}
            </div>

            {/* Freelancer address card */}
            <div className="bg-card border border-border p-5 rounded-2xl shadow-md space-y-2">
              <div className="flex items-center justify-between text-foreground/50 text-xs font-bold font-mono">
                <span>FREELANCER ADDRESS</span>
                <Users className="h-4 w-4 text-indigo-400" />
              </div>
              <p className="text-lg font-mono font-bold text-foreground break-all select-all">
                {truncateAddr(config.freelancer)}
              </p>
              {isUserFreelancer && (
                <span className="inline-block bg-indigo-500/15 text-indigo-400 border border-indigo-500/20 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase font-mono">
                  You (Freelancer)
                </span>
              )}
            </div>
          </div>

          {/* Active Wallet Balance Check */}
          {publicKey && (
            <div className="bg-[#151518]/60 border border-border px-5 py-3.5 rounded-xl text-sm flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Coins className="h-4 w-4 text-foreground/50" />
                <span className="text-foreground/60 font-medium">Your Active Wallet Balance:</span>
              </div>
              <span className="font-mono font-bold text-foreground">{stroopsToXlm(walletBalance)} XLM</span>
            </div>
          )}

          {/* Action modules depending on user role */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Client Escrow Funding form */}
            <div className="bg-card border border-border p-6 rounded-2xl space-y-4">
              <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                <Coins className="h-5 w-5 text-secondary" />
                <span>Pre-Fund Escrow</span>
              </h3>
              <p className="text-xs text-foreground/50">
                Deposit XLM into this escrow contract. Freelancer payments are made automatically from this balance when timesheets are approved.
              </p>
              <form onSubmit={handleDeposit} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-semibold text-foreground/60 mb-2 font-mono">
                    DEPOSIT AMOUNT (XLM)
                  </label>
                  <input
                    type="number"
                    required
                    step="any"
                    min="0.0000001"
                    placeholder="100"
                    value={depositAmount}
                    disabled={!isUserClient}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    className="w-full bg-[#18181C] border border-border focus:border-primary disabled:opacity-50 px-4 py-3 rounded-xl outline-none text-sm text-foreground"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading || !isUserClient || !depositAmount}
                  className="w-full py-3 bg-secondary hover:bg-secondary-hover text-white font-bold rounded-xl disabled:opacity-40 transition-all duration-300 shadow-md flex items-center justify-center gap-2 text-sm"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <PlusCircle className="h-4 w-4" />
                  )}
                  <span>Deposit Escrow Funds</span>
                </button>
                {!isUserClient && (
                  <p className="text-xs text-center text-foreground/45 font-medium">
                    * Only the designated Client ({truncateAddr(config.client)}) can fund the escrow.
                  </p>
                )}
              </form>
            </div>

            {/* Freelancer Hour logging form */}
            <div className="bg-card border border-border p-6 rounded-2xl space-y-4">
              <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                <Clock className="h-5 w-5 text-primary" />
                <span>Log Work Hours</span>
              </h3>
              <p className="text-xs text-foreground/50">
                Log hours worked for timesheet review. Approved hours generate immediate contract-to-freelancer payments.
              </p>
              <form onSubmit={handleLogHours} className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-1">
                    <label className="block text-[10px] font-semibold text-foreground/60 mb-2 font-mono">
                      HOURS
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      placeholder="8"
                      value={logHoursVal}
                      disabled={!isUserFreelancer}
                      onChange={(e) => setLogHoursVal(e.target.value)}
                      className="w-full bg-[#18181C] border border-border focus:border-primary disabled:opacity-50 px-4 py-3 rounded-xl outline-none text-sm text-foreground text-center"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[10px] font-semibold text-foreground/60 mb-2 font-mono">
                      DESCRIPTION OF WORK DONE
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Completed page routing"
                      value={logDescription}
                      disabled={!isUserFreelancer}
                      onChange={(e) => setLogDescription(e.target.value)}
                      className="w-full bg-[#18181C] border border-border focus:border-primary disabled:opacity-50 px-4 py-3 rounded-xl outline-none text-sm text-foreground"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading || !isUserFreelancer || !logHoursVal || !logDescription}
                  className="w-full py-3 bg-primary hover:bg-primary-hover text-white font-bold rounded-xl disabled:opacity-40 transition-all duration-300 shadow-md flex items-center justify-center gap-2 text-sm"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span>Submit Logged Hours</span>
                </button>
                {!isUserFreelancer && (
                  <p className="text-xs text-center text-foreground/45 font-medium">
                    * Only the designated Freelancer ({truncateAddr(config.freelancer)}) can log hours.
                  </p>
                )}
              </form>
            </div>
          </div>

          {/* Timesheet List */}
          <div className="bg-card border border-border p-6 rounded-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-lg font-bold text-foreground">Logged Timesheets</h3>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#1C1C24] text-foreground/50 border border-border">
                {entries.length} Total
              </span>
            </div>

            {entries.length === 0 ? (
              <div className="py-8 text-center text-foreground/40 text-sm">
                No timesheet entries found for this contract.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm text-foreground">
                  <thead>
                    <tr className="border-b border-border text-foreground/45 text-xs font-mono font-bold">
                      <th className="py-3 px-2">ID</th>
                      <th className="py-3 px-2">DATE LOGGED</th>
                      <th className="py-3 px-4">WORK DESCRIPTION</th>
                      <th className="py-3 px-2 text-center">HOURS</th>
                      <th className="py-3 px-2 text-right">TOTAL AMOUNT</th>
                      <th className="py-3 px-4 text-center">STATUS</th>
                      <th className="py-3 px-2 text-right">ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {entries.map((entry) => {
                      const amount = BigInt(entry.hours) * config.hourlyRate;
                      const date = new Date(entry.timestamp * 1000).toLocaleDateString(
                        undefined,
                        {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        }
                      );
                      
                      return (
                        <tr key={entry.id} className="hover:bg-[#151518]/25 transition-all">
                          <td className="py-4 px-2 font-mono font-bold text-foreground/75">
                            #{entry.id}
                          </td>
                          <td className="py-4 px-2 text-xs text-foreground/50 font-mono">
                            {date}
                          </td>
                          <td className="py-4 px-4 font-medium text-foreground select-all">
                            {entry.description}
                          </td>
                          <td className="py-4 px-2 font-mono text-center font-semibold text-foreground/80">
                            {entry.hours}
                          </td>
                          <td className="py-4 px-2 font-mono text-right font-bold text-foreground">
                            {stroopsToXlm(amount)} XLM
                          </td>
                          <td className="py-4 px-4 text-center">
                            {entry.paid ? (
                              <span className="inline-flex items-center gap-1 bg-secondary/10 border border-secondary/20 text-secondary text-xs px-2.5 py-1 rounded-full font-bold">
                                Paid & Approved
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 bg-amber-500/10 border border-amber-500/20 text-amber-500 text-xs px-2.5 py-1 rounded-full font-bold">
                                Pending Approval
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-2 text-right">
                            {!entry.paid && (
                              <div className="flex items-center justify-end">
                                {isUserClient ? (
                                  <button
                                    onClick={() => handleApprove(entry.id)}
                                    disabled={loading || escrowBalance < amount}
                                    className="px-4 py-2 bg-secondary hover:bg-secondary-hover disabled:bg-secondary/40 text-white font-bold rounded-lg text-xs transition-all duration-300 flex items-center gap-1 shadow-sm"
                                  >
                                    {loading ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <DollarSign className="h-3.5 w-3.5" />
                                    )}
                                    <span>{escrowBalance < amount ? "Insufficient Escrow" : "Approve & Pay"}</span>
                                  </button>
                                ) : (
                                  <span className="text-xs text-foreground/35 font-medium italic">
                                    Awaiting client approval
                                  </span>
                                )}
                              </div>
                            )}
                            {entry.paid && (
                              <div className="text-secondary/70 flex items-center justify-end gap-1 text-xs font-bold">
                                <CheckCircle className="h-4 w-4 text-secondary" />
                                <span>Released</span>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
