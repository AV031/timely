#![no_std]
use soroban_sdk::{
    contract, contractimpl, contracttype, contracterror, symbol_short, Address, Env, String, Vec,
};

// Use the built-in token client from soroban_sdk.
use soroban_sdk::token::Client as TokenClient;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub client: Address,
    pub freelancer: Address,
    pub token: Address,
    pub hourly_rate: u128, // Hourly rate in stroops (1 XLM = 10,000,000 stroops)
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TimeEntry {
    pub id: u32,
    pub description: String,
    pub hours: u32,
    pub timestamp: u64,
    pub approved: bool,
    pub paid: bool,
}

#[contracttype]
pub enum DataKey {
    Config,
    Entries,
    Initialized,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum ContractError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    NotFreelancer = 3,
    NotClient = 4,
    EntryNotFound = 5,
    EntryAlreadyApproved = 6,
    InsufficientEscrowBalance = 7,
    InvalidHours = 8,
}

#[contract]
pub struct FreelanceEscrowContract;

#[contractimpl]
impl FreelanceEscrowContract {
    /// Initialize the contract with client, freelancer, token address, and hourly rate.
    pub fn initialize(
        env: Env,
        client: Address,
        freelancer: Address,
        token: Address,
        hourly_rate: u128,
    ) -> Result<(), ContractError> {
        if env.storage().instance().has(&DataKey::Initialized) {
            return Err(ContractError::AlreadyInitialized);
        }

        let config = Config {
            client,
            freelancer,
            token,
            hourly_rate,
        };

        env.storage().instance().set(&DataKey::Config, &config);
        env.storage().instance().set(&DataKey::Entries, &Vec::<TimeEntry>::new(&env));
        env.storage().instance().set(&DataKey::Initialized, &true);

        Ok(())
    }

    /// Let the client transfer XLM into the escrow contract.
    pub fn deposit_escrow(env: Env, client: Address, amount: u128) -> Result<(), ContractError> {
        // Authenticate client
        client.require_auth();

        let config: Config = env
            .storage()
            .instance()
            .get(&DataKey::Config)
            .ok_or(ContractError::NotInitialized)?;

        if client != config.client {
            return Err(ContractError::NotClient);
        }

        // Transfer funds from client to contract
        let token_client = TokenClient::new(&env, &config.token);
        token_client.transfer(&client, &env.current_contract_address(), &(amount as i128));

        // Publish deposit event
        env.events().publish(
            (symbol_short!("deposit"), client),
            amount,
        );

        Ok(())
    }

    /// Let the freelancer log hours worked.
    pub fn log_hours(
        env: Env,
        freelancer: Address,
        hours: u32,
        description: String,
    ) -> Result<u32, ContractError> {
        // Authenticate freelancer
        freelancer.require_auth();

        if hours == 0 {
            return Err(ContractError::InvalidHours);
        }

        let config: Config = env
            .storage()
            .instance()
            .get(&DataKey::Config)
            .ok_or(ContractError::NotInitialized)?;

        if freelancer != config.freelancer {
            return Err(ContractError::NotFreelancer);
        }

        let mut entries: Vec<TimeEntry> = env
            .storage()
            .instance()
            .get(&DataKey::Entries)
            .unwrap_or_else(|| Vec::new(&env));

        let entry_id = entries.len() + 1;
        let timestamp = env.ledger().timestamp();

        let new_entry = TimeEntry {
            id: entry_id,
            description,
            hours,
            timestamp,
            approved: false,
            paid: false,
        };

        entries.push_back(new_entry);
        env.storage().instance().set(&DataKey::Entries, &entries);

        // Publish log event
        env.events().publish(
            (symbol_short!("log_hours"), freelancer),
            (entry_id, hours),
        );

        Ok(entry_id)
    }

    /// Let the client approve a logged timesheet entry, which triggers payment from the escrow.
    pub fn approve_entry(env: Env, client: Address, entry_id: u32) -> Result<(), ContractError> {
        // Authenticate client
        client.require_auth();

        let config: Config = env
            .storage()
            .instance()
            .get(&DataKey::Config)
            .ok_or(ContractError::NotInitialized)?;

        if client != config.client {
            return Err(ContractError::NotClient);
        }

        let mut entries: Vec<TimeEntry> = env
            .storage()
            .instance()
            .get(&DataKey::Entries)
            .ok_or(ContractError::NotInitialized)?;

        let mut found_index: Option<u32> = None;
        for i in 0..entries.len() {
            if let Some(entry) = entries.get(i) {
                if entry.id == entry_id {
                    found_index = Some(i);
                    break;
                }
            }
        }

        let index = found_index.ok_or(ContractError::EntryNotFound)?;
        let mut entry = entries.get(index).unwrap();

        if entry.approved || entry.paid {
            return Err(ContractError::EntryAlreadyApproved);
        }

        let payout_amount = (entry.hours as u128) * config.hourly_rate;

        // Verify escrow has enough funds
        let token_client = TokenClient::new(&env, &config.token);
        let contract_balance = token_client.balance(&env.current_contract_address());
        if contract_balance < (payout_amount as i128) {
            return Err(ContractError::InsufficientEscrowBalance);
        }

        // Perform the payout from contract to freelancer
        token_client.transfer(
            &env.current_contract_address(),
            &config.freelancer,
            &(payout_amount as i128),
        );

        // Update entry status
        entry.approved = true;
        entry.paid = true;
        entries.set(index, entry.clone());
        env.storage().instance().set(&DataKey::Entries, &entries);

        // Publish pay event
        env.events().publish(
            (symbol_short!("approved"), client),
            (entry_id, payout_amount),
        );

        Ok(())
    }

    /// Read-only helper: Get contract configuration.
    pub fn get_config(env: Env) -> Result<Config, ContractError> {
        env.storage()
            .instance()
            .get(&DataKey::Config)
            .ok_or(ContractError::NotInitialized)
    }

    /// Read-only helper: Get all timesheet entries.
    pub fn get_entries(env: Env) -> Result<Vec<TimeEntry>, ContractError> {
        env.storage()
            .instance()
            .get(&DataKey::Entries)
            .ok_or(ContractError::NotInitialized)
    }

    /// Read-only helper: Get specific entry by ID.
    pub fn get_entry(env: Env, entry_id: u32) -> Result<TimeEntry, ContractError> {
        let entries = Self::get_entries(env)?;
        for entry in entries.iter() {
            if entry.id == entry_id {
                return Ok(entry);
            }
        }
        Err(ContractError::EntryNotFound)
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::{testutils::Address as _, Env};

    #[test]
    fn test_flow() {
        let env = Env::default();
        env.mock_all_auths();

        let client = Address::generate(&env);
        let freelancer = Address::generate(&env);

        // Register dummy stellar asset token for testing
        let token_admin = Address::generate(&env);
        let token_address = env.register_stellar_asset_contract(token_admin.clone());
        let token_client = TokenClient::new(&env, &token_address);
        let stellar_asset_client = soroban_sdk::token::StellarAssetClient::new(&env, &token_address);

        // Initialize contract
        let contract_id = env.register_contract(None, FreelanceEscrowContract);
        let client_escrow = FreelanceEscrowContractClient::new(&env, &contract_id);

        let hourly_rate = 10_000_000u128; // 1 XLM in stroops
        client_escrow.initialize(&client, &freelancer, &token_address, &hourly_rate);

        // Verify config
        let config = client_escrow.get_config();
        assert_eq!(config.client, client);
        assert_eq!(config.freelancer, freelancer);
        assert_eq!(config.hourly_rate, hourly_rate);

        // Fund client using StellarAssetClient
        stellar_asset_client.mint(&client, &100_000_000i128);
        assert_eq!(token_client.balance(&client), 100_000_000i128);

        // Deposit escrow (e.g. 50 XLM / 500,000,000 stroops)
        client_escrow.deposit_escrow(&client, &50_000_000u128);
        assert_eq!(token_client.balance(&contract_id), 50_000_000i128);
        assert_eq!(token_client.balance(&client), 50_000_000i128);

        // Freelancer logs 5 hours
        let desc = String::from_str(&env, "Completed implementation of contract");
        let entry_id = client_escrow.log_hours(&freelancer, &5, &desc);
        assert_eq!(entry_id, 1);

        // Verify entries
        let entries = client_escrow.get_entries();
        assert_eq!(entries.len(), 1);
        let entry = entries.get(0).unwrap();
        assert_eq!(entry.hours, 5);
        assert_eq!(entry.approved, false);
        assert_eq!(entry.paid, false);

        // Approve entry (triggers automatic payout)
        client_escrow.approve_entry(&client, &1);

        // Verify entry status updated
        let entry_after = client_escrow.get_entry(&1);
        assert_eq!(entry_after.approved, true);
        assert_eq!(entry_after.paid, true);

        // Verify payout: 5 hours * 10,000,000 stroops/hour = 50,000,000 stroops
        assert_eq!(token_client.balance(&freelancer), 50_000_000i128);
        assert_eq!(token_client.balance(&contract_id), 0);
    }

    #[test]
    #[should_panic(expected = "HostError: Error(Contract, #1)")]
    fn test_already_initialized() {
        let env = Env::default();
        let client = Address::generate(&env);
        let freelancer = Address::generate(&env);
        let token = Address::generate(&env);

        let contract_id = env.register_contract(None, FreelanceEscrowContract);
        let client_escrow = FreelanceEscrowContractClient::new(&env, &contract_id);

        client_escrow.initialize(&client, &freelancer, &token, &100);
        // Try initializing again, should panic with AlreadyInitialized error code (1)
        client_escrow.initialize(&client, &freelancer, &token, &100);
    }
}
