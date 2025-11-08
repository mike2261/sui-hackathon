import { SuiObjectChange, SuiObjectChangeCreated } from "@mysten/sui/client";
import { ENV } from "../env";

interface Args {
  objectChanges: SuiObjectChange[];
}

interface Response {
  nftIds: string[];
  ownerCapIds: string[];
}

/**
 * Parses the provided SuiObjectChange[] for marketplace objects.
 * Extracts the IDs of created NFTs and OwnerCaps, filtering by objectType.
 */
export const parseMarketplaceObjects = ({ objectChanges }: Args): Response => {
  const createdObjects = objectChanges.filter(
    (change) => change.type === "created"
  ) as SuiObjectChangeCreated[];

  const createdNFTs = createdObjects.filter(({ objectType }) =>
    objectType.includes("::marketplace::NFT")
  );

  const createdOwnerCaps = createdObjects.filter(({ objectType }) =>
    objectType.includes("::marketplace::OwnerCap")
  );

  return {
    nftIds: createdNFTs.map(({ objectId }) => objectId),
    ownerCapIds: createdOwnerCaps.map(({ objectId }) => objectId),
  };
};
