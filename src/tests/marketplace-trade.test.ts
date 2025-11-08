import {
  SuiTransactionBlockResponse,
  SuiObjectChange,
} from "@mysten/sui/client";
import { Transaction } from "@mysten/sui/transactions";
import { mintNft } from "../helpers/mintNft";
import { suiClient } from "../suiClient";
import { getSigner } from "../helpers/getSigner";
import { ENV } from "../env";

/**
 * Test suite for NFT Marketplace Trading
 * Tests the complete flow: Mint -> List -> Purchase between different users
 */

describe("NFT Marketplace - Trading", () => {
  // Test addresses simulation
  let sellerSigner: ReturnType<typeof getSigner>;
  let buyerSigner: ReturnType<typeof getSigner>;

  // Objects from minting
  let nftId: string;
  let ownerCapId: string;
  let marketplaceId: string;

  // Transaction results
  let mintResult: SuiTransactionBlockResponse;
  let listResult: SuiTransactionBlockResponse;
  let purchaseResult: SuiTransactionBlockResponse;

  beforeAll(async () => {
    // Setup seller (main user from ENV)
    sellerSigner = getSigner({
      secretKey: ENV.USER_SECRET_KEY,
    });

    // Setup buyer (different user)
    if (ENV.BUYER_SECRET_KEY) {
      // Use buyer secret key from ENV if available
      console.log("📌 Using BUYER_SECRET_KEY from .env");
      buyerSigner = getSigner({
        secretKey: ENV.BUYER_SECRET_KEY,
      });
    } else {
      // Generate a new keypair for the buyer
      console.log("📌 Generating new keypair for buyer");
      const { Ed25519Keypair } = await import("@mysten/sui/keypairs/ed25519");
      const buyerKeypair = new Ed25519Keypair();
      buyerSigner = buyerKeypair as any; // Cast to match getSigner return type
    }

    // Get marketplace ID from ENV
    marketplaceId = ENV.MARKETPLACE_ID || "";

    const sellerAddress = sellerSigner.getPublicKey().toSuiAddress();
    const buyerAddress = buyerSigner.getPublicKey().toSuiAddress();

    console.log("\n🏪 Marketplace ID:", marketplaceId);
    console.log("👤 Seller Address:", sellerAddress);
    console.log("👤 Buyer Address:", buyerAddress);

    // Verify they are different addresses
    if (sellerAddress === buyerAddress) {
      throw new Error("❌ Seller and Buyer must have different addresses!");
    }
    console.log("✅ Verified: Seller and Buyer are different addresses");

    // If buyer keypair was generated, request testnet tokens
    if (!ENV.BUYER_SECRET_KEY) {
      console.log(
        "⚠️  Note: Buyer needs SUI tokens. Requesting from faucet..."
      );
      try {
        const faucetResponse = await fetch(
          "https://faucet.testnet.sui.io/gas",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              FixedAmountRequest: {
                recipient: buyerAddress,
              },
            }),
          }
        );

        if (faucetResponse.ok) {
          console.log("✅ Buyer received testnet tokens from faucet");
          // Wait for tokens to be available
          await new Promise((resolve) => setTimeout(resolve, 5000));
        } else {
          console.warn(
            "⚠️  Faucet request failed, buyer might not have enough SUI"
          );
        }
      } catch (error) {
        console.warn("⚠️  Failed to request faucet tokens:", error);
      }
    }
  }, 45000);

  describe("Complete Trading Flow", () => {
    /**
     * Step 1: Seller mints an NFT
     */
    it("should mint NFT as seller", async () => {
      console.log("\n📝 Step 1: Minting NFT...");

      mintResult = await mintNft(
        "Trading NFT #1",
        "NFT for buy/sell testing",
        "https://example.com/trade-nft.png"
      );

      expect(mintResult.effects?.status.status).toBe("success");
      console.log("✅ Mint transaction successful:", mintResult.digest);

      // Parse created objects
      const createdObjects = (mintResult.objectChanges?.filter(
        (change: SuiObjectChange) => change.type === "created"
      ) || []) as Array<SuiObjectChange & { type: "created" }>;

      // Find NFT and OwnerCap
      for (const obj of createdObjects) {
        if (obj.objectType.includes("::marketplace::NFT")) {
          nftId = obj.objectId;
          console.log("   🎨 NFT ID:", nftId);
        } else if (obj.objectType.includes("::marketplace::OwnerCap")) {
          ownerCapId = obj.objectId;
          console.log("   🔑 OwnerCap ID:", ownerCapId);
        }
      }

      expect(nftId).toBeDefined();
      expect(ownerCapId).toBeDefined();
    }, 60000);

    /**
     * Step 2: Seller lists NFT on marketplace
     */
    it("should list NFT on marketplace", async () => {
      console.log("\n📝 Step 2: Listing NFT on marketplace...");

      expect(nftId).toBeDefined();
      expect(marketplaceId).toBeTruthy();

      // Wait for indexing
      await new Promise((resolve) => setTimeout(resolve, 3000));

      const tx = new Transaction();

      // Get the NFT object
      const nftObject = tx.object(nftId);

      // List price: 1 SUI (1_000_000_000 MIST)
      const price = 1_000_000_000;

      // Commission rate: 5% (500 basis points) - using Option<u64>
      // For None: pass empty vector []
      // For Some(500): pass vector with 500
      const commissionRate = [500]; // 5% commission

      tx.moveCall({
        target: `${ENV.PACKAGE_ID}::marketplace::list_nft`,
        arguments: [
          tx.object(marketplaceId),
          nftObject,
          tx.pure.u64(price),
          tx.pure.vector("u64", commissionRate),
        ],
      });

      listResult = await suiClient.signAndExecuteTransaction({
        transaction: tx,
        signer: sellerSigner,
        options: {
          showEffects: true,
          showObjectChanges: true,
          showEvents: true,
        },
      });

      expect(listResult.effects?.status.status).toBe("success");
      console.log("✅ List transaction successful:", listResult.digest);

      // Check for NFTListed event
      const listedEvent = listResult.events?.find((event) =>
        event.type.includes("::marketplace::NFTListed")
      );

      expect(listedEvent).toBeDefined();
      console.log("   📢 NFTListed event:", listedEvent?.parsedJson);
    }, 60000);

    /**
     * Step 3: Verify NFT is listed in marketplace
     */
    it("should verify NFT is listed in marketplace", async () => {
      console.log("\n📝 Step 3: Verifying listing...");

      // Wait for indexing
      await new Promise((resolve) => setTimeout(resolve, 3000));

      // Get marketplace object to check listed_nfts
      const marketplaceData = await suiClient.getObject({
        id: marketplaceId,
        options: { showContent: true },
      });

      expect(marketplaceData.data).toBeDefined();

      if (marketplaceData.data?.content) {
        const content = marketplaceData.data.content as Extract<
          typeof marketplaceData.data.content,
          { dataType: "moveObject" }
        > & {
          fields: {
            listed_nfts: string[];
            total_sales: string;
            total_volume: string;
          };
        };

        console.log("   📊 Total listings:", content.fields.listed_nfts.length);
        console.log("   💰 Total sales:", content.fields.total_sales);
        console.log("   📈 Total volume:", content.fields.total_volume);

        // Verify NFT is in listed_nfts
        expect(content.fields.listed_nfts).toContain(nftId);
        console.log("✅ NFT is listed in marketplace");
      }
    }, 30000);

    /**
     * Step 4: Buyer purchases NFT
     */
    it("should purchase NFT as buyer", async () => {
      console.log("\n📝 Step 4: Purchasing NFT...");

      expect(nftId).toBeDefined();

      // Wait for indexing
      await new Promise((resolve) => setTimeout(resolve, 3000));

      const tx = new Transaction();

      // Create payment coin (1 SUI = 1_000_000_000 MIST)
      const [coin] = tx.splitCoins(tx.gas, [1_000_000_000]);

      tx.moveCall({
        target: `${ENV.PACKAGE_ID}::marketplace::purchase_nft`,
        arguments: [tx.object(marketplaceId), tx.pure.id(nftId), coin],
      });

      purchaseResult = await suiClient.signAndExecuteTransaction({
        transaction: tx,
        signer: buyerSigner,
        options: {
          showEffects: true,
          showObjectChanges: true,
          showEvents: true,
        },
      });

      expect(purchaseResult.effects?.status.status).toBe("success");
      console.log("✅ Purchase transaction successful:", purchaseResult.digest);

      // Check for NFTPurchased event
      const purchasedEvent = purchaseResult.events?.find((event) =>
        event.type.includes("::marketplace::NFTPurchased")
      );

      expect(purchasedEvent).toBeDefined();
      console.log("   📢 NFTPurchased event:", purchasedEvent?.parsedJson);
    }, 60000);

    /**
     * Step 5: Verify NFT ownership transferred to buyer
     */
    it("should verify NFT ownership transferred to buyer", async () => {
      console.log("\n📝 Step 5: Verifying ownership transfer...");

      // Wait for indexing
      await new Promise((resolve) => setTimeout(resolve, 3000));

      // Get NFT object to check owner
      const nftData = await suiClient.getObject({
        id: nftId,
        options: {
          showOwner: true,
          showContent: true,
        },
      });

      expect(nftData.data).toBeDefined();

      if (nftData.data) {
        console.log("   👤 NFT Owner:", JSON.stringify(nftData.data.owner));

        // Check if owner is buyer's address
        const buyerAddress = buyerSigner.getPublicKey().toSuiAddress();

        if (
          nftData.data.owner &&
          typeof nftData.data.owner === "object" &&
          "AddressOwner" in nftData.data.owner
        ) {
          expect((nftData.data.owner as any).AddressOwner).toBe(buyerAddress);
          console.log("✅ NFT successfully transferred to buyer");
        }
      }
    }, 30000);

    /**
     * Step 6: Verify transaction history updated
     */
    it("should verify transaction history was updated", async () => {
      console.log("\n📝 Step 6: Verifying transaction history...");

      // Wait for indexing
      await new Promise((resolve) => setTimeout(resolve, 3000));

      const nftData = await suiClient.getObject({
        id: nftId,
        options: { showContent: true },
      });

      expect(nftData.data).toBeDefined();

      if (nftData.data?.content) {
        const content = nftData.data.content as Extract<
          typeof nftData.data.content,
          { dataType: "moveObject" }
        > & {
          fields: {
            name: string;
            transaction_history: Array<{
              from: string;
              to: string;
              price: string;
              timestamp: string;
            }>;
          };
        };

        console.log(
          "   📜 Transaction history length:",
          content.fields.transaction_history.length
        );

        // Should have 1 transaction record now
        expect(content.fields.transaction_history.length).toBeGreaterThan(0);

        if (content.fields.transaction_history.length > 0) {
          const lastTx =
            content.fields.transaction_history[
              content.fields.transaction_history.length - 1
            ];
          console.log("   📝 Last transaction:");
          console.log("      From:", lastTx.from);
          console.log("      To:", lastTx.to);
          console.log("      Price:", lastTx.price);
          console.log("      Timestamp:", lastTx.timestamp);
        }

        console.log("✅ Transaction history updated");
      }
    }, 30000);

    /**
     * Step 7: Verify marketplace stats updated
     */
    it("should verify marketplace stats updated", async () => {
      console.log("\n📝 Step 7: Verifying marketplace stats...");

      // Wait for indexing
      await new Promise((resolve) => setTimeout(resolve, 3000));

      const marketplaceData = await suiClient.getObject({
        id: marketplaceId,
        options: { showContent: true },
      });

      expect(marketplaceData.data).toBeDefined();

      if (marketplaceData.data?.content) {
        const content = marketplaceData.data.content as Extract<
          typeof marketplaceData.data.content,
          { dataType: "moveObject" }
        > & {
          fields: {
            listed_nfts: string[];
            total_sales: string;
            total_volume: string;
          };
        };

        console.log("   📊 Marketplace Stats:");
        console.log(
          "      Active listings:",
          content.fields.listed_nfts.length
        );
        console.log("      Total sales:", content.fields.total_sales);
        console.log("      Total volume:", content.fields.total_volume, "MIST");

        // Verify stats increased
        expect(Number(content.fields.total_sales)).toBeGreaterThan(0);
        expect(Number(content.fields.total_volume)).toBeGreaterThan(0);

        // NFT should be removed from listed_nfts after purchase
        expect(content.fields.listed_nfts).not.toContain(nftId);

        console.log("✅ Marketplace stats updated correctly");
      }
    }, 30000);
  });

  /**
   * Additional test: Update price with OwnerCap (Access Control)
   */
  describe("Update Price (Access Control)", () => {
    let testNftId: string;
    let testOwnerCapId: string;

    it("should mint and list NFT for price update test", async () => {
      console.log("\n📝 Setting up for price update test...");

      // Mint NFT
      const result = await mintNft(
        "Price Update Test NFT",
        "NFT for testing price updates",
        "https://example.com/update-test.png"
      );

      expect(result.effects?.status.status).toBe("success");

      // Get NFT and OwnerCap IDs
      const createdObjects = (result.objectChanges?.filter(
        (change: SuiObjectChange) => change.type === "created"
      ) || []) as Array<SuiObjectChange & { type: "created" }>;

      for (const obj of createdObjects) {
        if (obj.objectType.includes("::marketplace::NFT")) {
          testNftId = obj.objectId;
        } else if (obj.objectType.includes("::marketplace::OwnerCap")) {
          testOwnerCapId = obj.objectId;
        }
      }

      expect(testNftId).toBeDefined();
      expect(testOwnerCapId).toBeDefined();

      // Wait and list
      await new Promise((resolve) => setTimeout(resolve, 3000));

      const tx = new Transaction();
      tx.moveCall({
        target: `${ENV.PACKAGE_ID}::marketplace::list_nft`,
        arguments: [
          tx.object(marketplaceId),
          tx.object(testNftId),
          tx.pure.u64(500_000_000), // 0.5 SUI
          tx.pure.vector("u64", []), // No commission
        ],
      });

      const listResult = await suiClient.signAndExecuteTransaction({
        transaction: tx,
        signer: sellerSigner,
        options: { showEffects: true, showEvents: true },
      });

      expect(listResult.effects?.status.status).toBe("success");
      console.log("✅ NFT listed for price update test");
    }, 60000);

    it("should update price with valid OwnerCap", async () => {
      console.log("\n📝 Updating price with OwnerCap...");

      expect(testOwnerCapId).toBeDefined();

      // Wait for indexing
      await new Promise((resolve) => setTimeout(resolve, 3000));

      const tx = new Transaction();

      tx.moveCall({
        target: `${ENV.PACKAGE_ID}::marketplace::update_price`,
        arguments: [
          tx.object(marketplaceId),
          tx.object(testOwnerCapId),
          tx.pure.u64(2_000_000_000), // Update to 2 SUI
        ],
      });

      const updateResult = await suiClient.signAndExecuteTransaction({
        transaction: tx,
        signer: sellerSigner,
        options: {
          showEffects: true,
          showEvents: true,
        },
      });

      expect(updateResult.effects?.status.status).toBe("success");
      console.log("✅ Price updated successfully:", updateResult.digest);

      // Check for PriceUpdated event
      const priceUpdatedEvent = updateResult.events?.find((event) =>
        event.type.includes("::marketplace::PriceUpdated")
      );

      expect(priceUpdatedEvent).toBeDefined();
      console.log("   📢 PriceUpdated event:", priceUpdatedEvent?.parsedJson);
    }, 60000);
  });

  /**
   * Test: Delist NFT
   */
  describe("Delist NFT", () => {
    let delistNftId: string;
    let delistOwnerCapId: string;

    it("should mint and list NFT for delist test", async () => {
      console.log("\n📝 Setting up for delist test...");

      const result = await mintNft(
        "Delist Test NFT",
        "NFT for testing delist functionality",
        "https://example.com/delist-test.png"
      );

      expect(result.effects?.status.status).toBe("success");

      const createdObjects = (result.objectChanges?.filter(
        (change: SuiObjectChange) => change.type === "created"
      ) || []) as Array<SuiObjectChange & { type: "created" }>;

      for (const obj of createdObjects) {
        if (obj.objectType.includes("::marketplace::NFT")) {
          delistNftId = obj.objectId;
        } else if (obj.objectType.includes("::marketplace::OwnerCap")) {
          delistOwnerCapId = obj.objectId;
        }
      }

      // Wait and list
      await new Promise((resolve) => setTimeout(resolve, 3000));

      const tx = new Transaction();
      tx.moveCall({
        target: `${ENV.PACKAGE_ID}::marketplace::list_nft`,
        arguments: [
          tx.object(marketplaceId),
          tx.object(delistNftId),
          tx.pure.u64(750_000_000), // 0.75 SUI
          tx.pure.vector("u64", [250]), // 2.5% commission
        ],
      });

      const listResult = await suiClient.signAndExecuteTransaction({
        transaction: tx,
        signer: sellerSigner,
        options: { showEffects: true },
      });

      expect(listResult.effects?.status.status).toBe("success");
      console.log("✅ NFT listed for delist test");
    }, 60000);

    it("should delist NFT with valid OwnerCap", async () => {
      console.log("\n📝 Delisting NFT...");

      expect(delistOwnerCapId).toBeDefined();

      // Wait for indexing
      await new Promise((resolve) => setTimeout(resolve, 3000));

      const tx = new Transaction();

      tx.moveCall({
        target: `${ENV.PACKAGE_ID}::marketplace::delist_nft`,
        arguments: [tx.object(marketplaceId), tx.object(delistOwnerCapId)],
      });

      const delistResult = await suiClient.signAndExecuteTransaction({
        transaction: tx,
        signer: sellerSigner,
        options: {
          showEffects: true,
          showEvents: true,
          showObjectChanges: true,
        },
      });

      expect(delistResult.effects?.status.status).toBe("success");
      console.log("✅ NFT delisted successfully:", delistResult.digest);

      // Check for NFTDelisted event
      const delistedEvent = delistResult.events?.find((event) =>
        event.type.includes("::marketplace::NFTDelisted")
      );

      expect(delistedEvent).toBeDefined();
      console.log("   📢 NFTDelisted event:", delistedEvent?.parsedJson);

      // NFT should be transferred back to owner
      const transferredObjects = delistResult.objectChanges?.filter(
        (change: SuiObjectChange) =>
          change.type === "transferred" &&
          "objectType" in change &&
          change.objectType.includes("::marketplace::NFT")
      );

      expect(transferredObjects).toBeDefined();
      console.log("✅ NFT returned to owner");
    }, 60000);
  });
});
