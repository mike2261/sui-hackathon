import { SuiTransactionBlockResponse } from "@mysten/sui/client";
import { Transaction } from "@mysten/sui/transactions";
import { ENV } from "../env";
import { suiClient } from "../suiClient";
import { getSigner } from "./getSigner";

/**
 * Lists an NFT on the marketplace.
 * @param marketplaceId - The shared marketplace object ID
 * @param nftId - The NFT object ID to list
 * @param price - Price in MIST (1 SUI = 1_000_000_000 MIST)
 * @param commissionRate - Optional commission in basis points (e.g., 500 = 5%)
 */
export const listNft = async (
  marketplaceId: string,
  nftId: string,
  price: number,
  commissionRate?: number
): Promise<SuiTransactionBlockResponse> => {
  const tx = new Transaction();

  const signer = getSigner({
    secretKey: ENV.USER_SECRET_KEY,
  });

  // Get the NFT object
  const nftObject = tx.object(nftId);

  // Commission rate as Option<u64>
  // Empty vector [] for None, [rate] for Some(rate)
  const commission = commissionRate ? [commissionRate] : [];

  tx.moveCall({
    target: `${ENV.PACKAGE_ID}::marketplace::list_nft`,
    arguments: [
      tx.object(marketplaceId),
      nftObject,
      tx.pure.u64(price),
      tx.pure.vector("u64", commission),
    ],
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
