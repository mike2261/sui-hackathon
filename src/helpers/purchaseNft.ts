import { SuiTransactionBlockResponse } from "@mysten/sui/client";
import { Transaction } from "@mysten/sui/transactions";
import { ENV } from "../env";
import { suiClient } from "../suiClient";
import { getSigner } from "./getSigner";

/**
 * Purchases an NFT from the marketplace.
 * @param marketplaceId - The shared marketplace object ID
 * @param nftId - The NFT object ID to purchase
 * @param paymentAmount - Payment amount in MIST (1 SUI = 1_000_000_000 MIST)
 */
export const purchaseNft = async (
  marketplaceId: string,
  nftId: string,
  paymentAmount: number
): Promise<SuiTransactionBlockResponse> => {
  const tx = new Transaction();

  const signer = getSigner({
    secretKey: ENV.USER_SECRET_KEY,
  });

  // Create payment coin by splitting from gas
  const [coin] = tx.splitCoins(tx.gas, [paymentAmount]);

  tx.moveCall({
    target: `${ENV.PACKAGE_ID}::marketplace::purchase_nft`,
    arguments: [tx.object(marketplaceId), tx.pure.id(nftId), coin],
  });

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
