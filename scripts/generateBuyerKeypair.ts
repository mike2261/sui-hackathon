#!/usr/bin/env node

/**
 * Script to generate a second keypair for testing buyer/seller scenarios
 * Run: npx tsx scripts/generateBuyerKeypair.ts
 */

import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";

console.log("\n🔐 Generating Buyer Keypair for Testing...\n");

// Generate new keypair
const keypair = new Ed25519Keypair();

// Get address and secret key
const address = keypair.getPublicKey().toSuiAddress();
const privateKeyBase64 = keypair.getSecretKey();

console.log("📋 Buyer Account Details:");
console.log("=".repeat(60));
console.log("Address:", address);
console.log("Secret Key (Base64):", privateKeyBase64);
console.log("=".repeat(60));

console.log("\n📝 Add to your .env file:");
console.log("=".repeat(60));
console.log(`BUYER_SECRET_KEY=${privateKeyBase64}`);
console.log("=".repeat(60));

console.log("\n💰 Fund this address with testnet SUI:");
console.log("=".repeat(60));
console.log("\nOption 1: Using Discord Faucet");
console.log("  1. Join Sui Discord: https://discord.gg/sui");
console.log("  2. Go to #testnet-faucet channel");
console.log(`  3. Type: !faucet ${address}`);

console.log("\nOption 2: Using HTTP Request");
console.log(`  curl -X POST https://faucet.testnet.sui.io/gas \\`);
console.log(`    -H "Content-Type: application/json" \\`);
console.log(`    -d '{"FixedAmountRequest":{"recipient":"${address}"}}'`);

console.log("\nOption 3: Using Sui CLI");
console.log(`  sui client faucet --address ${address}`);
console.log("=".repeat(60));

console.log("\n✅ After funding, you can run the trading tests:");
console.log("   npm test -- marketplace-trade");
console.log("");
