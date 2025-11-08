import { SuiTransactionBlockResponse } from "@mysten/sui/client";
import { Transaction } from "@mysten/sui/transactions";
import { ENV } from "../env";
import { suiClient } from "../suiClient";
import { getSigner } from "./getSigner";

/**
 * Builds, signs, and executes a transaction for minting an NFT in the marketplace.
 * This will create:
 * - An NFT object with name, description, and url
 * - An OwnerCap object that proves ownership of the NFT
 * Both objects are transferred to the signer's address.
 */
export const mintNft = async (
  name: string,
  description: string,
  url: string
): Promise<SuiTransactionBlockResponse> => {
  const tx = new Transaction();

  const signer = getSigner({
    secretKey: ENV.USER_SECRET_KEY,
  });

  // Call the mint_nft function from the marketplace module
  tx.moveCall({
    target: `${ENV.PACKAGE_ID}::marketplace::mint_nft`,
    arguments: [
      tx.pure.string(name),
      tx.pure.string(description),
      tx.pure.string(url),
    ],
  });

  // Sign and execute the transaction
  return suiClient.signAndExecuteTransaction({
    transaction: tx,
    signer,
    options: {
      showEffects: true,
      showObjectChanges: true,
      showEvents: true,
    },
  });
};
