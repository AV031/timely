# Timely — Decentralized Freelance Timesheet & Payment

Timely is a full-stack decentralized application built on the Stellar blockchain (Testnet) that solves the trust problem in freelance work. A client and freelancer agree on an hourly rate, which is stored immutably on-chain in a Soroban smart contract. The freelancer logs hours worked directly on-chain as verifiable time entries. When the client approves a timesheet entry, the smart contract automatically releases XLM payment from a pre-funded escrow directly to the freelancer's wallet — no middlemen, no disputes, no delays.

## Tech Stack

| Layer | Technology |
|---|---|
| Smart Contract | Rust + Soroban SDK v21.0.0 |
| Frontend Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Stellar JS SDK | @stellar/stellar-sdk (latest) |
| Wallet | Freighter browser extension (@stellar/freighter-api) |
| Network | Stellar Testnet (never Mainnet) |

## Prerequisites

Install each tool before proceeding:

```bash
# 1. Install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source "$HOME/.cargo/env"

# 2. Add the WASM compilation target (required for Soroban)
rustup target add wasm32-unknown-unknown

# 3. Install the Stellar CLI (used to deploy contracts)
cargo install --locked stellar-cli --features opt

# 4. Verify Node.js 18+ is installed
node --version   # should print v18.x.x or higher

# 5. Install Freighter wallet browser extension
# Visit: https://freighter.app and add it to Chrome/Firefox
```

## Project Structure

```
timely/
├── contracts/                     # Rust Soroban smart contract
│   ├── src/
│   │   └── lib.rs                 # Full contract implementation + unit tests
│   └── Cargo.toml                 # Rust dependencies (soroban-sdk = "21.0.0")
│
├──                       # Next.js 14 App Router frontend
│   ├── app/
│   │   ├── layout.tsx             # Root layout with fonts and global CSS
│   │   ├── page.tsx               # Main page wiring WalletConnect + MainFeature
│   │   └── globals.css            # Dark theme, scrollbar, selection styles
│   ├── components/
│   │   ├── WalletConnect.tsx      # Freighter connect/disconnect + Friendbot funder
│   │   └── MainFeature.tsx        # Timesheets, escrow deposit, log hours, approve+pay
│   ├── lib/
│   │   ├── stellar.ts             # Freighter API, Horizon submit, Friendbot, network config
│   │   └── contract.ts            # All Soroban contract calls (simulate + submit)
│   ├── types/
│   │   └── index.ts               # Shared TypeScript types
│   ├── next.config.ts             # Security headers (CSP, X-Frame-Options, etc.)
│   ├── tailwind.config.ts         # Dark theme color tokens
│   ├── tsconfig.json              # TypeScript config (strict mode)
│   ├── postcss.config.js          # PostCSS for Tailwind
│   └── package.json               # NPM dependencies
│
├── .env.example                   # Environment variable template
└── README.md                      # This file
```

## Step 1 — Build the Smart Contract

```bash
cd contracts
cargo build --target wasm32-unknown-unknown --release
```

This compiles the Rust contract to WebAssembly. The output `.wasm` file is located at:

```
contracts/target/wasm32-unknown-unknown/release/timely_contract.wasm
```

This WASM binary is what gets uploaded to the Stellar Testnet blockchain in the next step.

You can also run the unit tests to verify the contract logic:

```bash
cargo test
```

## Step 2 — Set Up a Testnet Identity

```bash
# Generate a new keypair and automatically fund it via Friendbot
stellar keys generate --global my-key --network testnet

# Print the public key
stellar keys address my-key
```

This creates a keypair stored locally (`~/.config/stellar/identity/my-key.toml`) and automatically funds the new address with Testnet XLM via Friendbot. You'll use `my-key` as the deployer identity.

## Step 3 — Deploy the Contract to Testnet

```bash
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/timely_contract.wasm \
  --source my-key \
  --network testnet
```

The command prints a **Contract ID** that looks like:

```
CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
```

**Copy this value** — you will paste it into `.env.local` in Step 5.

> The contract is now live on Stellar Testnet. You can verify it at:
> https://stellar.expert/explorer/testnet/contract/CBYT6L7A5EYCYZAPMPJNZQFBZYISYTQH6AK2X4ENGONT37CJN3PDYLNQ

## Step 4 — Install Frontend Dependencies

```bash
frontend
npm install
```

This installs Next.js, Tailwind CSS, `@stellar/stellar-sdk`, `@stellar/freighter-api`, and all other dependencies.

## Step 5 — Configure Environment Variables

```bash
cp ../.env.example .env.local
```

Open `.env.local` and paste your Contract ID from Step 3:

```env
NEXT_PUBLIC_CONTRACT_ID=CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
NEXT_PUBLIC_NETWORK_PASSPHRASE=Test SDF Network ; September 2015
NEXT_PUBLIC_RPC_URL=https://soroban-testnet.stellar.org
NEXT_PUBLIC_HORIZON_URL=https://horizon-testnet.stellar.org
```

> **Do not change** the passphrase, RPC URL, or Horizon URL — they are hardcoded to Testnet.

## Step 6 — Run the Frontend

```bash
npm run dev
```

Open your browser at **http://localhost:3000**

## Step 7 — Using the App

### First-time Setup

1. **Install Freighter** at https://freighter.app and add it to your browser.
2. Open Freighter → Settings → Network → select **Testnet**.
3. Create or import two wallets in Freighter: one for the **Client** and one for the **Freelancer**.

### Fund Wallets

- Click **Connect Freighter Wallet** in the app to connect your wallet.
- Click **Get Testnet XLM** to fund the connected wallet via Friendbot (10,000 XLM).
- Repeat by switching Freighter accounts to also fund the other wallet.

### Initialize the Contract

- Connect as either the Client or Freelancer (both public keys required).
- On the dashboard, fill in the **Initialize Contract** form:
  - **Client Public Key** — the Stellar address of the client
  - **Freelancer Public Key** — the Stellar address of the freelancer
  - **Payment Token** — the Testnet native XLM token address (pre-filled)
  - **Hourly Rate (XLM)** — e.g. `10` for 10 XLM/hour
- Click **Initialize Contract** and approve in Freighter.

### Fund the Escrow (Client)

- Connect as the **Client** wallet in Freighter.
- Enter an amount in the **Pre-Fund Escrow** panel and click **Deposit**.
- Approve the transaction in Freighter.
- The escrow balance updates immediately.

### Log Hours (Freelancer)

- Switch to the **Freelancer** wallet in Freighter.
- Enter hours worked and a description in the **Log Work Hours** panel.
- Click **Submit Logged Hours** and approve in Freighter.
- The timesheet entry appears in the table as **Pending Approval**.

### Approve & Pay (Client)

- Switch back to the **Client** wallet in Freighter.
- Find the pending timesheet entry in the table.
- Click **Approve & Pay** — this triggers the smart contract to transfer XLM from the escrow directly to the freelancer.
- The entry updates to **Paid & Approved** instantly.

## Smart Contract Functions

| Function | Parameters | Access | Description |
|---|---|---|---|
| `initialize` | `client: Address`, `freelancer: Address`, `token: Address`, `hourly_rate: u128` | Anyone (once) | Sets up the contract with both parties and rate. Can only be called once. |
| `deposit_escrow` | `client: Address`, `amount: u128` | Client only | Transfers tokens from client wallet into the contract escrow. |
| `log_hours` | `freelancer: Address`, `hours: u32`, `description: String` | Freelancer only | Creates a new on-chain timesheet entry. Returns the entry ID. |
| `approve_entry` | `client: Address`, `entry_id: u32` | Client only | Approves a pending entry and releases `hours × hourly_rate` XLM to freelancer. |
| `get_config` | — | Read-only | Returns the stored `Config` struct (client, freelancer, token, rate). |
| `get_entries` | — | Read-only | Returns all timesheet entries as a `Vec<TimeEntry>`. |
| `get_entry` | `entry_id: u32` | Read-only | Returns a single `TimeEntry` by ID. |

All amounts are in **stroops** internally (1 XLM = 10,000,000 stroops). The frontend converts between XLM and stroops automatically.

## Common Errors & Fixes

| Error | Fix |
|---|---|
| `Transaction simulation failed` | Contract not deployed or wrong `NEXT_PUBLIC_CONTRACT_ID` in `.env.local`. Re-deploy and copy the correct ID. |
| `Freighter not found` | Install the Freighter browser extension and refresh the page. |
| `Account not found` | Click **Get Testnet XLM** to fund the wallet via Friendbot before transacting. |
| `wasm32 target not found` | Run: `rustup target add wasm32-unknown-unknown` |
| `InsufficientEscrowBalance` | The client must deposit more XLM into the escrow before approving that entry. |
| `NotClient` / `NotFreelancer` | The connected wallet doesn't match the address stored in the contract. Switch to the correct Freighter account. |
| `AlreadyInitialized` | The contract has already been initialized. Only one initialization is allowed per deployed contract. |
| `Error(Contract, #6)` | The timesheet entry is already approved and paid. No double-payment possible. |

## Testnet Resources

- **Stellar Testnet Explorer:** https://stellar.expert/explorer/testnet
- **Stellar Lab (manual transactions):** https://lab.stellar.org
- **Friendbot (free testnet XLM):** https://friendbot.stellar.org/?addr=YOUR_PUBLIC_KEY
- **Freighter Wallet:** https://freighter.app
- **Soroban Docs:** https://developers.stellar.org/docs/smart-contracts
