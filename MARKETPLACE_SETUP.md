# 🚀 Marketplace TypeScript SDK Setup Guide

## Quick Start

```bash
# 1. Copy environment template
cp .env.example .env

# 2. Install dependencies
npm install

# 3. Deploy marketplace contract
cd ../move/marketplace
sui move build
sui client publish --gas-budget 100000000

# 4. Update .env with your values
# 5. Run tests
npm test
```

## Detailed Setup

### Step 1: Environment Configuration

Copy the example environment file:

```bash
cp .env.example .env
```

### Step 2: Deploy Marketplace Contract

```bash
cd ../move/marketplace
sui move build
sui client publish --gas-budget 100000000
```

From the output, save these values:

- **Package ID**: The published package identifier
- **Marketplace Object ID**: The shared Marketplace object (look for type containing `::marketplace::Marketplace`)
- **Publisher Object ID**: (optional) For display management
- **Display Object ID**: (optional) For NFT metadata

Example output:

```
╭─────────────────────────────────────────────────────────────────────╮
│ Object Changes                                                      │
├─────────────────────────────────────────────────────────────────────┤
│ Created Objects:                                                    │
│  ┌──                                                                │
│  │ ObjectID: 0x123...abc  <- This is your PACKAGE_ID              │
│  │ Sender: 0x...                                                   │
│  │ Owner: Immutable                                                │
│  │ ObjectType: package                                             │
│  └──                                                                │
│  ┌──                                                                │
│  │ ObjectID: 0x456...def  <- This is MARKETPLACE_ID (shared)      │
│  │ Sender: 0x...                                                   │
│  │ Owner: Shared                                                   │
│  │ ObjectType: 0x123...abc::marketplace::Marketplace               │
│  └──                                                                │
╰─────────────────────────────────────────────────────────────────────╯
```

### Step 3: Get Your Private Key

Export your Sui wallet private key:

```bash
# List your addresses
sui client addresses

# Export the key for your address
sui keytool export --key-identity <your-address>
```

⚠️ **Security Warning**: Never commit your private key to git!

### Step 4: Update .env File

Edit the `.env` file with your values:

```bash
# Network
SUI_NETWORK=https://fullnode.testnet.sui.io:443

# From deployment output
PACKAGE_ID=0x123...abc
MARKETPLACE_ID=0x456...def

# From keytool export
USER_SECRET_KEY=suiprivkey1...
```

### Step 5: Install Dependencies

```bash
npm install
```

### Step 6: Run Tests

```bash
# Run all tests
npm test

# Or run specific test
npx tsx src/tests/marketplace.test.ts
```

## Environment Variables

| Variable             | Required    | Description                     |
| -------------------- | ----------- | ------------------------------- |
| `SUI_NETWORK`        | ✅ Yes      | RPC endpoint URL                |
| `PACKAGE_ID`         | ✅ Yes      | Deployed marketplace package ID |
| `MARKETPLACE_ID`     | ⚪ Optional | Shared marketplace object ID    |
| `USER_SECRET_KEY`    | ✅ Yes      | Your wallet private key         |
| `HEROES_REGISTRY_ID` | ⚪ Optional | For heroes example only         |

## Available Test Functions

### `testMintNft()`

Tests NFT minting functionality:

- ✅ Creates NFT object
- ✅ Creates OwnerCap object
- ✅ Emits NFTMinted event
- ✅ Verifies metadata
- ✅ Checks transaction history is empty

```bash
npx tsx src/tests/marketplace.test.ts
```

## Helper Functions

### Mint NFT

```typescript
import { mintNft } from "./helpers/mintNft";

const result = await mintNft(
  "My NFT #1",
  "Description of my NFT",
  "https://example.com/nft.png"
);
```

### Parse Marketplace Objects

```typescript
import { parseMarketplaceObjects } from "./helpers/parseMarketplaceObjects";

const { nftIds, ownerCapIds } = parseMarketplaceObjects({
  objectChanges: result.objectChanges || [],
});
```

## Troubleshooting

### "Invalid environment variables"

- Make sure `.env` file exists
- Check all required variables are set
- Verify no extra spaces or quotes

### "Insufficient gas"

- Request testnet tokens: `curl --location --request POST 'https://faucet.testnet.sui.io/gas' --header 'Content-Type: application/json' --data-raw '{"FixedAmountRequest":{"recipient":"<YOUR_ADDRESS>"}}'`
- Check balance: `sui client gas`

### "Package not found"

- Verify PACKAGE_ID is correct
- Make sure contract is deployed
- Check you're on the right network

### "Transaction failed"

- Check gas budget is sufficient
- Verify object IDs are correct
- Check object ownership

## Network Endpoints

| Network | RPC Endpoint                          |
| ------- | ------------------------------------- |
| Testnet | `https://fullnode.testnet.sui.io:443` |
| Mainnet | `https://fullnode.mainnet.sui.io:443` |
| Devnet  | `https://fullnode.devnet.sui.io:443`  |

## Project Structure

```
typescript/
├── .env                    # Your environment config (gitignored)
├── .env.example            # Template for environment config
├── src/
│   ├── env.ts              # Environment validation
│   ├── suiClient.ts        # Sui client setup
│   ├── helpers/
│   │   ├── mintNft.ts      # Mint NFT helper
│   │   ├── parseMarketplaceObjects.ts  # Parse objects
│   │   └── getSigner.ts    # Wallet signer
│   └── tests/
│       ├── marketplace.test.ts  # Main test suite
│       └── MARKETPLACE_TESTS.md # Test documentation
└── package.json
```

## Next Steps

1. ✅ Deploy marketplace contract
2. ✅ Configure environment
3. ✅ Run mint NFT test
4. 🔄 Add more tests:
   - List NFT on marketplace
   - Update price (access control)
   - Purchase NFT
   - Delist NFT
   - Query marketplace data

## Resources

- [Sui Documentation](https://docs.sui.io/)
- [Sui TypeScript SDK](https://sdk.mystenlabs.com/typescript)
- [Marketplace Smart Contract](../move/marketplace/README.md)
- [Sui Explorer - Testnet](https://suiscan.xyz/testnet)

## Support

- Check the [Marketplace README](../move/marketplace/README.md)
- Review [Test Documentation](./src/tests/MARKETPLACE_TESTS.md)
- See [Usage Examples](../move/marketplace/USAGE_EXAMPLE.md)
