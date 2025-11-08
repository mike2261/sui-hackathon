import { ENV } from "./env";
import path from "path";

const main = () => {
  console.log("Hello, world!");
  console.log("This is the Sui network: ", ENV.SUI_NETWORK);
};

main();
