import {
  SuiTransactionBlockResponse,
  SuiObjectChange,
} from "@mysten/sui/client";
import { mintNft } from "../helpers/mintNft";
import { suiClient } from "../suiClient";

/**
 * Test suite for NFT Marketplace
 * Similar to the Move test functions but using TypeScript SDK with Jest
 */

describe("NFT Marketplace", () => {
  /**
   * Test: Mint NFT
   * Verifies that:
   * 1. NFT object is created with correct metadata
   * 2. OwnerCap object is created and linked to NFT
   * 3. NFTMinted event is emitted
   * 4. Transaction history is empty (0 transactions)
   */
  describe("Mint NFT", () => {
    let result: SuiTransactionBlockResponse;
    let nftObject: (SuiObjectChange & { type: "created" }) | undefined;
    let ownerCapObject: (SuiObjectChange & { type: "created" }) | undefined;

    beforeAll(async () => {
      // Mint a new NFT before running tests
      result = await mintNft(
        "Cool NFT #1",
        "A very cool NFT for testing",
        "https://example.com/nft1.png"
      );

      console.log("\n🔍 Debug - Transaction status:", result.effects?.status);
      console.log(
        "🔍 Debug - All object changes:",
        JSON.stringify(result.objectChanges, null, 2)
      );

      // Parse created objects
      const createdObjects = (result.objectChanges?.filter(
        (change: SuiObjectChange) => change.type === "created"
      ) || []) as Array<SuiObjectChange & { type: "created" }>;

      console.log(`\n📦 Created ${createdObjects.length} objects`);

      // Find NFT and OwnerCap objects
      for (const obj of createdObjects) {
        console.log(`   - Type: ${obj.objectType}`);
        console.log(`     ID: ${obj.objectId}`);
        console.log(`     Owner: ${JSON.stringify(obj.owner)}`);

        if (obj.objectType.includes("::marketplace::NFT")) {
          nftObject = obj;
          console.log("     ✅ Found NFT object");
        } else if (obj.objectType.includes("::marketplace::OwnerCap")) {
          ownerCapObject = obj;
          console.log("     ✅ Found OwnerCap object");
        }
      }

      if (!nftObject) {
        console.error("❌ NFT object not found in created objects!");
      }
      if (!ownerCapObject) {
        console.error("❌ OwnerCap object not found in created objects!");
      }
    }, 30000); // 30 second timeout for blockchain transaction

    it("should execute transaction successfully", () => {
      expect(result.effects?.status.status).toBe("success");
      console.log("✅ Transaction Digest:", result.digest);
    });

    it("should create NFT object", () => {
      expect(nftObject).toBeDefined();
      console.log("✅ NFT object created:", nftObject?.objectId);
    });

    it("should create OwnerCap object", () => {
      expect(ownerCapObject).toBeDefined();
      console.log("✅ OwnerCap object created:", ownerCapObject?.objectId);
    });

    it("should emit NFTMinted event", () => {
      const events = result.events || [];
      const mintedEvent = events.find((event) =>
        event.type.includes("::marketplace::NFTMinted")
      );

      expect(mintedEvent).toBeDefined();
      console.log("✅ NFTMinted event emitted");
      console.log(
        "   Event data:",
        JSON.stringify(mintedEvent?.parsedJson, null, 2)
      );
    });

    it("should have correct NFT metadata and empty transaction history", async () => {
      expect(nftObject).toBeDefined();
      if (!nftObject) return;

      // Add a small delay to ensure object is indexed
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // Fetch the NFT object to verify its content
      const nftData = await suiClient.getObject({
        id: nftObject.objectId,
        options: {
          showContent: true,
          showOwner: true,
          showType: true,
        },
      });

      console.log("\n🔍 Debug - NFT Data:", JSON.stringify(nftData, null, 2));

      expect(nftData.data).toBeDefined();
      if (!nftData.data) {
        console.error(
          "❌ NFT data is undefined. Object might not exist or not indexed yet."
        );
        throw new Error("NFT data is undefined");
      }

      const content = nftData.data.content as Extract<
        typeof nftData.data.content,
        { dataType: "moveObject" }
      > & {
        fields: {
          name: string;
          description: string;
          url: string;
          creator: string;
          transaction_history: any[];
        };
      };

      // Verify metadata
      expect(content.fields.name).toBe("Cool NFT #1");
      expect(content.fields.description).toBe("A very cool NFT for testing");
      expect(content.fields.url).toBe("https://example.com/nft1.png");
      expect(content.fields.creator).toBeDefined();

      console.log("\n📋 NFT Metadata:");
      console.log("   Name:", content.fields.name);
      console.log("   Description:", content.fields.description);
      console.log("   URL:", content.fields.url);
      console.log("   Creator:", content.fields.creator);

      // Verify transaction history is empty (vector should be empty)
      expect(content.fields.transaction_history).toHaveLength(0);
      console.log("✅ Transaction history is empty (as expected)");
    });

    it("should have OwnerCap linked to NFT", async () => {
      expect(nftObject).toBeDefined();
      expect(ownerCapObject).toBeDefined();
      if (!nftObject || !ownerCapObject) return;

      // Add a small delay to ensure object is indexed
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // Fetch the OwnerCap to verify it links to the NFT
      const ownerCapData = await suiClient.getObject({
        id: ownerCapObject.objectId,
        options: {
          showContent: true,
          showOwner: true,
          showType: true,
        },
      });

      console.log(
        "\n🔍 Debug - OwnerCap Data:",
        JSON.stringify(ownerCapData, null, 2)
      );

      expect(ownerCapData.data).toBeDefined();
      if (!ownerCapData.data) {
        console.error(
          "❌ OwnerCap data is undefined. Object might not exist or not indexed yet."
        );
        throw new Error("OwnerCap data is undefined");
      }

      const ownerCapContent = ownerCapData.data.content as Extract<
        typeof ownerCapData.data.content,
        { dataType: "moveObject" }
      > & {
        fields: {
          id: { id: string };
          nft_id: string;
        };
      };

      console.log("\n🔑 OwnerCap Data:");
      console.log("   OwnerCap ID:", ownerCapContent.fields.id.id);
      console.log("   Linked NFT ID:", ownerCapContent.fields.nft_id);

      // Verify OwnerCap links to the correct NFT
      expect(ownerCapContent.fields.nft_id).toBe(nftObject.objectId);
      console.log("✅ OwnerCap correctly linked to NFT");
    });
  });
});
